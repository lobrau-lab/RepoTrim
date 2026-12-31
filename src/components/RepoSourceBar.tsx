import { useRef, useState, type FormEvent } from 'react';
import { FolderArchive, Loader2, RotateCcw, Search } from 'lucide-react';
import type { RepoMetadata } from '../lib/types';

interface RepoSourceBarProps {
  repo: RepoMetadata;
  totalFiles: number;
  isLoading: boolean;
  error: string | null;
  recentRepos: string[];
  truncated?: boolean;
  onLoadGitHub: (input: string) => void;
  onImportZip: (file: File) => void;
  onLoadSample: () => void;
  onClearError: () => void;
}

export function RepoSourceBar({
  repo,
  totalFiles,
  isLoading,
  error,
  recentRepos,
  truncated,
  onLoadGitHub,
  onImportZip,
  onLoadSample,
  onClearError,
}: RepoSourceBarProps) {
  const [inputValue, setInputValue] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onLoadGitHub(inputValue);
  };

  const sourceLabel =
    repo.source === 'sample'
      ? 'Sample template'
      : repo.source === 'zip'
        ? 'Local ZIP archive'
        : 'GitHub public repo';

  return (
    <section
      aria-label="Repository source"
      className="border-b border-line bg-surface px-4 md:px-6 py-3"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Active repository summary — clean unboxed metadata */}
        <div className="min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
            <h1 className="font-display text-base font-semibold text-ink truncate">
              {repo.fullName}
            </h1>
            <div className="flex items-center gap-2 flex-wrap text-xs text-ink-muted">
              <span aria-hidden="true" className="hidden sm:inline text-ink-subtle">·</span>
              <span className="whitespace-nowrap">{sourceLabel}</span>
              <span aria-hidden="true" className="text-ink-subtle">·</span>
              <span className="font-mono whitespace-nowrap">{repo.defaultBranch}</span>
              <span aria-hidden="true" className="text-ink-subtle">·</span>
              <span className="font-mono tabular-nums whitespace-nowrap">{totalFiles} files</span>
              {truncated && (
                <>
                  <span aria-hidden="true" className="text-ink-subtle">·</span>
                  <span className="text-modify whitespace-nowrap">Tree capped at 2,500 files</span>
                </>
              )}
            </div>
          </div>
          {recentRepos.length > 0 && (
            <div className="mt-1 flex items-center gap-2 text-xs text-ink-subtle overflow-x-auto no-scrollbar">
              <span className="shrink-0">Recent:</span>
              {recentRepos.slice(0, 4).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setInputValue(name);
                    onLoadGitHub(name);
                  }}
                  className="font-mono text-xs text-ink-muted hover:text-accent underline-offset-2 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Repository loader controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <form onSubmit={handleSubmit} className="flex items-center gap-2 flex-1 sm:flex-initial">
            <label htmlFor="repo-url-input" className="sr-only">
              GitHub repository URL or owner/repo
            </label>
            <div className="relative flex-1 sm:w-72">
              <Search
                className="w-4 h-4 text-ink-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="repo-url-input"
                type="text"
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (error) onClearError();
                }}
                placeholder="owner/repo or github.com/..."
                className="w-full h-9 pl-8 pr-3 text-sm font-mono bg-canvas border border-line-strong rounded-md text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="h-9 px-3.5 text-sm font-medium bg-ink text-white hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              Load
            </button>
          </form>

          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportZip(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="h-9 px-3 text-sm font-medium text-ink bg-canvas border border-line-strong hover:bg-surface-elevated rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderArchive className="w-4 h-4 text-ink-muted" aria-hidden="true" />
            Import ZIP
          </button>

          {repo.source !== 'sample' && (
            <button
              type="button"
              onClick={onLoadSample}
              className="h-9 px-2.5 text-sm font-medium text-ink-muted hover:text-ink inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Sample
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-2.5 px-3 py-2 text-sm text-remove bg-remove-bg border border-red-200 rounded-md flex items-center justify-between gap-4"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onClearError}
            className="text-xs font-medium underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
}
