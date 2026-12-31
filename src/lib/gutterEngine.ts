import type {
  CleanupPreset,
  DiffLine,
  EvaluatedFile,
  EvaluationSummary,
  ExportPlan,
  ForkConfig,
  LicenseOption,
  RepoFile,
  RepoMetadata,
} from './types';

export const BUILT_IN_PRESETS: CleanupPreset[] = [
  {
    id: 'github-funding',
    label: 'Funding & Sponsors',
    description: 'Remove upstream sponsorship and donation configuration.',
    recommended: true,
    patterns: ['.github/FUNDING.yml', '.github/FUNDING.yaml', 'FUNDING.yml', '.opencollective.yml'],
  },
  {
    id: 'github-templates',
    label: 'Issue & PR Templates',
    description: 'Drop upstream issue forms, PR templates, and codeowners.',
    recommended: true,
    patterns: [
      '.github/ISSUE_TEMPLATE/**',
      '.github/ISSUE_TEMPLATE.md',
      '.github/PULL_REQUEST_TEMPLATE/**',
      '.github/PULL_REQUEST_TEMPLATE.md',
      '.github/pull_request_template.md',
      '.github/CODEOWNERS',
      '.github/SECURITY.md',
      '.github/SUPPORT.md',
    ],
  },
  {
    id: 'github-ci',
    label: 'CI & Workflows',
    description: 'Remove GitHub Actions, CircleCI, Travis, and Dependabot files.',
    recommended: true,
    patterns: [
      '.github/workflows/**',
      '.github/dependabot.yml',
      '.github/dependabot.yaml',
      '.github/stale.yml',
      '.github/release-drafter.yml',
      '.github/labeler.yml',
      '.circleci/**',
      '.travis.yml',
      '.gitlab-ci.yml',
      'azure-pipelines.yml',
      'Jenkinsfile',
      '.buildkite/**',
      '.renovaterc',
      '.renovaterc.json',
      'renovate.json',
    ],
  },
  {
    id: 'community-meta',
    label: 'Community Meta Docs',
    description: 'Strip upstream contributing guides, code of conduct, and governance docs.',
    recommended: true,
    patterns: [
      'CODE_OF_CONDUCT.md',
      'CONTRIBUTING.md',
      'GOVERNANCE.md',
      'MAINTAINERS.md',
      'AUTHORS',
      'AUTHORS.md',
      'CONTRIBUTORS.md',
      'SUPPORT.md',
      'SECURITY.md',
      'NOTICE',
      'ROADMAP.md',
    ],
  },
  {
    id: 'changelogs-release',
    label: 'Changelogs & Release Config',
    description: 'Clear release history, semantic-release, and changesets metadata.',
    recommended: true,
    patterns: [
      'CHANGELOG.md',
      'CHANGES.md',
      'HISTORY.md',
      'RELEASE.md',
      '.releaserc',
      '.releaserc.*',
      '.changeset/**',
      '.commitlintrc*',
      'commitlint.config.*',
    ],
  },
  {
    id: 'docker-infra',
    label: 'Docker & DevContainers',
    description: 'Remove container configs, compose files, and deploy manifests.',
    recommended: false,
    patterns: [
      'Dockerfile',
      'Dockerfile.*',
      '.dockerignore',
      'docker-compose*.yml',
      'docker-compose*.yaml',
      '.devcontainer/**',
      'fly.toml',
      'vercel.json',
      'netlify.toml',
      'render.yaml',
      'Procfile',
      'k8s/**',
      'terraform/**',
    ],
  },
  {
    id: 'tests-fixtures',
    label: 'Tests & Fixtures',
    description: 'Strip unit/e2e test suites, snapshots, mocks, and coverage configs.',
    recommended: false,
    patterns: [
      '**/__tests__/**',
      '**/__mocks__/**',
      'tests/**',
      'test/**',
      'e2e/**',
      'cypress/**',
      'playwright/**',
      '*.test.*',
      '*.spec.*',
      'jest.config.*',
      'vitest.config.*',
      'cypress.config.*',
      'playwright.config.*',
    ],
  },
  {
    id: 'examples-demos',
    label: 'Examples & Demos',
    description: 'Drop example projects, showcase folders, and benchmarks.',
    recommended: false,
    patterns: ['examples/**', 'example/**', 'demo/**', 'demos/**', 'benchmarks/**', 'sandbox/**'],
  },
  {
    id: 'editor-configs',
    label: 'Editor & Git Hooks',
    description: 'Remove Husky hooks, editor settings, and repo-specific tooling files.',
    recommended: false,
    patterns: [
      '.vscode/**',
      '.idea/**',
      '.husky/**',
      '.editorconfig',
      '.gitattributes',
      '.mailmap',
      '.lintstagedrc*',
      '.all-contributorsrc',
    ],
  },
  {
    id: 'docs-site',
    label: 'Extra Docs & Assets',
    description: 'Remove documentation folders, ADRs, and marketing banners.',
    recommended: false,
    patterns: ['docs/**', 'doc/**', 'website/**', '.github/assets/**', 'assets/screenshots/**'],
  },
];

