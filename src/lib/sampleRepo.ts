import type { RepoFile, RepoMetadata } from './types';

export const SAMPLE_REPO_META: RepoMetadata = {
  owner: 'example-org',
  name: 'web-starter-template',
  fullName: 'example-org/web-starter-template',
  defaultBranch: 'main',
  description: 'A starter web application template with build tooling, docs, CI workflows, and sample tests.',
  homepage: 'https://example-org.github.io/web-starter-template',
  license: 'MIT',
  stars: 1420,
  source: 'sample',
  fetchedAt: '2026-12-30T12:00:00.000Z',
};

const SAMPLE_README = `# web-starter-template

[![CI](https://github.com/example-org/web-starter-template/actions/workflows/ci.yml/badge.svg)](https://github.com/example-org/web-starter-template/actions)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Sponsors](https://img.shields.io/badge/sponsors-OpenCollective-blue.svg)](https://opencollective.com/example-org)

A starter web application template with build tooling, docs, CI workflows, and sample tests maintained by example-org.

## Quick Start

\`\`\`bash
git clone https://github.com/example-org/web-starter-template.git
cd web-starter-template
npm install
npm run dev
\`\`\`

## Features

- Fast TypeScript and React development setup
- Pre-configured linter and formatting rules
- Clean component structure under \`src/\`

## Project Structure

\`\`\`text
web-starter-template/
├── .github/
│   ├── FUNDING.yml
│   ├── dependabot.yml
│   └── workflows/
│       └── ci.yml
├── docs/
│   └── ARCHITECTURE.md
├── examples/
│   └── basic-usage.ts
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── tests/
│   └── app.test.ts
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── Dockerfile
└── package.json
\`\`\`

## Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before submitting a pull request.

See [CHANGELOG.md](CHANGELOG.md) for release notes and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## Sponsors

Support ongoing maintenance of example-org/web-starter-template via GitHub Sponsors or [OpenCollective](https://opencollective.com/example-org).

## License

MIT © 2024 example-org
`;

const SAMPLE_PACKAGE_JSON = JSON.stringify(
  {
    name: 'web-starter-template',
    version: '2.4.1',
    description: 'A starter web application template with build tooling, docs, CI workflows, and sample tests.',
    author: 'example-org maintainers',
    license: 'MIT',
    repository: {
      type: 'git',
      url: 'git+https://github.com/example-org/web-starter-template.git',
    },
    bugs: {
      url: 'https://github.com/example-org/web-starter-template/issues',
    },
    homepage: 'https://example-org.github.io/web-starter-template',
    funding: {
      type: 'opencollective',
      url: 'https://opencollective.com/example-org',
    },
    scripts: {
      dev: 'vite',
      build: 'vite build',
      test: 'vitest run',
    },
    dependencies: {
      react: '^19.0.0',
      'react-dom': '^19.0.0',
    },
  },
  null,
  2,
);

