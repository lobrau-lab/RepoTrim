import { useMemo, useState, type FormEvent } from 'react';
import { Eye, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { BUILT_IN_PRESETS, countPresetMatches, formatBytes } from '../lib/gutterEngine';
import type { EvaluatedFile, EvaluationSummary, FileAction, RepoFile } from '../lib/types';

interface FilesViewProps {
  rawFiles: RepoFile[];
  evaluatedFiles: EvaluatedFile[];
  summary: EvaluationSummary;
  activePresetIds: string[];
  customPatterns: string[];
  manualOverrides: Record<string, 'keep' | 'remove'>;
  onTogglePreset: (presetId: string) => void;
  onApplyRecommended: () => void;
  onKeepAll: () => void;
  onResetOverrides: () => void;
  onAddCustomPattern: (pattern: string) => void;
  onRemoveCustomPattern: (pattern: string) => void;
  onToggleFileOverride: (filePath: string, currentAction: FileAction) => void;
  onLoadFileContent: (filePath: string) => Promise<string | null>;
}

type StatusFilter = 'all' | 'remove' | 'keep' | 'modify';

export function FilesView({
  rawFiles,
  evaluatedFiles,
  summary,
  activePresetIds,
  customPatterns,
  manualOverrides,
  onTogglePreset,
  onApplyRecommended,
  onKeepAll,
  onResetOverrides,
  onAddCustomPattern,
  onRemoveCustomPattern,
  onToggleFileOverride,
  onLoadFileContent,
}: FilesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [newPattern, setNewPattern] = useState('');
  const [patternError, setPatternError] = useState<string | null>(null);
  const [inspectPath, setInspectPath] = useState<string | null>(null);
  const [inspectContent, setInspectContent] = useState<string | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const presetMatchCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const preset of BUILT_IN_PRESETS) {
      map.set(preset.id, countPresetMatches(rawFiles, preset));
    }
    return map;
  }, [rawFiles]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedFiles.filter((file) => {
      if (statusFilter !== 'all' && file.action !== statusFilter) return false;
      if (q && !file.path.toLowerCase().includes(q) && !file.reason.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [evaluatedFiles, searchQuery, statusFilter]);

  const overrideCount = Object.keys(manualOverrides).length;

  const handlePatternSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newPattern.trim();
    if (!trimmed) {
      setPatternError('Enter a glob pattern such as docs/** or *.spec.ts.');
      return;
    }
    if (customPatterns.includes(trimmed)) {
      setPatternError('That pattern is already active.');
      return;
    }
    onAddCustomPattern(trimmed);
    setNewPattern('');
    setPatternError(null);
  };

  const handleInspect = async (file: EvaluatedFile) => {
    if (inspectPath === file.path) {
      setInspectPath(null);
      setInspectContent(null);
      return;
    }
    setInspectPath(file.path);
    setInspectLoading(true);
    setInspectContent(null);
    const content = await onLoadFileContent(file.path);
    setInspectContent(content);
    setInspectLoading(false);
  };

  const inspectedFile = inspectPath ? evaluatedFiles.find((f) => f.path === inspectPath) ?? null : null;

  return (
    <div className="flex flex-col lg:flex-row flex-1 min-h-0">
      {/* Left sidebar: Summary, Presets, Custom Patterns */}
      <aside
        aria-label="Cleanup rules sidebar"
        className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-line bg-canvas flex flex-col overflow-y-auto slim-scroll"
      >
        {/* Summary metrics — crisp tabular hairline grid */}
        <div className="p-4 border-b border-line">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <p className="text-xs text-ink-subtle">Files to remove</p>
              <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-remove">
                {summary.removedCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-subtle">Files kept</p>
              <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">
                {summary.keptCount + summary.modifiedCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-subtle">Space reclaimed</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-ink">
                {formatBytes(summary.reclaimedBytes)}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-subtle">Docs rewritten</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-modify">
                {summary.modifiedCount}
              </p>
            </div>
          </div>
          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={onApplyRecommended}
              className="flex-1 h-8 px-2.5 text-xs font-medium text-ink bg-surface border border-line-strong hover:bg-surface-elevated rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Recommended
            </button>
            <button
              type="button"
              onClick={onKeepAll}
              className="flex-1 h-8 px-2.5 text-xs font-medium text-ink-muted hover:text-ink border border-line hover:bg-surface rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Keep all
            </button>
          </div>
        </div>

        {/* Built-in cleanup presets */}
        <div className="p-4 border-b border-line">
          <div className="flex items-baseline justify-between mb-2.5">
            <h2 className="text-sm font-semibold text-ink">Cleanup Presets</h2>
            <span className="text-xs font-mono tabular-nums text-ink-subtle">
              {activePresetIds.length} active
            </span>
          </div>
          <div className="space-y-1">
            {BUILT_IN_PRESETS.map((preset) => {
              const checked = activePresetIds.includes(preset.id);
              const matchCount = presetMatchCounts.get(preset.id) ?? 0;
              return (
                <label
                  key={preset.id}
                  className="flex items-start gap-2.5 px-2 py-1.5 -mx-2 rounded-md hover:bg-surface cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onTogglePreset(preset.id)}
                    className="mt-0.5 h-4 w-4 accent-accent rounded border-line-strong shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`text-sm font-medium truncate ${checked ? 'text-ink' : 'text-ink-muted'}`}>
                        {preset.label}
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          matchCount > 0 && checked ? 'text-remove' : 'text-ink-subtle'
                        }`}
                      >
                        {matchCount}
                      </span>
                    </div>
                    <p className="text-xs text-ink-subtle leading-snug mt-0.5">
                      {preset.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Custom glob patterns */}
        <div className="p-4">
          <h2 className="text-sm font-semibold text-ink mb-2">Custom Patterns</h2>
          <form onSubmit={handlePatternSubmit} className="flex items-center gap-1.5">
            <label htmlFor="custom-pattern-input" className="sr-only">
              Add custom glob pattern
            </label>
            <input
              id="custom-pattern-input"
              type="text"
              value={newPattern}
              onChange={(e) => {
                setNewPattern(e.target.value);
                if (patternError) setPatternError(null);
              }}
              placeholder="docs/** or *.spec.ts"
              className="flex-1 min-w-0 h-8 px-2.5 text-xs font-mono bg-canvas border border-line-strong rounded-md text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Add pattern"
              className="h-8 px-2.5 text-xs font-medium text-white bg-ink hover:bg-slate-800 rounded-md inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add
            </button>
          </form>
          {patternError && <p className="mt-1.5 text-xs text-remove">{patternError}</p>}

          {customPatterns.length > 0 ? (
            <ul className="mt-2.5 divide-y divide-line">
              {customPatterns.map((pattern) => (
                <li key={pattern} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-ink truncate">{pattern}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomPattern(pattern)}
                    aria-label={`Remove pattern ${pattern}`}
                    className="text-ink-subtle hover:text-remove p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-ink-subtle">
              No custom patterns added yet.
            </p>
          )}
        </div>
      </aside>

      {/* Main file table pane */}
      <div className="flex-1 min-w-0 flex flex-col bg-canvas">
        {/* Toolbar */}
        <div className="px-4 md:px-6 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search
              className="w-4 h-4 text-ink-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="file-filter-input" className="sr-only">
              Filter repository files
            </label>
            <input
              id="file-filter-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter files by path or rule..."
              className="w-full h-9 pl-8 pr-3 text-sm bg-surface border border-line rounded-md text-ink placeholder:text-ink-subtle focus:bg-canvas focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {overrideCount > 0 && (
              <button
                type="button"
                onClick={onResetOverrides}
                className="text-xs font-medium text-ink-muted hover:text-ink inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset {overrideCount} manual override{overrideCount === 1 ? '' : 's'}
              </button>
            )}

            <div
              role="group"
              aria-label="Filter files by status"
              className="inline-flex items-center p-0.5 bg-surface-elevated rounded-md border border-line"
            >
              {(
                [
                  { id: 'all', label: 'All', count: summary.totalFiles },
                  { id: 'remove', label: 'Removed', count: summary.removedCount },
                  { id: 'keep', label: 'Kept', count: summary.keptCount },
                  { id: 'modify', label: 'Rewrite', count: summary.modifiedCount },
                ] as Array<{ id: StatusFilter; label: string; count: number }>
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-canvas text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {tab.label} <span className="font-mono tabular-nums text-ink-subtle">{tab.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Content split: Table + optional File Inspector */}
        <div className="flex-1 min-h-0 flex flex-col xl:flex-row">
          <div className="flex-1 min-w-0 overflow-auto slim-scroll">
            {filteredFiles.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-medium text-ink">No files match the current filters.</p>
                <p className="text-xs text-ink-subtle mt-1">
                  Try clearing the search query or switching to the All filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="mt-4 px-3.5 py-1.5 text-xs font-medium text-ink bg-surface border border-line-strong hover:bg-surface-elevated rounded-md cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 bg-surface border-b border-line z-10">
                  <tr>
                    <th scope="col" className="w-10 pl-4 md:pl-6 pr-2 py-2.5 text-xs font-medium text-ink-subtle">
                      <span className="sr-only">Mark for removal</span>
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-xs font-medium text-ink-subtle">
                      Path
                    </th>
                    <th scope="col" className="hidden md:table-cell px-3 py-2.5 text-xs font-medium text-ink-subtle">
                      Reason
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-xs font-medium text-ink-subtle w-24">
                      Action
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-xs font-medium text-ink-subtle text-right w-24">
                      Size
                    </th>
                    <th scope="col" className="pr-4 md:pr-6 pl-2 py-2.5 text-xs font-medium text-ink-subtle text-right w-14">
                      <span className="sr-only">Inspect</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredFiles.map((file) => {
                    const isRemoved = file.action === 'remove';
                    const isModified = file.action === 'modify';
                    const isInspecting = inspectPath === file.path;

                    return (
                      <tr
                        key={file.path}
                        className={`h-10 transition-colors ${
                          isInspecting
                            ? 'bg-blue-50/70'
                            : isRemoved
                              ? 'bg-remove-bg/60 hover:bg-remove-bg'
                              : isModified
                                ? 'bg-modify-bg/50 hover:bg-modify-bg'
                                : 'hover:bg-surface'
                        }`}
                      >
                        <td className="pl-4 md:pl-6 pr-2">
                          <input
                            type="checkbox"
                            checked={isRemoved}
                            onChange={() => onToggleFileOverride(file.path, file.action)}
                            aria-label={`Mark ${file.path} for removal`}
                            className="h-4 w-4 accent-remove rounded border-line-strong cursor-pointer align-middle"
                          />
                        </td>
                        <td className="px-2 py-1.5 font-mono text-[13px] max-w-[260px] sm:max-w-[420px]">
                          <button
                            type="button"
                            onClick={() => handleInspect(file)}
                            className={`text-left w-full truncate block cursor-pointer hover:underline ${
                              isRemoved ? 'line-through text-remove' : 'text-ink'
                            }`}
                          >
                            {file.path}
                          </button>
                        </td>
                        <td className="hidden md:table-cell px-3 py-1.5 text-xs text-ink-muted whitespace-nowrap">
                          {file.reason}
                        </td>
                        <td className="px-3 py-1.5 text-xs font-medium whitespace-nowrap">
                          {isRemoved ? (
                            <span className="text-remove">Remove</span>
                          ) : isModified ? (
                            <span className="text-modify">Rewrite</span>
                          ) : (
                            <span className="text-keep">Keep</span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-xs font-mono tabular-nums text-ink-muted text-right whitespace-nowrap">
                          {formatBytes(file.size)}
                        </td>
                        <td className="pr-4 md:pr-6 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleInspect(file)}
                            aria-label={`Preview ${file.path}`}
                            className="p-1.5 text-ink-subtle hover:text-ink rounded-sm cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* File Inspector panel */}
          {inspectedFile && (
            <aside
              aria-label={`Preview of ${inspectedFile.path}`}
              className="w-full xl:w-[420px] shrink-0 border-t xl:border-t-0 xl:border-l border-line bg-surface flex flex-col max-h-[360px] xl:max-h-none"
            >
              <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-canvas">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-medium text-ink truncate">
                    {inspectedFile.path}
                  </p>
                  <p className="text-xs text-ink-subtle mt-0.5">
                    {inspectedFile.action === 'remove' ? 'Marked for removal' : inspectedFile.action === 'modify' ? 'Will be rewritten' : 'Kept in repo'} · {formatBytes(inspectedFile.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInspectPath(null);
                    setInspectContent(null);
                  }}
                  aria-label="Close file preview"
                  className="p-1.5 text-ink-subtle hover:text-ink rounded-sm cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="p-4 flex-1 overflow-auto slim-scroll">
                {inspectLoading ? (
                  <p className="text-xs text-ink-subtle">Loading file contents...</p>
                ) : inspectContent !== null ? (
                  <pre className="font-mono text-xs leading-relaxed text-ink whitespace-pre-wrap break-words">
                    {inspectContent}
                  </pre>
                ) : (
                  <p className="text-xs text-ink-subtle">
                    Preview unavailable for this file (binary file, large asset, or network limit).
                  </p>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
