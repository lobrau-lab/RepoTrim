import { useCallback, useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { RepoSourceBar } from './components/RepoSourceBar';
import { FilesView } from './components/FilesView';
import { RulesView } from './components/RulesView';
import { DocsView } from './components/DocsView';
import { CliExportView } from './components/CliExportView';
import {
  RECOMMENDED_PRESET_IDS,
  deterministicRewriteReadme,
  evaluateFiles,
  generateConfigJson,
  generateLicenseNotice,
  generateNodeCli,
  generateReportMarkdown,
  generateShellScript,
  parseGitHubInput,
  patchPackageJson,
} from './lib/gutterEngine';
import { SAMPLE_REPO_FILES, SAMPLE_REPO_META } from './lib/sampleRepo';
import type {
  ExportPlan,
  FileAction,
  ForkConfig,
  LicenseOption,
  RepoFile,
  RepoMetadata,
  SavedProfile,
} from './lib/types';

const STORAGE_PROFILES_KEY = 'repogutter.profiles.v1';
const STORAGE_RECENT_KEY = 'repogutter.recent.v1';

function createInitialForkConfig(meta: RepoMetadata): ForkConfig {
  const allowedLicenses: LicenseOption[] = ['MIT', 'Apache-2.0', 'BSD-3-Clause', 'ISC', 'Unlicense'];
  const detectedLicense = allowedLicenses.includes(meta.license as LicenseOption)
    ? (meta.license as LicenseOption)
    : 'MIT';

  return {
    newOwner: 'my-username',
    newRepoName: meta.name,
    newDescription: meta.description,
    newHomepage: '',
    newAuthor: 'my-username',
    newLicense: detectedLicense,
    year: String(new Date().getFullYear()),
    stripFunding: true,
    stripUpstreamBadges: true,
    stripDeletedLinks: true,
    updateStructureTree: true,
    patchPackageJson: true,
    replacements: [],
  };
}

function readStoredProfiles(): SavedProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredRecent(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('files');
  const [repo, setRepo] = useState<RepoMetadata>(SAMPLE_REPO_META);
  const [rawFiles, setRawFiles] = useState<RepoFile[]>(SAMPLE_REPO_FILES);
  const [treeTruncated, setTreeTruncated] = useState(false);

  const [activePresetIds, setActivePresetIds] = useState<string[]>(RECOMMENDED_PRESET_IDS);
  const [customPatterns, setCustomPatterns] = useState<string[]>([]);
  const [manualOverrides, setManualOverrides] = useState<Record<string, 'keep' | 'remove'>>({});
  const [fork, setFork] = useState<ForkConfig>(() => createInitialForkConfig(SAMPLE_REPO_META));

  const [customReadme, setCustomReadme] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  const [repoLoading, setRepoLoading] = useState(false);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>(() => readStoredProfiles());
  const [recentRepos, setRecentRepos] = useState<string[]>(() => readStoredRecent());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(savedProfiles));
    } catch {
      // Ignore storage quota failures
    }
  }, [savedProfiles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(recentRepos));
    } catch {
      // Ignore storage quota failures
    }
  }, [recentRepos]);

  const readmeFile = useMemo(
    () => rawFiles.find((f) => f.path.toLowerCase() === 'readme.md') ?? null,
    [rawFiles],
  );
  const packageJsonFile = useMemo(
    () => rawFiles.find((f) => f.path === 'package.json') ?? null,
    [rawFiles],
  );
  const licenseFile = useMemo(
    () => rawFiles.find((f) => f.path.toLowerCase() === 'license' || f.path.toLowerCase() === 'license.md') ?? null,
    [rawFiles],
  );

  const modifiedPaths = useMemo(() => {
    const set = new Set<string>();
    if (readmeFile) set.add(readmeFile.path);
    if (packageJsonFile && fork.patchPackageJson) set.add(packageJsonFile.path);
    if (licenseFile && fork.newLicense !== 'keep') set.add(licenseFile.path);
    return set;
  }, [readmeFile, packageJsonFile, licenseFile, fork.patchPackageJson, fork.newLicense]);

  const evaluation = useMemo(
    () => evaluateFiles(rawFiles, activePresetIds, customPatterns, manualOverrides, modifiedPaths),
    [rawFiles, activePresetIds, customPatterns, manualOverrides, modifiedPaths],
  );

  const removedPaths = useMemo(
    () => evaluation.files.filter((f) => f.action === 'remove').map((f) => f.path),
    [evaluation.files],
  );
  const keptPaths = useMemo(
    () => evaluation.files.filter((f) => f.action !== 'remove').map((f) => f.path),
    [evaluation.files],
  );

  const originalReadme = readmeFile?.content ?? `# ${repo.name}\n\n${repo.description}\n`;

  const computedReadme = useMemo(
    () => deterministicRewriteReadme(originalReadme, repo, fork, keptPaths, removedPaths),
    [originalReadme, repo, fork, keptPaths, removedPaths],
  );

  const activeUpdatedReadme = customReadme ?? computedReadme;

  const updatedPackageJson = useMemo(() => {
    if (!packageJsonFile?.content) return null;
    return patchPackageJson(packageJsonFile.content, repo, fork);
  }, [packageJsonFile, repo, fork]);

  const updatedLicense = useMemo(
    () => generateLicenseNotice(fork.newLicense, fork.newAuthor || fork.newOwner, fork.year),
    [fork.newLicense, fork.newAuthor, fork.newOwner, fork.year],
  );

  const exportPlan: ExportPlan = useMemo(() => {
    const base: ExportPlan = {
      repo,
      fork,
      activePresetIds,
      customPatterns,
      removedPaths,
      keptPaths,
      updatedReadme: activeUpdatedReadme,
      updatedPackageJson,
      updatedLicense,
      reportMarkdown: '',
    };
    base.reportMarkdown = generateReportMarkdown(base);
    return base;
  }, [repo, fork, activePresetIds, customPatterns, removedPaths, keptPaths, activeUpdatedReadme, updatedPackageJson, updatedLicense]);

  const applyNewRepository = useCallback((meta: RepoMetadata, files: RepoFile[], truncated = false) => {
    setRepo(meta);
    setRawFiles(files);
    setTreeTruncated(truncated);
    setManualOverrides({});
    setCustomReadme(null);
    setAiSummary(null);
    setAiError(null);
    setFork(createInitialForkConfig(meta));
    setRepoError(null);
  }, []);

  const handleLoadGitHub = async (input: string) => {
    const parsed = parseGitHubInput(input);
    if (!parsed) {
      setRepoError('Enter a valid GitHub repository such as "owner/repo" or "https://github.com/owner/repo".');
      return;
    }

    setRepoLoading(true);
    setRepoError(null);
    try {
      const response = await fetch(`/api/github/repo?repo=${encodeURIComponent(parsed.fullName)}`);
      const data = (await response.json()) as {
        meta?: RepoMetadata;
        files?: RepoFile[];
        truncated?: boolean;
        error?: string;
      };
      if (!response.ok || !data.meta || !data.files) {
        setRepoError(data.error || 'Could not load that repository from GitHub.');
        return;
      }
      applyNewRepository(data.meta, data.files, Boolean(data.truncated));
      setRecentRepos((prev) => [data.meta!.fullName, ...prev.filter((r) => r !== data.meta!.fullName)].slice(0, 6));
    } catch {
      setRepoError('Network error while contacting the server. Try importing a local ZIP archive instead.');
    } finally {
      setRepoLoading(false);
    }
  };

  const handleImportZip = async (file: File) => {
    setRepoLoading(true);
    setRepoError(null);
    try {
      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files).filter((entry) => !entry.dir && !entry.name.startsWith('__MACOSX/'));
      if (entries.length === 0) {
        setRepoError('That ZIP archive does not contain any files.');
        return;
      }

      // Detect common GitHub zip top-level wrapper folder (e.g. repo-main/)
      const firstSegments = new Set(entries.map((e) => e.name.split('/')[0]));
      const stripPrefix = firstSegments.size === 1 && entries.every((e) => e.name.includes('/'))
        ? `${Array.from(firstSegments)[0]}/`
        : '';

      const preloadSet = new Set(['readme.md', 'package.json', 'license', 'contributing.md']);
      const parsedFiles: RepoFile[] = [];

      for (const entry of entries.slice(0, 2500)) {
        const cleanPath = stripPrefix ? entry.name.slice(stripPrefix.length) : entry.name;
        if (!cleanPath || cleanPath.startsWith('.git/')) continue;
        const data = await entry.async('uint8array');
        const lower = cleanPath.toLowerCase();
        let content: string | undefined;
        if ((preloadSet.has(lower) || data.byteLength <= 16384) && data.byteLength <= 180000) {
          const isBinary = data.subarray(0, 512).includes(0);
          if (!isBinary) {
            content = new TextDecoder('utf-8', { fatal: false }).decode(data);
          }
        }
        parsedFiles.push({
          path: cleanPath,
          size: data.byteLength,
          content,
        });
      }

      const repoName = file.name.replace(/\.zip$/i, '').replace(/[^A-Za-z0-9._-]/g, '-') || 'imported-repo';
      let description = 'Imported from local ZIP archive.';
      let license = 'MIT';
      const pkg = parsedFiles.find((f) => f.path === 'package.json');
      if (pkg?.content) {
        try {
          const parsedPkg = JSON.parse(pkg.content) as { description?: string; license?: string };
          if (parsedPkg.description) description = parsedPkg.description;
          if (parsedPkg.license) license = parsedPkg.license;
        } catch {
          // Ignore malformed package.json
        }
      }

      applyNewRepository(
        {
          owner: 'local',
          name: repoName,
          fullName: `local/${repoName}`,
          defaultBranch: 'main',
          description,
          homepage: '',
          license,
          source: 'zip',
          fetchedAt: new Date().toISOString(),
        },
        parsedFiles,
        entries.length > 2500,
      );
    } catch {
      setRepoError('Failed to read the selected ZIP file. Verify it is a valid archive.');
    } finally {
      setRepoLoading(false);
    }
  };

  const handleLoadSample = () => {
    applyNewRepository(SAMPLE_REPO_META, SAMPLE_REPO_FILES, false);
  };

  const handleLoadFileContent = async (filePath: string): Promise<string | null> => {
    const existing = rawFiles.find((f) => f.path === filePath);
    if (existing?.content !== undefined) return existing.content;
    if (repo.source !== 'github') return null;

    try {
      const url = `/api/github/file?repo=${encodeURIComponent(repo.fullName)}&branch=${encodeURIComponent(repo.defaultBranch)}&path=${encodeURIComponent(filePath)}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = (await res.json()) as { content?: string };
      if (typeof data.content !== 'string') return null;
      setRawFiles((prev) => prev.map((f) => (f.path === filePath ? { ...f, content: data.content } : f)));
      return data.content;
    } catch {
      return null;
    }
  };

  const handleTogglePreset = (presetId: string) => {
    setActivePresetIds((prev) =>
      prev.includes(presetId) ? prev.filter((id) => id !== presetId) : [...prev, presetId],
    );
  };

  const handleToggleFileOverride = (filePath: string, currentAction: FileAction) => {
    const nextOverride = currentAction === 'remove' ? 'keep' : 'remove';
    setManualOverrides((prev) => ({
      ...prev,
      [filePath]: nextOverride,
    }));
  };

  const handleAutoCleanReadme = () => {
    setCustomReadme(computedReadme);
    setAiError(null);
    setAiSummary('Applied rule-based cleanup using your fork identity, removed files, and kept directory tree.');
  };

  const handleAiRewriteReadme = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const newOwner = fork.newOwner.trim() || repo.owner;
      const newRepoName = fork.newRepoName.trim() || repo.name;
      const response = await fetch('/api/docs/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceRepo: repo.fullName,
          targetRepo: `${newOwner}/${newRepoName}`,
          newRepoName,
          newDescription: fork.newDescription,
          newAuthor: fork.newAuthor || newOwner,
          newLicense: fork.newLicense,
          newHomepage: fork.newHomepage,
          originalReadme,
          packageJson: packageJsonFile?.content ?? '',
          keptPaths,
          removedPaths,
        }),
      });
      const data = (await response.json()) as {
        markdown?: string;
        summary?: string;
        removedReferences?: string[];
        error?: string;
      };
      if (!response.ok || !data.markdown) {
        setAiError(data.error || 'Could not rewrite documentation with AI.');
        return;
      }
      setCustomReadme(data.markdown);
      setAiSummary(data.summary || 'Rewrote README.md with AI for your fork.');
    } catch {
      setAiError('Network error while requesting AI documentation rewrite. Try "Auto-Clean Docs" instead.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();
      zip.file('repogutter.mjs', generateNodeCli(exportPlan));
      zip.file('cleanup.sh', generateShellScript(exportPlan));
      zip.file('repogutter.config.json', generateConfigJson(exportPlan));
      zip.file('GUTTER_REPORT.md', generateReportMarkdown(exportPlan));
      if (exportPlan.updatedReadme) {
        zip.file('README.md', exportPlan.updatedReadme);
      }
      if (exportPlan.updatedPackageJson) {
        zip.file('package.json', exportPlan.updatedPackageJson);
      }
      if (exportPlan.updatedLicense) {
        zip.file('LICENSE', exportPlan.updatedLicense);
      }

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = (fork.newRepoName.trim() || repo.name).replace(/[^A-Za-z0-9._-]/g, '-');
      a.href = url;
      a.download = `${safeName}-repogutter.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveProfile = (name: string) => {
    const profile: SavedProfile = {
      id: `${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      activePresetIds,
      customPatterns,
      stripFunding: fork.stripFunding,
      stripUpstreamBadges: fork.stripUpstreamBadges,
      stripDeletedLinks: fork.stripDeletedLinks,
      updateStructureTree: fork.updateStructureTree,
      patchPackageJson: fork.patchPackageJson,
      newLicense: fork.newLicense,
    };
    setSavedProfiles((prev) => [profile, ...prev]);
  };

  const handleApplyProfile = (profile: SavedProfile) => {
    setActivePresetIds(profile.activePresetIds);
    setCustomPatterns(profile.customPatterns);
    setManualOverrides({});
    setFork((prev) => ({
      ...prev,
      stripFunding: profile.stripFunding,
      stripUpstreamBadges: profile.stripUpstreamBadges,
      stripDeletedLinks: profile.stripDeletedLinks,
      updateStructureTree: profile.updateStructureTree,
      patchPackageJson: profile.patchPackageJson,
      newLicense: profile.newLicense,
    }));
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-canvas text-ink">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onExportZip={handleExportZip}
        isExporting={isExporting}
      />

      <RepoSourceBar
        repo={repo}
        totalFiles={rawFiles.length}
        isLoading={repoLoading}
        error={repoError}
        recentRepos={recentRepos}
        truncated={treeTruncated}
        onLoadGitHub={handleLoadGitHub}
        onImportZip={handleImportZip}
        onLoadSample={handleLoadSample}
        onClearError={() => setRepoError(null)}
      />

      <main className="flex-1 min-h-0 flex flex-col">
        {activeTab === 'files' && (
          <FilesView
            rawFiles={rawFiles}
            evaluatedFiles={evaluation.files}
            summary={evaluation.summary}
            activePresetIds={activePresetIds}
            customPatterns={customPatterns}
            manualOverrides={manualOverrides}
            onTogglePreset={handleTogglePreset}
            onApplyRecommended={() => {
              setActivePresetIds(RECOMMENDED_PRESET_IDS);
              setManualOverrides({});
            }}
            onKeepAll={() => {
              setActivePresetIds([]);
              setCustomPatterns([]);
              setManualOverrides({});
            }}
            onResetOverrides={() => setManualOverrides({})}
            onAddCustomPattern={(pattern) => setCustomPatterns((prev) => [...prev, pattern])}
            onRemoveCustomPattern={(pattern) => setCustomPatterns((prev) => prev.filter((p) => p !== pattern))}
            onToggleFileOverride={handleToggleFileOverride}
            onLoadFileContent={handleLoadFileContent}
          />
        )}

        {activeTab === 'rules' && (
          <RulesView
            fork={fork}
            sourceRepoFullName={repo.fullName}
            savedProfiles={savedProfiles}
            onChangeFork={(next) => {
              setFork((prev) => ({ ...prev, ...next }));
              setCustomReadme(null);
            }}
            onAddReplacement={(find, replace) =>
              setFork((prev) => ({
                ...prev,
                replacements: [
                  ...prev.replacements,
                  { id: `${Date.now()}`, find, replace, enabled: true },
                ],
              }))
            }
            onToggleReplacement={(id) =>
              setFork((prev) => ({
                ...prev,
                replacements: prev.replacements.map((r) =>
                  r.id === id ? { ...r, enabled: !r.enabled } : r,
                ),
              }))
            }
            onRemoveReplacement={(id) =>
              setFork((prev) => ({
                ...prev,
                replacements: prev.replacements.filter((r) => r.id !== id),
              }))
            }
            onSaveProfile={handleSaveProfile}
            onApplyProfile={handleApplyProfile}
            onDeleteProfile={(id) => setSavedProfiles((prev) => prev.filter((p) => p.id !== id))}
          />
        )}

        {activeTab === 'docs' && (
          <DocsView
            originalReadme={originalReadme}
            updatedReadme={activeUpdatedReadme}
            originalPackageJson={packageJsonFile?.content ?? null}
            updatedPackageJson={updatedPackageJson}
            originalLicense={licenseFile?.content ?? null}
            updatedLicense={updatedLicense}
            aiLoading={aiLoading}
            aiError={aiError}
            aiSummary={aiSummary}
            onAutoCleanReadme={handleAutoCleanReadme}
            onAiRewriteReadme={handleAiRewriteReadme}
            onEditReadme={(content) => setCustomReadme(content)}
            onResetReadme={() => {
              setCustomReadme(originalReadme);
              setAiSummary(null);
              setAiError(null);
            }}
            onDismissAiError={() => setAiError(null)}
          />
        )}

        {activeTab === 'cli' && (
          <CliExportView
            plan={exportPlan}
            onExportZip={handleExportZip}
            isExporting={isExporting}
          />
        )}
      </main>
    </div>
  );
}