export const SAMPLE_REPO_FILES: RepoFile[] = [
  {
    path: '.github/FUNDING.yml',
    size: 182,
    content: 'github: [example-org]\nopen_collective: example-org\n',
  },
  {
    path: '.github/CODEOWNERS',
    size: 94,
    content: '* @example-org/core-maintainers\n',
  },
  {
    path: '.github/dependabot.yml',
    size: 310,
    content: 'version: 2\nupdates:\n  - package-ecosystem: "npm"\n    directory: "/"\n    schedule:\n      interval: "weekly"\n',
  },
  {
    path: '.github/ISSUE_TEMPLATE/bug_report.yml',
    size: 920,
    content: 'name: Bug Report\ndescription: File a bug report for example-org/web-starter-template\n',
  },
  {
    path: '.github/ISSUE_TEMPLATE/feature_request.yml',
    size: 740,
    content: 'name: Feature Request\ndescription: Suggest an improvement\n',
  },
  {
    path: '.github/PULL_REQUEST_TEMPLATE.md',
    size: 460,
    content: '## Summary\n\nPlease verify all upstream checks pass before opening a PR.\n',
  },
  {
    path: '.github/workflows/ci.yml',
    size: 1180,
    content: 'name: CI\non: [push, pull_request]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci && npm test\n',
  },
  {
    path: '.github/workflows/release.yml',
    size: 1520,
    content: 'name: Release\non:\n  push:\n    branches: [main]\njobs:\n  publish:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npx semantic-release\n',
  },
  {
    path: '.devcontainer/devcontainer.json',
    size: 420,
    content: '{\n  "name": "web-starter-template",\n  "image": "mcr.microsoft.com/devcontainers/javascript-node:22"\n}\n',
  },
  {
    path: '.husky/pre-commit',
    size: 68,
    content: '#!/usr/bin/env sh\nnpx lint-staged\n',
  },
  {
    path: '.vscode/settings.json',
    size: 215,
    content: '{\n  "editor.formatOnSave": true,\n  "editor.tabSize": 2\n}\n',
  },
  {
    path: '.editorconfig',
    size: 196,
    content: 'root = true\n[*]\nindent_style = space\nindent_size = 2\n',
  },
  {
    path: '.gitignore',
    size: 148,
    content: 'node_modules/\ndist/\n.env\n.DS_Store\n',
  },
  {
    path: '.dockerignore',
    size: 84,
    content: 'node_modules\ndist\n.git\n',
  },
  {
    path: 'Dockerfile',
    size: 492,
    content: 'FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n',
  },
  {
    path: 'docker-compose.yml',
    size: 368,
    content: 'services:\n  web:\n    build: .\n    ports:\n      - "3000:3000"\n',
  },
  {
    path: 'CHANGELOG.md',
    size: 2840,
    content: '# Changelog\n\n## 2.4.1 (2025-11-12)\n- Fixed hydration mismatch\n\n## 2.4.0 (2025-09-03)\n- Added plugin hooks\n',
  },
  {
    path: 'CODE_OF_CONDUCT.md',
    size: 1620,
    content: '# Code of Conduct\n\nAll contributors are expected to follow respectful collaboration standards.\n',
  },
  {
    path: 'CONTRIBUTING.md',
    size: 1490,
    content: '# Contributing to web-starter-template\n\nOpen a pull request against `main` on example-org/web-starter-template.\n',
  },
  {
    path: 'SECURITY.md',
    size: 620,
    content: '# Security Policy\n\nReport vulnerabilities privately to security@example-org.invalid.\n',
  },
  {
    path: 'LICENSE',
    size: 1080,
    content: 'SPDX-License-Identifier: MIT\nCopyright (c) 2024 example-org\n',
  },
  {
    path: 'README.md',
    size: SAMPLE_README.length,
    content: SAMPLE_README,
  },
  {
    path: 'package.json',
    size: SAMPLE_PACKAGE_JSON.length,
    content: SAMPLE_PACKAGE_JSON,
  },
  {
    path: 'tsconfig.json',
    size: 412,
    content: '{\n  "compilerOptions": {\n    "target": "ES2022",\n    "module": "ESNext",\n    "jsx": "react-jsx"\n  }\n}\n',
  },
  {
    path: 'vite.config.ts',
    size: 210,
    content: "import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ plugins: [react()] });\n",
  },
  {
    path: 'index.html',
    size: 325,
    content: '<!doctype html>\n<html lang="en">\n  <head><title>App</title></head>\n  <body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>\n</html>\n',
  },
  {
    path: 'docs/ARCHITECTURE.md',
    size: 3420,
    content: '# Architecture\n\nInternal architecture notes for example-org/web-starter-template.\n',
  },
  {
    path: 'docs/ROADMAP_NOTES.md',
    size: 1940,
    content: '# Roadmap Notes\n\nDraft plans for upstream v3 milestones.\n',
  },
  {
    path: 'examples/basic-usage.ts',
    size: 860,
    content: "import { greet } from '../src/utils/greet';\nconsole.log(greet('world'));\n",
  },
  {
    path: 'src/App.tsx',
    size: 1480,
    content: "export function App() {\n  return <main><h1>Starter App</h1><p>Ready to customize.</p></main>;\n}\n",
  },
  {
    path: 'src/main.tsx',
    size: 245,
    content: "import { createRoot } from 'react-dom/client';\nimport { App } from './App';\ncreateRoot(document.getElementById('root')!).render(<App />);\n",
  },
  {
    path: 'src/styles.css',
    size: 512,
    content: 'body { margin: 0; font-family: system-ui, sans-serif; }\n',
  },
  {
    path: 'src/utils/greet.ts',
    size: 128,
    content: "export function greet(name: string): string {\n  return `Hello, ${name}`;\n}\n",
  },
  {
    path: 'tests/app.test.ts',
    size: 486,
    content: "import { greet } from '../src/utils/greet';\nconsole.assert(greet('test') === 'Hello, test');\n",
  },
  {
    path: 'src/utils/greet.test.ts',
    size: 312,
    content: "import { greet } from './greet';\nconsole.assert(greet('dev') === 'Hello, dev');\n",
  },
];
