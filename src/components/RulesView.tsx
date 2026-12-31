import { useState, type FormEvent } from 'react';
import { BookmarkPlus, Plus, Trash2 } from 'lucide-react';
import type { ForkConfig, LicenseOption, SavedProfile } from '../lib/types';

interface RulesViewProps {
  fork: ForkConfig;
  sourceRepoFullName: string;
  savedProfiles: SavedProfile[];
  onChangeFork: (next: Partial<ForkConfig>) => void;
  onAddReplacement: (find: string, replace: string) => void;
  onToggleReplacement: (id: string) => void;
  onRemoveReplacement: (id: string) => void;
  onSaveProfile: (name: string) => void;
  onApplyProfile: (profile: SavedProfile) => void;
  onDeleteProfile: (id: string) => void;
}

const LICENSE_OPTIONS: Array<{ value: LicenseOption; label: string }> = [
  { value: 'MIT', label: 'MIT License' },
  { value: 'Apache-2.0', label: 'Apache License 2.0' },
  { value: 'BSD-3-Clause', label: 'BSD 3-Clause License' },
  { value: 'ISC', label: 'ISC License' },
  { value: 'Unlicense', label: 'The Unlicense' },
  { value: 'keep', label: 'Keep original license' },
];

export function RulesView({
  fork,
  sourceRepoFullName,
  savedProfiles,
  onChangeFork,
  onAddReplacement,
  onToggleReplacement,
  onRemoveReplacement,
  onSaveProfile,
  onApplyProfile,
  onDeleteProfile,
}: RulesViewProps) {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const handleAddReplacement = (e: FormEvent) => {
    e.preventDefault();
    if (!findText.trim()) {
      setReplaceError('Enter the original text to search for.');
      return;
    }
    onAddReplacement(findText.trim(), replaceText);
    setFindText('');
    setReplaceText('');
    setReplaceError(null);
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = profileName.trim();
    if (!trimmed) {
      setProfileNotice('Enter a profile name first.');
      return;
    }
    onSaveProfile(trimmed);
    setProfileName('');
    setProfileNotice(`Saved "${trimmed}" locally.`);
  };

  return (
    <div className="flex-1 overflow-auto slim-scroll bg-surface">
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left column: Fork identity & automation toggles */}
        <div className="lg:col-span-7 space-y-8">
          <section className="bg-canvas border border-line rounded-lg p-6">
            <h2 className="text-lg font-semibold text-ink">Fork Identity</h2>
            <p className="text-sm text-ink-muted mt-1">
              Customize references from <span className="font-mono text-ink">{sourceRepoFullName}</span> for your new repository.
            </p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="fork-owner" className="block text-xs font-medium text-ink-muted mb-1">
                  New owner / org
                </label>
                <input
                  id="fork-owner"
                  type="text"
                  value={fork.newOwner}
                  onChange={(e) => onChangeFork({ newOwner: e.target.value })}
                  placeholder="your-username"
                  className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="fork-repo-name" className="block text-xs font-medium text-ink-muted mb-1">
                  New repository name
                </label>
                <input
                  id="fork-repo-name"
                  type="text"
                  value={fork.newRepoName}
                  onChange={(e) => onChangeFork({ newRepoName: e.target.value })}
                  placeholder="my-project"
                  className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="fork-description" className="block text-xs font-medium text-ink-muted mb-1">
                  Description
                </label>
                <textarea
                  id="fork-description"
                  rows={2}
                  value={fork.newDescription}
                  onChange={(e) => onChangeFork({ newDescription: e.target.value })}
                  placeholder="Short summary of what your customized repository does."
                  className="w-full px-3 py-2 text-sm bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none resize-y"
                />
              </div>

              <div>
                <label htmlFor="fork-author" className="block text-xs font-medium text-ink-muted mb-1">
                  Author / copyright holder
                </label>
                <input
                  id="fork-author"
                  type="text"
                  value={fork.newAuthor}
                  onChange={(e) => onChangeFork({ newAuthor: e.target.value })}
                  placeholder="Your Name"
                  className="w-full h-9 px-3 text-sm bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="fork-homepage" className="block text-xs font-medium text-ink-muted mb-1">
                  Homepage URL
                </label>
                <input
                  id="fork-homepage"
                  type="url"
                  value={fork.newHomepage}
                  onChange={(e) => onChangeFork({ newHomepage: e.target.value })}
                  placeholder="https://example.com"
                  className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="fork-license" className="block text-xs font-medium text-ink-muted mb-1">
                  License
                </label>
                <select
                  id="fork-license"
                  value={fork.newLicense}
                  onChange={(e) => onChangeFork({ newLicense: e.target.value as LicenseOption })}
                  className="w-full h-9 px-2.5 text-sm bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                >
                  {LICENSE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fork-year" className="block text-xs font-medium text-ink-muted mb-1">
                  Copyright year
                </label>
                <input
                  id="fork-year"
                  type="text"
                  value={fork.year}
                  onChange={(e) => onChangeFork({ year: e.target.value })}
                  placeholder="2026"
                  className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* String replacements */}
          <section className="bg-canvas border border-line rounded-lg p-6">
            <h2 className="text-lg font-semibold text-ink">Text Replacements</h2>
            <p className="text-sm text-ink-muted mt-1">
              Additional strings replaced automatically when rewriting documentation and exported configs.
            </p>

            <form onSubmit={handleAddReplacement} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-5">
                <label htmlFor="replace-find" className="sr-only">
                  Text to find
                </label>
                <input
                  id="replace-find"
                  type="text"
                  value={findText}
                  onChange={(e) => {
                    setFindText(e.target.value);
                    if (replaceError) setReplaceError(null);
                  }}
                  placeholder="Find (e.g. upstream-org)"
                  className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="replace-with" className="sr-only">
                  Replacement text
                </label>
                <input
                  id="replace-with"
                  type="text"
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  placeholder="Replace with"
                  className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full h-9 px-3 text-sm font-medium text-white bg-ink hover:bg-slate-800 rounded-md inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add
                </button>
              </div>
            </form>
            {replaceError && <p className="mt-1.5 text-xs text-remove">{replaceError}</p>}

            {fork.replacements.length > 0 ? (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {fork.replacements.map((rule) => (
                  <li key={rule.id} className="py-2.5 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={() => onToggleReplacement(rule.id)}
                        className="h-4 w-4 accent-accent rounded border-line-strong shrink-0"
                      />
                      <span className="font-mono text-xs text-ink truncate">{rule.find}</span>
                      <span className="text-xs text-ink-subtle shrink-0">→</span>
                      <span className="font-mono text-xs text-ink-muted truncate">
                        {rule.replace || '(remove)'}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => onRemoveReplacement(rule.id)}
                      aria-label={`Remove replacement ${rule.find}`}
                      className="text-ink-subtle hover:text-remove p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-xs text-ink-subtle">
                Repository full name (<span className="font-mono">{sourceRepoFullName}</span>) is always replaced automatically.
              </p>
            )}
          </section>
        </div>

        {/* Right column: Automation options & saved local profiles */}
        <div className="lg:col-span-5 space-y-8">
          <section className="bg-canvas border border-line rounded-lg p-6">
            <h2 className="text-lg font-semibold text-ink">Rewrite Options</h2>
            <p className="text-sm text-ink-muted mt-1">
              Control what gets cleaned inside documentation and package manifests.
            </p>

            <div className="mt-4 divide-y divide-line">
              {[
                {
                  key: 'patchPackageJson' as const,
                  title: 'Patch package.json',
                  desc: 'Update name, description, author, license, repository, bugs, and homepage.',
                },
                {
                  key: 'stripFunding' as const,
                  title: 'Strip funding field',
                  desc: 'Remove upstream sponsorship links from package.json.',
                },
                {
                  key: 'stripUpstreamBadges' as const,
                  title: 'Remove upstream badges',
                  desc: 'Strip CI, coverage, shields.io, and sponsor badges from README.md.',
                },
                {
                  key: 'stripDeletedLinks' as const,
                  title: 'Remove links to deleted files',
                  desc: 'Delete README lines linking to files marked for removal.',
                },
                {
                  key: 'updateStructureTree' as const,
                  title: 'Regenerate file tree',
                  desc: 'Update the Project Structure block using only kept files.',
                },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="py-3 flex items-start gap-3 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={fork[opt.key]}
                    onChange={(e) => onChangeFork({ [opt.key]: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-accent rounded border-line-strong shrink-0"
                  />
                  <div>
                    <p className="text-sm font-medium text-ink">{opt.title}</p>
                    <p className="text-xs text-ink-subtle mt-0.5">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </section>

          <section className="bg-canvas border border-line rounded-lg p-6">
            <h2 className="text-lg font-semibold text-ink">Saved Profiles</h2>
            <p className="text-sm text-ink-muted mt-1">
              Store your current presets and cleanup options in this browser for reuse.
            </p>

            <form onSubmit={handleSaveProfile} className="mt-4 flex items-center gap-2">
              <label htmlFor="profile-name-input" className="sr-only">
                Profile name
              </label>
              <input
                id="profile-name-input"
                type="text"
                value={profileName}
                onChange={(e) => {
                  setProfileName(e.target.value);
                  if (profileNotice) setProfileNotice(null);
                }}
                placeholder="Minimal Node Starter"
                className="flex-1 min-w-0 h-9 px-3 text-sm bg-canvas border border-line-strong rounded-md text-ink focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 px-3 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                Save
              </button>
            </form>
            {profileNotice && <p className="mt-2 text-xs text-ink-muted">{profileNotice}</p>}

            {savedProfiles.length > 0 ? (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {savedProfiles.map((profile) => (
                  <li key={profile.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{profile.name}</p>
                      <p className="text-xs text-ink-subtle font-mono tabular-nums">
                        {profile.activePresetIds.length} presets · {profile.customPatterns.length} patterns
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onApplyProfile(profile)}
                        className="px-2.5 py-1 text-xs font-medium text-accent hover:bg-blue-50 rounded-md cursor-pointer"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(profile.id)}
                        aria-label={`Delete profile ${profile.name}`}
                        className="p-1.5 text-ink-subtle hover:text-remove rounded-sm cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-xs text-ink-subtle">
                No saved profiles yet.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
