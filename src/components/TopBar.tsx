import { User } from 'firebase/auth';
import { LogIn, LogOut, Save } from 'lucide-react';

export type WorkspaceTab = 'canvas' | 'table' | 'summary' | 'projects';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  user: User | null;
  authReady: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveToCloud: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'canvas', label: 'Kanvas Siteplan' },
  { id: 'table', label: 'Data Bangunan' },
  { id: 'summary', label: 'Rekap Renovasi' },
  { id: 'projects', label: 'Daftar Proyek' },
];

export function TopBar({
  activeTab,
  onTabChange,
  user,
  authReady,
  isSaving,
  hasUnsavedChanges,
  onSignIn,
  onSignOut,
  onSaveToCloud,
}: TopBarProps) {
  return (
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0 z-30">
      {/* Zone 1: Single-element Brand Wordmark */}
      <button
        type="button"
        onClick={() => onTabChange('canvas')}
        className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
      >
        SiteplanSekolah
      </button>

      {/* Zone 2: 4 Single-line Navigation Tabs */}
      <nav
        aria-label="Navigasi utama"
        className="flex items-center gap-6 overflow-x-auto h-full"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative h-full inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:text-teal-700 ${
                isActive
                  ? 'text-teal-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 inset-x-0 h-0.5 bg-teal-700"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 Primary Action (+ Auth Controls) */}
      <div className="flex items-center gap-3 shrink-0">
        {authReady && user ? (
          <>
            <button
              type="button"
              onClick={onSignOut}
              title={`Keluar (${user.email || user.displayName || 'Akun'})`}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="max-w-[140px] truncate">
                {user.displayName || user.email}
              </span>
              <LogOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onSaveToCloud}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {isSaving
                ? 'Menyimpan...'
                : hasUnsavedChanges
                  ? 'Simpan Proyek'
                  : 'Tersimpan'}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={!authReady}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            Masuk Google
          </button>
        )}
      </div>
    </header>
  );
}
