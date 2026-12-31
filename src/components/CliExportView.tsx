import { useMemo, useState } from 'react';
import { Check, Copy, Download, Terminal } from 'lucide-react';
import {
  generateConfigJson,
  generateNodeCli,
  generateReportMarkdown,
  generateShellScript,
} from '../lib/gutterEngine';
import type { ExportPlan } from '../lib/types';

type ArtifactTab = 'node' | 'shell' | 'config' | 'dryrun' | 'report';

interface CliExportViewProps {
  plan: ExportPlan;
  onExportZip: () => void;
  isExporting: boolean;
}

export function CliExportView({ plan, onExportZip, isExporting }: CliExportViewProps) {
  const [activeTab, setActiveTab] = useState<ArtifactTab>('node');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const artifacts = useMemo(() => {
    const nodeScript = generateNodeCli(plan);
    const shellScript = generateShellScript(plan);
    const configJson = generateConfigJson(plan);
    const reportMd = generateReportMarkdown(plan);

    const newOwner = plan.fork.newOwner.trim() || plan.repo.owner;
    const newRepoName = plan.fork.newRepoName.trim() || plan.repo.name;

    const dryRunLines = [
      `RepoGutter (DRY RUN) — ./${newRepoName}`,
      `Target fork: ${newOwner}/${newRepoName}`,
      '',
      ...plan.removedPaths.map((p) => `RM   ${p}`),
      ...(plan.updatedPackageJson ? ['MOD  package.json'] : []),
      ...(plan.updatedReadme ? ['MOD  README.md'] : []),
      ...(plan.updatedLicense ? ['MOD  LICENSE'] : []),
      '',
      `Dry run complete: ${plan.removedPaths.length} file(s) would be removed.`,
      'Re-run with --apply --backup to apply safely.',
    ].join('\n');

    return {
      node: { filename: 'repogutter.mjs', label: 'Node CLI', content: nodeScript, mime: 'text/javascript' },
      shell: { filename: 'cleanup.sh', label: 'Shell Script', content: shellScript, mime: 'text/x-shellscript' },
      config: { filename: 'repogutter.config.json', label: 'Config JSON', content: configJson, mime: 'application/json' },
      dryrun: { filename: 'dry-run-preview.txt', label: 'Dry-Run Output', content: dryRunLines, mime: 'text/plain' },
      report: { filename: 'GUTTER_REPORT.md', label: 'Report', content: reportMd, mime: 'text/markdown' },
    };
  }, [plan]);

  const current = artifacts[activeTab];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard API unavailable in restricted frames
    }
  };

  const handleDownloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const quickCommand =
    activeTab === 'shell'
      ? 'DRY_RUN=1 bash cleanup.sh\nDRY_RUN=0 bash cleanup.sh'
      : 'node repogutter.mjs --dry-run\nnode repogutter.mjs --apply --backup';

  return (
    <div className="flex-1 overflow-auto slim-scroll bg-surface">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left summary & run instructions */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-canvas border border-line rounded-lg p-5">
            <h2 className="text-base font-semibold text-ink">Export Bundle</h2>
            <p className="text-sm text-ink-muted mt-1">
              Download a single ZIP containing the runnable CLI script, shell fallback, config JSON, updated docs, and report.
            </p>

            <dl className="mt-4 divide-y divide-line border-t border-b border-line text-sm">
              <div className="py-2 flex items-center justify-between">
                <dt className="text-ink-muted">Files to remove</dt>
                <dd className="font-mono tabular-nums font-medium text-remove">
                  {plan.removedPaths.length}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-ink-muted">Files kept</dt>
                <dd className="font-mono tabular-nums font-medium text-ink">
                  {plan.keptPaths.length}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-ink-muted">Updated docs included</dt>
                <dd className="font-mono tabular-nums font-medium text-ink">
                  {[plan.updatedReadme, plan.updatedPackageJson, plan.updatedLicense].filter(Boolean).length}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-ink-muted">Target license</dt>
                <dd className="font-mono text-xs text-ink">{plan.fork.newLicense}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onExportZip}
              disabled={isExporting}
              className="mt-4 w-full h-10 px-4 text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isExporting ? 'Preparing archive...' : 'Download Bundle (.zip)'}
            </button>
          </div>

          <div className="bg-canvas border border-line rounded-lg p-5">
            <div className="flex items-center gap-2 text-ink">
              <Terminal className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              <h3 className="text-sm font-semibold">Run Locally</h3>
            </div>
            <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">
              Unzip the bundle into your cloned fork directory. Both scripts run in dry-run mode by default and refuse to touch <span className="font-mono">.git/</span> or paths outside the repo root.
            </p>
            <div className="mt-3 p-3 bg-slate-900 rounded-md flex items-start justify-between gap-2">
              <pre className="font-mono text-xs text-slate-100 leading-relaxed overflow-x-auto whitespace-pre flex-1 min-w-0">
                <code>{quickCommand}</code>
              </pre>
              <button
                type="button"
                onClick={() => handleCopy('cmd', quickCommand)}
                aria-label="Copy CLI command"
                className="p-1 text-slate-400 hover:text-white shrink-0 cursor-pointer"
              >
                {copiedId === 'cmd' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </aside>

        {/* Right code viewer */}
        <section className="lg:col-span-8 bg-canvas border border-line rounded-lg overflow-hidden flex flex-col min-h-[540px]">
          <div className="px-4 py-2.5 border-b border-line flex flex-wrap items-center justify-between gap-3 bg-canvas">
            <div
              role="group"
              aria-label="Export artifact"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {(Object.keys(artifacts) as ArtifactTab[]).map((tabKey) => {
                const active = activeTab === tabKey;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setActiveTab(tabKey)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-surface-elevated text-ink'
                        : 'text-ink-subtle hover:text-ink hover:bg-surface'
                    }`}
                  >
                    {artifacts[tabKey].label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(activeTab, current.content)}
                className="h-8 px-2.5 text-xs font-medium text-ink bg-surface border border-line-strong hover:bg-surface-elevated rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedId === activeTab ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-keep" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadFile(current.filename, current.content, current.mime)}
                className="h-8 px-2.5 text-xs font-medium text-ink bg-surface border border-line-strong hover:bg-surface-elevated rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {current.filename}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-slate-950 p-4 slim-scroll-dark">
            <pre className="font-mono text-xs leading-relaxed text-slate-100 whitespace-pre">
              {current.content}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
