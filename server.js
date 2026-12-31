// server.ts
import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var PORT = Number(process.env.PORT || 3e3);
var IS_PROD = process.env.NODE_ENV === "production";
var SAFE_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;
var SAFE_BRANCH_RE = /^[A-Za-z0-9._/-]+$/;
var MAX_TREE_FILES = 2500;
var MAX_FILE_BYTES = 180 * 1024;
function parseSafeRepoParam(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  let owner = "";
  let repo = "";
  if (/^https?:\/\//i.test(trimmed) || /^github\.com\//i.test(trimmed)) {
    try {
      const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
      if (url.hostname.toLowerCase() !== "github.com" && url.hostname.toLowerCase() !== "www.github.com") {
        return null;
      }
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length < 2) return null;
      owner = parts[0];
      repo = parts[1].replace(/\.git$/i, "");
    } catch {
      return null;
    }
  } else {
    const parts = trimmed.replace(/^\/+|\/+$/g, "").split("/");
    if (parts.length !== 2) return null;
    owner = parts[0];
    repo = parts[1].replace(/\.git$/i, "");
  }
  if (!owner || !repo || owner === "." || owner === ".." || repo === "." || repo === "..") {
    return null;
  }
  if (!SAFE_SEGMENT_RE.test(owner) || !SAFE_SEGMENT_RE.test(repo)) {
    return null;
  }
  return { owner, repo, fullName: `${owner}/${repo}` };
}
function sanitizeRepoFilePath(raw) {
  if (typeof raw !== "string") return null;
  const normalized = raw.replace(/\\/g, "/").replace(/^\.?\//, "").trim();
  if (!normalized || normalized.length > 400 || normalized.includes("\0")) return null;
  const segments = normalized.split("/");
  if (segments.some((s) => !s || s === "." || s === "..")) return null;
  if (segments[0] === ".git") return null;
  return segments.join("/");
}
function githubHeaders() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "RepoGutter/1.0",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}
async function fetchRawGitHubFile(owner, repo, branch, filePath) {
  const safePath = sanitizeRepoFilePath(filePath);
  if (!safePath || !SAFE_BRANCH_RE.test(branch) || branch.includes("..")) {
    return null;
  }
  const encodedPath = safePath.split("/").map(encodeURIComponent).join("/");
  const encodedBranch = branch.split("/").map(encodeURIComponent).join("/");
  const url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodedBranch}/${encodedPath}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "RepoGutter/1.0" }
  });
  if (!res.ok) return null;
  const contentLength = Number(res.headers.get("content-length") || 0);
  if (contentLength > MAX_FILE_BYTES) {
    return null;
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_FILE_BYTES) {
    return null;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(buf);
}
var geminiClient = null;
function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
  }
  return geminiClient;
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });
  app.get("/api/github/repo", async (req, res) => {
    const parsed = parseSafeRepoParam(req.query.repo);
    if (!parsed) {
      res.status(400).json({
        error: 'Enter a valid GitHub repository such as "owner/repo" or "https://github.com/owner/repo".'
      });
      return;
    }
    try {
      const repoUrl = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
      const repoRes = await fetch(repoUrl, { headers: githubHeaders() });
      if (repoRes.status === 404) {
        res.status(404).json({
          error: `Repository "${parsed.fullName}" was not found or is private.`
        });
        return;
      }
      if (repoRes.status === 403 || repoRes.status === 429) {
        res.status(429).json({
          error: "GitHub API rate limit reached. Try again later or import the repository as a ZIP file."
        });
        return;
      }
      if (!repoRes.ok) {
        res.status(502).json({ error: `GitHub API returned status ${repoRes.status}.` });
        return;
      }
      const repoData = await repoRes.json();
      const defaultBranch = repoData.default_branch || "main";
      const treeUrl = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`;
      const treeRes = await fetch(treeUrl, { headers: githubHeaders() });
      if (!treeRes.ok) {
        res.status(502).json({ error: `Could not read repository file tree (status ${treeRes.status}).` });
        return;
      }
      const treeData = await treeRes.json();
      const rawBlobs = (treeData.tree ?? []).filter((entry) => entry.type === "blob");
      const truncated = Boolean(treeData.truncated) || rawBlobs.length > MAX_TREE_FILES;
      const files = rawBlobs.slice(0, MAX_TREE_FILES).map((entry) => ({
        path: entry.path,
        size: entry.size ?? 0,
        sha: entry.sha
      }));
      const keyCandidates = ["README.md", "readme.md", "package.json", "LICENSE", "CONTRIBUTING.md"];
      const presentKeys = files.filter((f) => keyCandidates.includes(f.path)).map((f) => f.path);
      const contentEntries = await Promise.all(
        presentKeys.map(async (filePath) => {
          const content = await fetchRawGitHubFile(parsed.owner, parsed.repo, defaultBranch, filePath);
          return { filePath, content };
        })
      );
      const contentMap = /* @__PURE__ */ new Map();
      for (const entry of contentEntries) {
        if (entry.content !== null) {
          contentMap.set(entry.filePath, entry.content);
        }
      }
      const enrichedFiles = files.map((file) => {
        const content = contentMap.get(file.path);
        return content !== void 0 ? { ...file, content } : file;
      });
      res.json({
        meta: {
          owner: repoData.owner?.login || parsed.owner,
          name: repoData.name || parsed.repo,
          fullName: repoData.full_name || parsed.fullName,
          defaultBranch,
          description: repoData.description || "",
          homepage: repoData.homepage || "",
          license: repoData.license?.spdx_id && repoData.license.spdx_id !== "NOASSERTION" ? repoData.license.spdx_id : "MIT",
          stars: repoData.stargazers_count ?? 0,
          source: "github",
          fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
        },
        files: enrichedFiles,
        truncated
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unexpected network error";
      res.status(502).json({ error: `Failed to fetch repository from GitHub: ${msg}` });
    }
  });
  app.get("/api/github/file", async (req, res) => {
    const parsed = parseSafeRepoParam(req.query.repo);
    const branch = typeof req.query.branch === "string" ? req.query.branch.trim() : "main";
    const filePath = sanitizeRepoFilePath(req.query.path);
    if (!parsed || !filePath || !SAFE_BRANCH_RE.test(branch) || branch.includes("..")) {
      res.status(400).json({ error: "Invalid repository, branch, or file path." });
      return;
    }
    try {
      const content = await fetchRawGitHubFile(parsed.owner, parsed.repo, branch, filePath);
      if (content === null) {
        res.status(404).json({ error: "File content could not be loaded (missing, binary, or over 180 KB)." });
        return;
      }
      res.json({ path: filePath, content });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unexpected network error";
      res.status(502).json({ error: `Failed to load file: ${msg}` });
    }
  });
  app.post("/api/docs/rewrite", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Automatic AI rewrite is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets. Use "Auto-Clean Docs" for instant offline rewriting.'
      });
      return;
    }
    const body = req.body;
    const sourceRepo = typeof body.sourceRepo === "string" ? body.sourceRepo.slice(0, 120) : "";
    const targetRepo = typeof body.targetRepo === "string" ? body.targetRepo.slice(0, 120) : "";
    const newRepoName = typeof body.newRepoName === "string" ? body.newRepoName.slice(0, 120) : "";
    const newDescription = typeof body.newDescription === "string" ? body.newDescription.slice(0, 500) : "";
    const newAuthor = typeof body.newAuthor === "string" ? body.newAuthor.slice(0, 120) : "";
    const newLicense = typeof body.newLicense === "string" ? body.newLicense.slice(0, 40) : "keep";
    const newHomepage = typeof body.newHomepage === "string" ? body.newHomepage.slice(0, 200) : "";
    const originalReadme = typeof body.originalReadme === "string" ? body.originalReadme.slice(0, 4e4) : "";
    const packageJson = typeof body.packageJson === "string" ? body.packageJson.slice(0, 8e3) : "";
    const keptPaths = Array.isArray(body.keptPaths) ? body.keptPaths.filter((p) => typeof p === "string").slice(0, 180) : [];
    const removedPaths = Array.isArray(body.removedPaths) ? body.removedPaths.filter((p) => typeof p === "string").slice(0, 180) : [];
    if (!sourceRepo || !targetRepo) {
      res.status(400).json({ error: "Missing source or target repository details." });
      return;
    }
    const prompt = [
      "Rewrite the README.md for a freshly forked and cleaned GitHub repository.",
      "",
      `Original repository: ${sourceRepo}`,
      `New target repository: ${targetRepo}`,
      `New title: ${newRepoName || targetRepo}`,
      `New description: ${newDescription || "(keep concise and accurate based on code)"}`,
      `New author/maintainer: ${newAuthor || targetRepo.split("/")[0]}`,
      `New homepage: ${newHomepage || "(omit if empty)"}`,
      `New license: ${newLicense}`,
      "",
      "Files REMOVED during cleanup (do NOT reference, link to, or advertise these):",
      removedPaths.length ? removedPaths.join("\n") : "(none)",
      "",
      "Files KEPT in the cleaned repository (sample):",
      keptPaths.length ? keptPaths.join("\n") : "(none)",
      "",
      packageJson ? `package.json snapshot:
${packageJson}` : "",
      "",
      "Original README.md:",
      originalReadme || "(no original README provided \u2014 create a clean minimal one)",
      "",
      "Requirements:",
      "- Remove all upstream badges, sponsor links, OpenCollective links, and upstream author references.",
      "- Remove any links or sections referencing deleted files (e.g. removed CONTRIBUTING.md, CHANGELOG.md, CI workflows, Dockerfiles).",
      "- Update git clone URLs and paths to use the new target repository.",
      "- Keep the tone crisp, technical, and honest. Do not invent features that are not in the kept files or package.json.",
      "- Include a clean Project Structure code block reflecting only the kept files."
    ].join("\n");
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction: "You are a concise technical documentation editor specializing in preparing forked open-source repositories. Return strict JSON matching the requested schema.",
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              markdown: {
                type: "string",
                description: "The complete rewritten README.md markdown."
              },
              summary: {
                type: "string",
                description: "A 1-2 sentence summary of what was cleaned and updated."
              },
              removedReferences: {
                type: "array",
                items: { type: "string" },
                description: "Short list of upstream references, badges, or dead links removed."
              }
            },
            required: ["markdown", "summary", "removedReferences"]
          }
        }
      });
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "The documentation rewrite service returned an empty response." });
        return;
      }
      const parsedJson = JSON.parse(rawText);
      if (typeof parsedJson.markdown !== "string" || !parsedJson.markdown.trim()) {
        res.status(502).json({ error: "The documentation rewrite response did not contain valid markdown." });
        return;
      }
      res.json({
        markdown: parsedJson.markdown.endsWith("\n") ? parsedJson.markdown : `${parsedJson.markdown}
`,
        summary: parsedJson.summary || "Updated README for the new fork identity and removed stale references.",
        removedReferences: Array.isArray(parsedJson.removedReferences) ? parsedJson.removedReferences : []
      });
    } catch (err) {
      const status = typeof err?.status === "number" ? err.status : 502;
      const message = err instanceof Error ? err.message : "Documentation rewrite failed.";
      res.status(status >= 400 && status < 600 ? status : 502).json({
        error: `AI documentation rewrite failed: ${message}`
      });
    }
  });
  if (IS_PROD) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      try {
        const indexPath = path.resolve(__dirname, "index.html");
        let html = fs.readFileSync(indexPath, "utf-8");
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (e) {
        next(e);
      }
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RepoGutter server listening on http://localhost:${PORT}`);
  });
}
startServer();
