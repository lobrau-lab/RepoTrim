import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDirectoryTree,
  computeLineDiff,
  deterministicRewriteReadme,
  evaluateFiles,
  generateNodeCli,
  generateShellScript,
  isUnsafePath,
  matchesPattern,
  parseGitHubInput,
  patchPackageJson,
  shellQuote,
} from './gutterEngine';
import { SAMPLE_REPO_FILES, SAMPLE_REPO_META } from './sampleRepo';
import type { ExportPlan, ForkConfig } from './types';

test('parseGitHubInput handles shorthand, HTTPS, and SSH URLs and rejects invalid hosts', () => {
  assert.deepEqual(parseGitHubInput('acme/starter'), {
    owner: 'acme',
    repo: 'starter',
    fullName: 'acme/starter',
  });
  assert.deepEqual(parseGitHubInput('https://github.com/acme/starter.git'), {
    owner: 'acme',
    repo: 'starter',
    fullName: 'acme/starter',
  });
  assert.deepEqual(parseGitHubInput('git@github.com:acme/starter.git'), {
    owner: 'acme',
    repo: 'starter',
    fullName: 'acme/starter',
  });
  assert.equal(parseGitHubInput('https://evil.example.com/acme/starter'), null);
  assert.equal(parseGitHubInput('../etc/passwd'), null);
  assert.equal(parseGitHubInput('only-one-segment'), null);
});

test('isUnsafePath blocks .git internals, traversal, and empty paths', () => {
  assert.equal(isUnsafePath('.git/config'), true);
  assert.equal(isUnsafePath('.git'), true);
  assert.equal(isUnsafePath('../secret'), true);
  assert.equal(isUnsafePath('a/../../b'), true);
  assert.equal(isUnsafePath('src/App.tsx'), false);
  assert.equal(isUnsafePath('.github/workflows/ci.yml'), false);
});

test('matchesPattern accurately matches nested globs, root names, and extensions', () => {
  assert.equal(matchesPattern('.github/workflows/ci.yml', '.github/workflows/**'), true);
  assert.equal(matchesPattern('src/utils/greet.test.ts', '*.test.*'), true);
  assert.equal(matchesPattern('docs/ARCHITECTURE.md', 'docs/**'), true);
  assert.equal(matchesPattern('src/App.tsx', 'docs/**'), false);
  assert.equal(matchesPattern('.git/HEAD', '**'), false);
});

test('evaluateFiles applies presets, custom globs, and manual overrides consistently', () => {
  const result = evaluateFiles(
    SAMPLE_REPO_FILES,
    ['github-funding', 'github-ci'],
    ['docs/**'],
    {
      '.github/FUNDING.yml': 'keep',
      'src/utils/greet.ts': 'remove',
    },
    new Set(['README.md']),
  );

  const byPath = new Map(result.files.map((f) => [f.path, f]));
  assert.equal(byPath.get('.github/FUNDING.yml')?.action, 'keep');
  assert.equal(byPath.get('.github/FUNDING.yml')?.source, 'manual');
  assert.equal(byPath.get('.github/workflows/ci.yml')?.action, 'remove');
  assert.equal(byPath.get('docs/ARCHITECTURE.md')?.action, 'remove');
  assert.equal(byPath.get('src/utils/greet.ts')?.action, 'remove');
  assert.equal(byPath.get('README.md')?.action, 'modify');

  assert.equal(
    result.summary.keptCount + result.summary.removedCount + result.summary.modifiedCount,
    SAMPLE_REPO_FILES.length,
  );
  assert.ok(result.summary.reclaimedBytes > 0);
});

test('buildDirectoryTree generates nested output from kept paths only', () => {
  const tree = buildDirectoryTree(['src/App.tsx', 'src/main.tsx', 'package.json'], 'my-app');
  assert.ok(tree.includes('my-app/'));
  assert.ok(tree.includes('src/'));
  assert.ok(tree.includes('App.tsx'));
  assert.ok(tree.includes('package.json'));
});

