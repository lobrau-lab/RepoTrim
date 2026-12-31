import { useMemo, useState } from 'react';
import { Loader2, RefreshCw, Wand2 } from 'lucide-react';
import { computeLineDiff } from '../lib/gutterEngine';

type DocTarget = 'readme' | 'package' | 'license';
type ViewMode = 'diff' | 'edit' | 'original';

interface DocsViewProps {
  originalReadme: string;
  updatedReadme: string;
  originalPackageJson: string | null;
  updatedPackageJson: string | null;
  originalLicense: string | null;
  updatedLicense: string | null;
  aiLoading: boolean;
  aiError: string | null;
  aiSummary: string | null;
  onAutoCleanReadme: () => void;
  onAiRewriteReadme: () => void;
  onEditReadme: (content: string) => void;
  onResetReadme: () => void;
  onDismissAiError: () => void;
}

export function DocsView({
  originalReadme,
  updatedReadme,
  originalPackageJson,
  updatedPackageJson,
  originalLicense,
  updatedLicense,
  aiLoading,
  aiError,
  aiSummary,
  onAutoCleanReadme,
  onAiRewriteReadme,
  onEditReadme,
  onResetReadme,
  onDismissAiError,
}: DocsViewProps) {
  const [target, setTarget] = useState<DocTarget>('readme');
  const [mode, setMode] = useState<ViewMode>('diff');

  const docPair = useMemo(() => {
    if (target === 'package') {
      return {
        label: 'package.json',
        original: originalPackageJson ?? '// No package.json found in this repository.',
        updated: updatedPackageJson ?? originalPackageJson ?? '// No package.json found in this repository.',
        editable: false,
      };
    }
    if (target === 'license') {
      return {
        label: 'LICENSE',
        original: originalLicense ?? '(No LICENSE file in original repository)',
        updated: updatedLicense ?? originalLicense ?? '(No license selected)',
        editable: false,
      };
    }
    return {
      label: 'README.md',
      original: originalReadme,
      updated: updatedReadme,
      editable: true,
    };
  }, [target, originalReadme, updatedReadme, originalPackageJson, updatedPackageJson, originalLicense, updatedLicense]);

  const diff = useMemo(() => computeLineDiff(docPair.original, docPair.updated), [docPair.original, docPair.updated]);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-canvas">
      {/* Toolbar */}
      <div className="px-4 md:px-6 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3 bg-canvas">
        <div className="flex items-center gap-4 flex-wrap">
          <div
            role="group"
            aria-label="Target document"
            className="inline-flex items-center p-0.5 bg-surface-elevated rounded-md border border-line"
          >
            {(
              [
                { id: 'readme', label: 'README.md', available: true },
                { id: 'package', label: 'package.json', available: originalPackageJson !== null },
                { id: 'license', label: 'LICENSE', available: true },
              ] as Array<{ id: DocTarget; label: string; available: boolean }>
            ).map((item) => {
              const active = target === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!item.available}
                  onClick={() => {
                    setTarget(item.id);
                    if (item.id !== 'readme' && mode === 'edit') setMode('diff');
                  }}
                  aria-pressed={active}
                  className={`px-3 py-1 text-xs font-mono font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active ? 'bg-canvas text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
            <span className="text-keep font-medium">+{diff.added}</span>
            <span className="text-remove font-medium">-{diff.removed}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="group"
            aria-label="Document view mode"
            className="inline-flex items-center p-0.5 bg-surface-elevated rounded-md border border-line"
          >
            {(['diff', 'edit', 'original'] as ViewMode[]).map((m) => {
              const disabled = m === 'edit' && !docPair.editable;
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={disabled}
                  onClick={() => setMode(m)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 text-xs font-medium capitalize rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active ? 'bg-canvas text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>

          {target === 'readme' && (
            <>
              <button
                type="button"
                onClick={onAutoCleanReadme}
                className="h-8 px-3 text-xs font-medium text-ink bg-surface border border-line-strong hover:bg-surface-elevated rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Auto-Clean Docs
              </button>
              <button
                type="button"
                onClick={onAiRewriteReadme}
                disabled={aiLoading}
                className="h-8 px-3 text-xs font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {aiLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {aiLoading ? 'Rewriting...' : 'Rewrite with AI'}
              </button>
              <button
                type="button"
                onClick={onResetReadme}
                className="h-8 px-2.5 text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap cursor-pointer"
              >
                Revert
              </button>
            </>
          )}
        </div>
      </div>

      {aiError && (
        <div
          role="alert"
          className="mx-4 md:mx-6 mt-3 px-3 py-2 text-sm text-remove bg-remove-bg border border-red-200 rounded-md flex items-center justify-between gap-4"
        >
          <span>{aiError}</span>
          <button
            type="button"
            onClick={onDismissAiError}
            className="text-xs font-medium underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {aiSummary && target === 'readme' && !aiError && (
        <div className="mx-4 md:mx-6 mt-3 px-3 py-2 text-xs text-ink bg-surface border border-line rounded-md">
          <span className="font-medium">Update summary:</span> {aiSummary}
        </div>
      )}

      {/* Content area */}
      <div className="flex-1 min-h-0 overflow-auto slim-scroll p-4 md:p-6 bg-surface">
        {mode === 'diff' && (
          <div className="max-w-5xl mx-auto border border-line rounded-lg overflow-hidden bg-canvas">
            <div className="px-4 py-2 border-b border-line bg-surface flex items-center justify-between text-xs">
              <span className="font-mono font-medium text-ink">{docPair.label}</span>
              <span className="text-ink-subtle">Unified diff (original vs. updated)</span>
            </div>
            <div className="overflow-x-auto slim-scroll">
              <table className="w-full border-collapse font-mono text-xs leading-5">
                <tbody>
                  {diff.lines.map((line, index) => {
                    const rowClass =
                      line.type === 'add'
                        ? 'bg-keep-bg text-green-950'
                        : line.type === 'remove'
                          ? 'bg-remove-bg text-red-950'
                          : 'bg-canvas text-ink';
                    const marker = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';
                    const markerClass =
                      line.type === 'add'
                        ? 'text-keep'
                        : line.type === 'remove'
                          ? 'text-remove'
                          : 'text-ink-subtle';
                    return (
                      <tr key={index} className={rowClass}>
                        <td className="w-11 px-2 text-right select-none text-ink-subtle tabular-nums border-r border-line/60">
                          {line.oldLine ?? ''}
                        </td>
                        <td className="w-11 px-2 text-right select-none text-ink-subtle tabular-nums border-r border-line/60">
                          {line.newLine ?? ''}
                        </td>
                        <td className={`w-7 text-center select-none font-semibold border-r border-line/40 ${markerClass}`}>
                          {marker}
                        </td>
                        <td className="pl-3 pr-4 py-0.5 whitespace-pre">{line.content || ' '}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'edit' && target === 'readme' && (
          <div className="max-w-5xl mx-auto border border-line rounded-lg overflow-hidden bg-canvas flex flex-col min-h-[480px]">
            <div className="px-4 py-2 border-b border-line bg-surface flex items-center justify-between text-xs">
              <span className="font-mono font-medium text-ink">README.md</span>
              <span className="text-ink-subtle">Direct markdown editor</span>
            </div>
            <label htmlFor="readme-editor" className="sr-only">
              Edit README.md markdown
            </label>
            <textarea
              id="readme-editor"
              value={updatedReadme}
              onChange={(e) => onEditReadme(e.target.value)}
              className="flex-1 w-full min-h-[460px] p-4 font-mono text-[13px] leading-relaxed text-ink bg-canvas focus:outline-none resize-none"
            />
          </div>
        )}

        {mode === 'original' && (
          <div className="max-w-5xl mx-auto border border-line rounded-lg overflow-hidden bg-canvas">
            <div className="px-4 py-2 border-b border-line bg-surface flex items-center justify-between text-xs">
              <span className="font-mono font-medium text-ink">{docPair.label}</span>
              <span className="text-ink-subtle">Original fetched content</span>
            </div>
            <pre className="p-4 font-mono text-[13px] leading-relaxed text-ink whitespace-pre-wrap break-words overflow-x-auto">
              {docPair.original}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