export const RECOMMENDED_PRESET_IDS = BUILT_IN_PRESETS.filter((p) => p.recommended).map((p) => p.id);

const SAFE_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;

export function parseGitHubInput(raw: string): { owner: string; repo: string; fullName: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let owner = '';
  let repo = '';

  // Handle SSH: git@github.com:owner/repo.git
  const sshMatch = trimmed.match(/^git@github\.com:([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/i);
  if (sshMatch) {
    owner = sshMatch[1];
    repo = sshMatch[2];
  } else if (/^https?:\/\//i.test(trimmed) || /^github\.com\//i.test(trimmed)) {
    // Handle HTTPS URL or bare github.com/owner/repo
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const url = new URL(normalized);
      if (url.hostname.toLowerCase() !== 'github.com' && url.hostname.toLowerCase() !== 'www.github.com') {
        return null;
      }
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length < 2) return null;
      owner = parts[0];
      repo = parts[1].replace(/\.git$/i, '');
    } catch {
      return null;
    }
  } else {
    // Handle shorthand: owner/repo
    const parts = trimmed.replace(/^\/+|\/+$/g, '').split('/');
    if (parts.length !== 2) return null;
    owner = parts[0];
    repo = parts[1].replace(/\.git$/i, '');
  }

  if (!owner || !repo || owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    return null;
  }
  if (!SAFE_SEGMENT_RE.test(owner) || !SAFE_SEGMENT_RE.test(repo)) {
    return null;
  }

  return { owner, repo, fullName: `${owner}/${repo}` };
}

export function normalizeRepoPath(input: string): string {
  return input
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/\/+/g, '/')
    .trim();
}

export function isUnsafePath(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  if (!normalized) return true;
  if (normalized.includes('\0')) return true;
  if (normalized === '.git' || normalized.startsWith('.git/')) return true;
  const segments = normalized.split('/');
  return segments.some((seg) => seg === '..' || seg === '');
}

/**
 * Safely compiles a gitignore-style glob pattern to a RegExp without nested quantifiers.
 */
export function globToRegExp(rawPattern: string): RegExp {
  const pattern = normalizeRepoPath(rawPattern).replace(/\/$/, '');
  if (!pattern) {
    return /$^/;
  }

  let regexStr = '';
  let i = 0;

  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        // Consume any extra consecutive asterisks to stay linear
        while (pattern[i] === '*') i += 1;
        if (pattern[i] === '/') {
          regexStr += '(?:.*/)?';
          i += 1;
        } else {
          regexStr += '.*';
        }
      } else {
        regexStr += '[^/]*';
        i += 1;
      }
    } else if (ch === '?') {
      regexStr += '[^/]';
      i += 1;
    } else if (/[.+^${}()|[\]\\]/.test(ch)) {
      regexStr += `\\${ch}`;
      i += 1;
    } else {
      regexStr += ch;
      i += 1;
    }
  }

  // If pattern has no slash, allow matching either root-level or nested basename
  if (!pattern.includes('/')) {
    return new RegExp(`^(?:.*/)?${regexStr}$`, 'i');
  }
  return new RegExp(`^${regexStr}$`, 'i');
}

export function matchesPattern(filePath: string, rawPattern: string): boolean {
  const cleanPath = normalizeRepoPath(filePath);
  const pattern = normalizeRepoPath(rawPattern);
  if (!cleanPath || !pattern) return false;
  if (isUnsafePath(cleanPath)) return false;

  const trimmedPattern = pattern.replace(/\/$/, '');
  if (trimmedPattern.endsWith('/**')) {
    const prefix = trimmedPattern.slice(0, -3);
    if (prefix && (cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))) {
      return true;
    }
  }

  return globToRegExp(pattern).test(cleanPath);
}