test('deterministicRewriteReadme strips badges, dead links, and updates identity and tree', () => {
  const readme = SAMPLE_REPO_FILES.find((f) => f.path === 'README.md')?.content ?? '';
  const fork: ForkConfig = {
    newOwner: 'jordan',
    newRepoName: 'atlas-web',
    newDescription: 'Custom web starter built by Jordan.',
    newHomepage: 'https://atlas.example',
    newAuthor: 'Jordan Lee',
    newLicense: 'Apache-2.0',
    year: '2026',
    stripFunding: true,
    stripUpstreamBadges: true,
    stripDeletedLinks: true,
    updateStructureTree: true,
    patchPackageJson: true,
    replacements: [{ id: '1', find: 'example-org', replace: 'jordan', enabled: true }],
  };

  const rewritten = deterministicRewriteReadme(
    readme,
    SAMPLE_REPO_META,
    fork,
    ['src/App.tsx', 'package.json', 'README.md'],
    ['.github/FUNDING.yml', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'CHANGELOG.md', 'SECURITY.md'],
  );

  assert.ok(rewritten.startsWith('# atlas-web\n'));
  assert.ok(rewritten.includes('Custom web starter built by Jordan.'));
  assert.ok(rewritten.includes('https://github.com/jordan/atlas-web.git'));
  assert.ok(!rewritten.includes('img.shields.io'));
  assert.ok(!rewritten.includes('CONTRIBUTING.md'));
  assert.ok(!rewritten.includes('opencollective.com'));
  assert.ok(!rewritten.includes('## Sponsors'));
  assert.ok(rewritten.includes('Apache-2.0 © 2026 Jordan Lee'));
});

test('patchPackageJson updates metadata and strips funding when enabled', () => {
  const pkgRaw = SAMPLE_REPO_FILES.find((f) => f.path === 'package.json')?.content ?? '{}';
  const fork: ForkConfig = {
    newOwner: 'jordan',
    newRepoName: 'atlas-web',
    newDescription: 'My custom fork',
    newHomepage: 'https://atlas.example',
    newAuthor: 'Jordan Lee',
    newLicense: 'BSD-3-Clause',
    year: '2026',
    stripFunding: true,
    stripUpstreamBadges: true,
    stripDeletedLinks: true,
    updateStructureTree: true,
    patchPackageJson: true,
    replacements: [],
  };

  const patchedRaw = patchPackageJson(pkgRaw, SAMPLE_REPO_META, fork);
  assert.ok(patchedRaw);
  const patched = JSON.parse(patchedRaw);
  assert.equal(patched.name, 'atlas-web');
  assert.equal(patched.author, 'Jordan Lee');
  assert.equal(patched.license, 'BSD-3-Clause');
  assert.equal(patched.repository.url, 'git+https://github.com/jordan/atlas-web.git');
  assert.equal('funding' in patched, false);
});

test('computeLineDiff counts additions and removals accurately', () => {
  const diff = computeLineDiff('a\nb\nc', 'a\nB\nc\nd');
  assert.equal(diff.removed, 1);
  assert.equal(diff.added, 2);
});

test('shellQuote and generated CLI scripts protect .git and escape quotes safely', () => {
  assert.equal(shellQuote("dir'name/file"), "'dir'\\''name/file'");

  const plan: ExportPlan = {
    repo: SAMPLE_REPO_META,
    fork: {
      newOwner: 'jordan',
      newRepoName: 'atlas-web',
      newDescription: 'Clean fork',
      newHomepage: '',
      newAuthor: 'Jordan Lee',
      newLicense: 'MIT',
      year: '2026',
      stripFunding: true,
      stripUpstreamBadges: true,
      stripDeletedLinks: true,
      updateStructureTree: true,
      patchPackageJson: true,
      replacements: [],
    },
    activePresetIds: ['github-funding'],
    customPatterns: [],
    removedPaths: ['.github/FUNDING.yml', '.git/config', "weird'file.txt"],
    keptPaths: ['src/App.tsx'],
    updatedReadme: '# atlas-web\n',
    updatedPackageJson: null,
    updatedLicense: 'SPDX-License-Identifier: MIT\n',
    reportMarkdown: '# Report\n',
  };

  const sh = generateShellScript(plan);
  assert.ok(!sh.includes('.git/config'));
  assert.ok(sh.includes("'weird'\\''file.txt'"));
  assert.ok(sh.includes('DRY_RUN='));

  const nodeCli = generateNodeCli(plan);
  assert.ok(!nodeCli.includes('".git/config"'));
  assert.ok(nodeCli.includes('--dry-run'));
  assert.ok(nodeCli.includes('--backup'));
});
