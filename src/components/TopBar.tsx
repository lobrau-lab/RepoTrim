import { Download } from 'lucide-react';

export type WorkspaceTab = 'files' | 'rules' | 'docs' | 'cli';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onExportZip: () => void;
  isExporting: boolean;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'files', label: 'Files' },
  { id: 'rules', label: 'Rules' },
  { id: 'docs', label: 'Docs' },
  { id: 'cli', label: 'CLI Export' },
];

export function TopBar({ activeTab, onTabChange, onExportZip, isExporting }: TopBarProps) {
  return (
    <div className="shrink-0 bg-canvas border-b border-line">
      <header className="h-14 px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('files')}
          className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm"
        >
          RepoGutter
        </button>

        {/* Zone 2: Primary workspace navigation (desktop single-row) */}
        <nav aria-label="Workspace views" className="hidden md:flex items-center gap-7 h-full">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative h-full flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive ? 'text-ink' : 'text-ink-subtle hover:text-ink'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onExportZip}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{isExporting ? 'Bundling...' : 'Export Bundle'}</span>
            <span className="sm:hidden">{isExporting ? '...' : 'Export'}</span>
          </button>
        </div>
      </header>

      {/* Mobile workspace tabs — zero clipping at 390px */}
      <nav
        aria-label="Workspace views mobile"
        className="md:hidden grid grid-cols-4 border-t border-line bg-canvas"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-2.5 text-xs font-medium text-center whitespace-nowrap transition-colors cursor-pointer ${
                isActive ? 'text-ink' : 'text-ink-subtle hover:text-ink'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-2 right-2 h-0.5 bg-accent"
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