export function evaluateFiles(
  files: RepoFile[],
  activePresetIds: string[],
  customPatterns: string[],
  manualOverrides: Record<string, 'keep' | 'remove'>,
  modifiedPaths: Set<string> = new Set(),
): { files: EvaluatedFile[]; summary: EvaluationSummary } {
  const activePresets = BUILT_IN_PRESETS.filter((p) => activePresetIds.includes(p.id));
  const cleanCustom = customPatterns.map((p) => p.trim()).filter(Boolean);

  let keptCount = 0;
  let removedCount = 0;
  let modifiedCount = 0;
  let totalBytes = 0;
  let reclaimedBytes = 0;
  let keptBytes = 0;

  const evaluated: EvaluatedFile[] = files.map((file) => {
    totalBytes += file.size;

    const override = manualOverrides[file.path];
    if (override === 'remove' && !isUnsafePath(file.path)) {
      removedCount += 1;
      reclaimedBytes += file.size;
      return {
        ...file,
        action: 'remove',
        reason: 'Manual removal',
        source: 'manual',
      };
    }

    if (override === 'keep') {
      if (modifiedPaths.has(file.path)) {
        modifiedCount += 1;
        keptBytes += file.size;
        return {
          ...file,
          action: 'modify',
          reason: 'Kept manually · will rewrite',
          source: 'doc-rewrite',
        };
      }
      keptCount += 1;
      keptBytes += file.size;
      return {
        ...file,
        action: 'keep',
        reason: 'Kept manually',
        source: 'manual',
      };
    }

    // Check custom patterns first
    for (const pattern of cleanCustom) {
      if (matchesPattern(file.path, pattern)) {
        removedCount += 1;
        reclaimedBytes += file.size;
        return {
          ...file,
          action: 'remove',
          reason: `Custom: ${pattern}`,
          source: 'custom',
        };
      }
    }

    // Check active presets
    for (const preset of activePresets) {
      for (const pattern of preset.patterns) {
        if (matchesPattern(file.path, pattern)) {
          removedCount += 1;
          reclaimedBytes += file.size;
          return {
            ...file,
            action: 'remove',
            reason: preset.label,
            source: 'preset',
            presetId: preset.id,
          };
        }
      }
    }

    if (modifiedPaths.has(file.path)) {
      modifiedCount += 1;
      keptBytes += file.size;
      return {
        ...file,
        action: 'modify',
        reason: 'Rewritten for fork',
        source: 'doc-rewrite',
      };
    }

    keptCount += 1;
    keptBytes += file.size;
    return {
      ...file,
      action: 'keep',
      reason: 'Retained',
      source: 'default',
    };
  });

  return {
    files: evaluated,
    summary: {
      totalFiles: files.length,
      keptCount,
      removedCount,
      modifiedCount,
      totalBytes,
      reclaimedBytes,
      keptBytes,
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function countPresetMatches(files: RepoFile[], preset: CleanupPreset): number {
  let count = 0;
  for (const file of files) {
    if (preset.patterns.some((pattern) => matchesPattern(file.path, pattern))) {
      count += 1;
    }
  }
  return count;
}

interface TreeNode {
  name: string;
  children: Map<string, TreeNode>;
  isFile: boolean;
}

export function buildDirectoryTree(paths: string[], rootName = '.', maxDepth = 3, maxLines = 45): string {
  const root: TreeNode = { name: rootName, children: new Map(), isFile: false };

  for (const rawPath of paths) {
    const clean = normalizeRepoPath(rawPath);
    if (!clean) continue;
    const parts = clean.split('/');
    let node = root;
    parts.forEach((part, idx) => {
      let child = node.children.get(part);
      if (!child) {
        child = { name: part, children: new Map(), isFile: idx === parts.length - 1 };
        node.children.set(part, child);
      }
      if (idx === parts.length - 1) child.isFile = true;
      node = child;
    });
  }

  const lines: string[] = [`${rootName}/`];
  let truncated = false;

  const walk = (node: TreeNode, prefix: string, depth: number) => {
    if (depth > maxDepth || lines.length >= maxLines) {
      if (node.children.size > 0 && lines.length >= maxLines) truncated = true;
      return;
    }
    const entries = Array.from(node.children.values()).sort((a, b) => {
      if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
      return a.name.localeCompare(b.name);
    });

    entries.forEach((entry, index) => {
      if (lines.length >= maxLines) {
        truncated = true;
        return;
      }
      const isLast = index === entries.length - 1;
      const branch = isLast ? '└── ' : '├── ';
      const suffix = !entry.isFile && entry.children.size > 0 ? '/' : '';
      lines.push(`${prefix}${branch}${entry.name}${suffix}`);
      if (entry.children.size > 0) {
        if (depth < maxDepth) {
          walk(entry, `${prefix}${isLast ? '    ' : '│   '}`, depth + 1);
        } else {
          lines.push(`${prefix}${isLast ? '    ' : '│   '}└── ... (${entry.children.size} items)`);
        }
      }
    });
  };

  walk(root, '', 1);
  if (truncated) lines.push('└── ...');
  return lines.join('\n');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function deterministicRewriteReadme(
  originalReadme: string,
  repo: RepoMetadata,
  fork: ForkConfig,
  keptPaths: string[],
  removedPaths: string[],
): string {
  let text = originalReadme.replace(/\r\n/g, '\n');

  const newOwner = fork.newOwner.trim() || repo.owner;
  const newRepoName = fork.newRepoName.trim() || repo.name;
  const newFullName = `${newOwner}/${newRepoName}`;
  const removedSet = new Set(removedPaths.map((p) => normalizeRepoPath(p).toLowerCase()));
  const removedBasenames = new Set(
    removedPaths.map((p) => {
      const clean = normalizeRepoPath(p);
      return clean.split('/').pop()?.toLowerCase() ?? clean.toLowerCase();
    }),
  );

  // 1. Strip upstream CI/sponsor/shields badges if enabled
  if (fork.stripUpstreamBadges) {
    const lines = text.split('\n');
    const filtered = lines.filter((line) => {
      const trimmed = line.trim();
      const isBadgeLine =
        /^\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)$/.test(trimmed) ||
        /^!\[[^\]]*\]\(https?:\/\/(img\.shields\.io|github\.com\/.*\/workflows|codecov\.io|coveralls\.io|badge\.)[^)]*\)$/i.test(trimmed);
      if (isBadgeLine) return false;
      if (trimmed.includes('shields.io/') && trimmed.includes(repo.fullName)) return false;
      if (trimmed.toLowerCase().includes('opencollective.com') || trimmed.toLowerCase().includes('buymeacoffee.com')) {
        return false;
      }
      if (trimmed.toLowerCase().includes('github.com/sponsors/')) return false;
      return true;
    });
    text = filtered.join('\n');
  }

  // 2. Replace exact upstream strings + user replacements
  const pairs: Array<{ find: string; replace: string }> = [
    { find: `https://github.com/${repo.fullName}`, replace: `https://github.com/${newFullName}` },
    { find: `git@github.com:${repo.fullName}.git`, replace: `git@github.com:${newFullName}.git` },
    { find: repo.fullName, replace: newFullName },
    ...fork.replacements
      .filter((r) => r.enabled && r.find.trim().length > 0)
      .map((r) => ({ find: r.find, replace: r.replace })),
  ];

  // Replace standalone repo name when different and non-trivial
  if (repo.name && newRepoName && repo.name !== newRepoName && repo.name.length >= 3) {
    pairs.push({ find: repo.name, replace: newRepoName });
  }
  // Replace upstream owner name when customized
  if (repo.owner && newOwner && repo.owner !== newOwner && repo.owner.length >= 3) {
    pairs.push({ find: repo.owner, replace: newOwner });
  }

  for (const pair of pairs) {
    const pattern = new RegExp(escapeRegExp(pair.find), 'g');
    text = text.replace(pattern, pair.replace);
  }

  // 3. Remove markdown bullet/lines that link to deleted files
  if (fork.stripDeletedLinks && removedPaths.length > 0) {
    const lines = text.split('\n');
    const keptLines = lines.filter((line) => {
      const linkMatches = Array.from(line.matchAll(/\[[^\]]+\]\(([^)#]+)(?:#[^)]*)?\)/g));
      for (const match of linkMatches) {
        const target = match[1].trim();
        if (/^https?:\/\//i.test(target) || target.startsWith('mailto:')) continue;
        const normalizedTarget = normalizeRepoPath(target).toLowerCase();
        if (removedSet.has(normalizedTarget)) return false;
        const base = normalizedTarget.split('/').pop() ?? '';
        if (
          removedBasenames.has(base) &&
          ['contributing.md', 'code_of_conduct.md', 'changelog.md', 'security.md', 'funding.yml', 'support.md'].includes(base)
        ) {
          return false;
        }
      }
      return true;
    });
    text = keptLines.join('\n');
  }

  // 4. Remove empty meta/sponsor sections left behind after line/badge stripping
  text = text.replace(
    /\n##\s+(?:Contributing|Code of Conduct|Changelog|Sponsors?|Security)\s*\n+(?=(?:##\s|$))/gi,
    '\n',
  );
  const removedLower = new Set(removedPaths.map((p) => normalizeRepoPath(p).toLowerCase()));
  if (removedLower.has('.github/funding.yml') || removedLower.has('.github/funding.yaml')) {
    text = text.replace(/\n##\s+Sponsors?\s*\n+[\s\S]*?(?=\n##\s|$)/gi, '\n');
  }

  // 5. Update H1 title and description if provided
  const lines = text.split('\n');
  const h1Index = lines.findIndex((l) => /^#\s+/.test(l));
  if (h1Index !== -1 && fork.newRepoName.trim()) {
    lines[h1Index] = `# ${fork.newRepoName.trim()}`;
    if (fork.newDescription.trim()) {
      let descIdx = h1Index + 1;
      while (descIdx < lines.length && lines[descIdx].trim() === '') descIdx += 1;
      if (descIdx < lines.length && !/^#/.test(lines[descIdx]) && !/^```/.test(lines[descIdx]) && !/^[-*]/.test(lines[descIdx])) {
        lines[descIdx] = fork.newDescription.trim();
      } else {
        lines.splice(h1Index + 1, 0, '', fork.newDescription.trim());
      }
    }
    text = lines.join('\n');
  } else if (fork.newRepoName.trim()) {
    text = `# ${fork.newRepoName.trim()}\n\n${fork.newDescription.trim()}\n\n${text}`.trim();
  }

  // 6. Update License line if user chose a specific license
  if (fork.newLicense !== 'keep') {
    const licenseSection = `## License\n\n${fork.newLicense} © ${fork.year || new Date().getFullYear()} ${fork.newAuthor.trim() || newOwner}`;
    if (/\n##\s+License\s*\n[\s\S]*?(?=\n##\s|$)/i.test(text)) {
      text = text.replace(/\n##\s+License\s*\n[\s\S]*?(?=\n##\s|$)/i, `\n${licenseSection}\n`);
    } else {
      text = `${text.trim()}\n\n${licenseSection}\n`;
    }
  }

  // 7. Update or append clean Project Structure block from kept files only
  if (fork.updateStructureTree && keptPaths.length > 0) {
    const treeBlock = `## Project Structure\n\n\`\`\`text\n${buildDirectoryTree(keptPaths, newRepoName, 3, 40)}\n\`\`\`\n`;
    const sectionRe = /##\s+(?:Project Structure|Directory Structure|Repository Structure|File Structure)\s*\n+```[a-z]*\n[\s\S]*?```\s*/i;
    if (sectionRe.test(text)) {
      text = text.replace(sectionRe, `${treeBlock}\n`);
    } else {
      const licenseIdx = text.search(/\n##\s+License/i);
      if (licenseIdx !== -1) {
        text = `${text.slice(0, licenseIdx).trim()}\n\n${treeBlock}\n${text.slice(licenseIdx).trim()}\n`;
      } else {
        text = `${text.trim()}\n\n${treeBlock}`;
      }
    }
  }

  // Collapse excessive blank lines
  return `${text.replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

export function patchPackageJson(originalRaw: string, repo: RepoMetadata, fork: ForkConfig): string | null {
  if (!fork.patchPackageJson) return null;
  try {
    const pkg = JSON.parse(originalRaw) as Record<string, unknown>;
    const newOwner = fork.newOwner.trim() || repo.owner;
    const newRepoName = fork.newRepoName.trim() || repo.name;
    const newFullName = `${newOwner}/${newRepoName}`;

    if (newRepoName) pkg.name = newRepoName.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    if (fork.newDescription.trim()) pkg.description = fork.newDescription.trim();
    if (fork.newAuthor.trim()) pkg.author = fork.newAuthor.trim();
    if (fork.newLicense !== 'keep') pkg.license = fork.newLicense;

    pkg.repository = {
      type: 'git',
      url: `git+https://github.com/${newFullName}.git`,
    };
    pkg.bugs = {
      url: `https://github.com/${newFullName}/issues`,
    };
    pkg.homepage = fork.newHomepage.trim() || `https://github.com/${newFullName}#readme`;

    if (fork.stripFunding && 'funding' in pkg) {
      delete pkg.funding;
    }

    return `${JSON.stringify(pkg, null, 2)}\n`;
  } catch {
    return null;
  }
}

export function generateLicenseNotice(license: LicenseOption, author: string, year: string): string | null {
  if (license === 'keep') return null;
  const holder = author.trim() || 'Repository Owner';
  const y = year.trim() || String(new Date().getFullYear());
  const spdxUrl = `https://spdx.org/licenses/${license}.html`;
  return [
    `SPDX-License-Identifier: ${license}`,
    `Copyright (c) ${y} ${holder}`,
    '',
    `This repository is distributed under the ${license} license.`,
    `Full canonical license text: ${spdxUrl}`,
    '',
  ].join('\n');
}

export function computeLineDiff(originalText: string, updatedText: string): {
  lines: DiffLine[];
  added: number;
  removed: number;
} {
  const a = originalText.replace(/\r\n/g, '\n').split('\n');
  const b = updatedText.replace(/\r\n/g, '\n').split('\n');

  const n = a.length;
  const m = b.length;

  // Guard huge files from quadratic DP allocation
  if (n * m > 250000) {
    const lines: DiffLine[] = [
      ...a.map((content, idx) => ({ type: 'remove' as const, content, oldLine: idx + 1 })),
      ...b.map((content, idx) => ({ type: 'add' as const, content, newLine: idx + 1 })),
    ];
    return { lines, added: b.length, removed: a.length };
  }

  const dp: Int32Array[] = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ type: 'context', content: a[i], oldLine: i + 1, newLine: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'remove', content: a[i], oldLine: i + 1 });
      removed += 1;
      i += 1;
    } else {
      lines.push({ type: 'add', content: b[j], newLine: j + 1 });
      added += 1;
      j += 1;
    }
  }

  while (i < n) {
    lines.push({ type: 'remove', content: a[i], oldLine: i + 1 });
    removed += 1;
    i += 1;
  }
  while (j < m) {
    lines.push({ type: 'add', content: b[j], newLine: j + 1 });
    added += 1;
    j += 1;
  }

  return { lines, added, removed };
}

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

export function generateConfigJson(plan: ExportPlan): string {
  const newOwner = plan.fork.newOwner.trim() || plan.repo.owner;
  const newRepoName = plan.fork.newRepoName.trim() || plan.repo.name;

  const config = {
    sourceRepo: plan.repo.fullName,
    targetRepo: `${newOwner}/${newRepoName}`,
    description: plan.fork.newDescription || undefined,
    author: plan.fork.newAuthor || undefined,
    homepage: plan.fork.newHomepage || `https://github.com/${newOwner}/${newRepoName}`,
    license: plan.fork.newLicense,
    presets: plan.activePresetIds,
    customPatterns: plan.customPatterns,
    removePaths: plan.removedPaths.filter((p) => !isUnsafePath(p)),
    replacements: [
      { find: plan.repo.fullName, replace: `${newOwner}/${newRepoName}` },
      ...plan.fork.replacements
        .filter((r) => r.enabled && r.find.trim())
        .map((r) => ({ find: r.find, replace: r.replace })),
    ],
    patchPackageJson: plan.fork.patchPackageJson,
    stripFunding: plan.fork.stripFunding,
    generatedAt: new Date().toISOString(),
  };

  return `${JSON.stringify(config, null, 2)}\n`;
}

export function generateNodeCli(plan: ExportPlan): string {
  const safeRemoved = plan.removedPaths.filter((p) => !isUnsafePath(p));
  const newOwner = plan.fork.newOwner.trim() || plan.repo.owner;
  const newRepoName = plan.fork.newRepoName.trim() || plan.repo.name;
  const payload = JSON.stringify(
    {
      sourceRepo: plan.repo.fullName,
      targetRepo: `${newOwner}/${newRepoName}`,
      removePaths: safeRemoved,
      patchPackageJson: plan.fork.patchPackageJson,
      stripFunding: plan.fork.stripFunding,
      newRepoName,
      newDescription: plan.fork.newDescription,
      newAuthor: plan.fork.newAuthor,
      newHomepage: plan.fork.newHomepage || `https://github.com/${newOwner}/${newRepoName}`,
      newLicense: plan.fork.newLicense,
      replacements: [
        { find: plan.repo.fullName, replace: `${newOwner}/${newRepoName}` },
        ...plan.fork.replacements
          .filter((r) => r.enabled && r.find.trim())
          .map((r) => ({ find: r.find, replace: r.replace })),
      ],
      hasReadmeOverride: plan.updatedReadme !== null,
      hasLicenseOverride: plan.updatedLicense !== null,
    },
    null,
    2,
  );

  return `#!/usr/bin/env node
/**
 * RepoGutter CLI — Standalone cleanup & customization script
 * Source: ${plan.repo.fullName}
 * Target: ${newOwner}/${newRepoName}
 *
 * Usage:
 *   node repogutter.mjs --dry-run
 *   node repogutter.mjs --apply
 *   node repogutter.mjs --apply --backup
 *   node repogutter.mjs --apply --target ./path/to/repo
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLAN = ${payload};

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const backup = args.includes('--backup');
const dryRun = !apply || args.includes('--dry-run');
const targetIdx = args.indexOf('--target');
const targetRoot = path.resolve(targetIdx !== -1 && args[targetIdx + 1] ? args[targetIdx + 1] : process.cwd());

if (!fs.existsSync(targetRoot) || !fs.statSync(targetRoot).isDirectory()) {
  console.error('Error: target directory does not exist:', targetRoot);
  process.exit(1);
}

function resolveSafe(relPath) {
  const normalized = relPath.replace(/\\\\/g, '/').replace(/^\\.?\\//, '');
  if (!normalized || normalized.includes('\\0') || normalized === '.git' || normalized.startsWith('.git/')) {
    return null;
  }
  const abs = path.resolve(targetRoot, normalized);
  if (!abs.startsWith(targetRoot + path.sep)) return null;
  return abs;
}

const backupDir = path.join(targetRoot, '.repogutter-backup');
let removedCount = 0;

console.log(\`RepoGutter (\${dryRun ? 'DRY RUN' : 'APPLY'}) — \${targetRoot}\`);
console.log(\`Target fork: \${PLAN.targetRepo}\`);
console.log('');

for (const relPath of PLAN.removePaths) {
  const abs = resolveSafe(relPath);
  if (!abs) {
    console.warn(\`SKIP unsafe path: \${relPath}\`);
    continue;
  }
  if (!fs.existsSync(abs)) {
    continue;
  }
  if (dryRun) {
    console.log(\`RM   \${relPath}\`);
  } else {
    if (backup) {
      const dest = path.join(backupDir, relPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(abs, dest, { recursive: true });
    }
    fs.rmSync(abs, { recursive: true, force: true });
    console.log(\`RM   \${relPath}\`);
  }
  removedCount += 1;
}

// Prune empty parent directories left behind
if (!dryRun) {
  const parents = new Set(PLAN.removePaths.map((p) => path.dirname(p)).filter((d) => d !== '.'));
  const sorted = Array.from(parents).sort((a, b) => b.length - a.length);
  for (const dir of sorted) {
    const abs = resolveSafe(dir);
    if (abs && fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
      if (fs.readdirSync(abs).length === 0) {
        fs.rmdirSync(abs);
      }
    }
  }
}

// Patch package.json when present
if (PLAN.patchPackageJson) {
  const pkgPath = resolveSafe('package.json');
  if (pkgPath && fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      pkg.name = PLAN.newRepoName.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
      if (PLAN.newDescription) pkg.description = PLAN.newDescription;
      if (PLAN.newAuthor) pkg.author = PLAN.newAuthor;
      if (PLAN.newLicense && PLAN.newLicense !== 'keep') pkg.license = PLAN.newLicense;
      pkg.repository = { type: 'git', url: \`git+https://github.com/\${PLAN.targetRepo}.git\` };
      pkg.bugs = { url: \`https://github.com/\${PLAN.targetRepo}/issues\` };
      pkg.homepage = PLAN.newHomepage;
      if (PLAN.stripFunding && 'funding' in pkg) delete pkg.funding;

      console.log('MOD  package.json');
      if (!dryRun) {
        if (backup) {
          fs.mkdirSync(backupDir, { recursive: true });
          fs.copyFileSync(pkgPath, path.join(backupDir, 'package.json'));
        }
        fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\\n', 'utf8');
      }
    } catch (err) {
      console.warn('SKIP package.json (invalid JSON):', err.message);
    }
  }
}

// Copy bundled updated README.md and LICENSE if placed next to this script
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
for (const docName of ['README.md', 'LICENSE']) {
  const overrideFlag = docName === 'README.md' ? PLAN.hasReadmeOverride : PLAN.hasLicenseOverride;
  if (!overrideFlag) continue;
  const srcDoc = path.join(scriptDir, docName);
  const dstDoc = resolveSafe(docName);
  if (fs.existsSync(srcDoc) && dstDoc && path.resolve(srcDoc) !== dstDoc) {
    console.log(\`MOD  \${docName}\`);
    if (!dryRun) {
      if (backup && fs.existsSync(dstDoc)) {
        fs.mkdirSync(backupDir, { recursive: true });
        fs.copyFileSync(dstDoc, path.join(backupDir, docName));
      }
      fs.copyFileSync(srcDoc, dstDoc);
    }
  }
}

console.log('');
console.log(dryRun
  ? \`Dry run complete: \${removedCount} file(s) would be removed. Re-run with --apply to make changes.\`
  : \`Done: removed \${removedCount} file(s). \${backup ? 'Backups saved in .repogutter-backup/.' : ''}\`
);
`;
}

export function generateShellScript(plan: ExportPlan): string {
  const safeRemoved = plan.removedPaths.filter((p) => !isUnsafePath(p));
  const newOwner = plan.fork.newOwner.trim() || plan.repo.owner;
  const newRepoName = plan.fork.newRepoName.trim() || plan.repo.name;

  const rmLines = safeRemoved.map((p) => `remove_path ${shellQuote(p)}`).join('\n');

  return `#!/usr/bin/env bash
set -euo pipefail

# RepoGutter POSIX cleanup script
# Source: ${plan.repo.fullName}
# Target: ${newOwner}/${newRepoName}
#
# Preview first: DRY_RUN=1 bash cleanup.sh
# Apply changes: DRY_RUN=0 bash cleanup.sh

DRY_RUN="\${DRY_RUN:-1}"
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

remove_path() {
  local target="$1"
  case "$target" in
    .git|.git/*|/*|*../*|..)
      echo "SKIP unsafe path: $target"
      return
      ;;
  esac
  if [ -e "$target" ]; then
    echo "RM   $target"
    if [ "$DRY_RUN" = "0" ]; then
      rm -rf -- "$target"
    fi
  fi
}

echo "RepoGutter cleanup (DRY_RUN=$DRY_RUN) for ${newOwner}/${newRepoName}"
${rmLines || 'echo "No files marked for removal."'}

if [ "$DRY_RUN" = "0" ]; then
  # Copy updated docs if bundled alongside cleanup.sh
  if [ -f "$SCRIPT_DIR/README.md" ] && [ "$SCRIPT_DIR/README.md" != "$(pwd)/README.md" ]; then
    echo "MOD  README.md"
    cp "$SCRIPT_DIR/README.md" "./README.md"
  fi
  if [ -f "$SCRIPT_DIR/LICENSE" ] && [ "$SCRIPT_DIR/LICENSE" != "$(pwd)/LICENSE" ]; then
    echo "MOD  LICENSE"
    cp "$SCRIPT_DIR/LICENSE" "./LICENSE"
  fi
  echo "Cleanup complete."
else
  echo "Dry run complete. Re-run with DRY_RUN=0 bash cleanup.sh to apply."
fi
`;
}

export function generateReportMarkdown(plan: ExportPlan): string {
  const newOwner = plan.fork.newOwner.trim() || plan.repo.owner;
  const newRepoName = plan.fork.newRepoName.trim() || plan.repo.name;
  const removedList = plan.removedPaths.length
    ? plan.removedPaths.map((p) => `- \`${p}\``).join('\n')
    : '- None';

  return [
    `# RepoGutter Cleanup Report`,
    '',
    `- **Upstream repository:** \`${plan.repo.fullName}\``,
    `- **Target fork:** \`${newOwner}/${newRepoName}\``,
    `- **License:** \`${plan.fork.newLicense}\``,
    `- **Removed files:** ${plan.removedPaths.length}`,
    `- **Kept files:** ${plan.keptPaths.length}`,
    '',
    `## Files Marked for Removal`,
    '',
    removedList,
    '',
    `## Applying Locally`,
    '',
    '```bash',
    'node repogutter.mjs --dry-run',
    'node repogutter.mjs --apply --backup',
    '```',
    '',
  ].join('\n');
}
