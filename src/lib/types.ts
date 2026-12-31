export type FileAction = 'keep' | 'remove' | 'modify';

export interface RepoFile {
  path: string;
  size: number;
  sha?: string;
  /** Optional text content (preloaded for sample/ZIP imports or fetched on demand from GitHub) */
  content?: string;
}

export interface RepoMetadata {
  owner: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  description: string;
  homepage: string;
  license: string;
  stars?: number;
  source: 'github' | 'zip' | 'sample';
  fetchedAt: string;
}

export interface CleanupPreset {
  id: string;
  label: string;
  description: string;
  recommended: boolean;
  patterns: string[];
}

export interface EvaluatedFile extends RepoFile {
  action: FileAction;
  reason: string;
  source: 'preset' | 'custom' | 'manual' | 'doc-rewrite' | 'default';
  presetId?: string;
}

export interface EvaluationSummary {
  totalFiles: number;
  keptCount: number;
  removedCount: number;
  modifiedCount: number;
  totalBytes: number;
  reclaimedBytes: number;
  keptBytes: number;
}

export interface ReplaceRule {
  id: string;
  find: string;
  replace: string;
  enabled: boolean;
}

export type LicenseOption = 'keep' | 'MIT' | 'Apache-2.0' | 'BSD-3-Clause' | 'ISC' | 'Unlicense';

export interface ForkConfig {
  newOwner: string;
  newRepoName: string;
  newDescription: string;
  newHomepage: string;
  newAuthor: string;
  newLicense: LicenseOption;
  year: string;
  stripFunding: boolean;
  stripUpstreamBadges: boolean;
  stripDeletedLinks: boolean;
  updateStructureTree: boolean;
  patchPackageJson: boolean;
  replacements: ReplaceRule[];
}

export interface SavedProfile {
  id: string;
  name: string;
  createdAt: string;
  activePresetIds: string[];
  customPatterns: string[];
  stripFunding: boolean;
  stripUpstreamBadges: boolean;
  stripDeletedLinks: boolean;
  updateStructureTree: boolean;
  patchPackageJson: boolean;
  newLicense: LicenseOption;
}

export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  content: string;
  oldLine?: number;
  newLine?: number;
}

export interface ExportPlan {
  repo: RepoMetadata;
  fork: ForkConfig;
  activePresetIds: string[];
  customPatterns: string[];
  removedPaths: string[];
  keptPaths: string[];
  updatedReadme: string | null;
  updatedPackageJson: string | null;
  updatedLicense: string | null;
  reportMarkdown: string;
}
