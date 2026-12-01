import {
  CalendarClock,
  CheckCircle2,
  GitFork,
  HeartHandshake,
  Images,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  TreePine,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { ToastMessage } from '../../hooks/useFamilyData';
import type { FamilySettings, NavSection } from '../../types/family';
import { isSafeHttpUrl } from '../../utils/formatters';

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  settings: FamilySettings | null;
  totalMembers: number;
  loading: boolean;
  onRefresh: () => void;
  onAddMember: () => void;
  toasts: ToastMessage[];
  onDismissToast: (id: string) => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tree', label: 'Family Tree', icon: TreePine },
  { id: 'members', label: 'Anggota Keluarga', icon: Users },
  { id: 'relationships', label: 'Hubungan Keluarga', icon: HeartHandshake },
  { id: 'generations', label: 'Generasi', icon: Layers },
  { id: 'gallery', label: 'Galeri Keluarga', icon: Images },
  { id: 'timeline', label: 'Timeline Keluarga', icon: CalendarClock },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export function AppShell({
  activeSection,
  onSelectSection,
  settings,
  totalMembers,
  loading,
  onRefresh,
  onAddMember,
  toasts,
  onDismissToast,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const familyTitle = settings?.family_name?.trim() || 'Silsilah Keluarga';
  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection);
  const showLogo = isSafeHttpUrl(settings?.logo_url) && !logoError;

  useEffect(() => {
    setLogoError(false);
  }, [settings?.logo_url]);

  const handleNavClick = (id: NavSection) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#F8F6F1] text-[#1A241E]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#E4DFD5] bg-[#163023] text-[#F2EFE9] lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          {showLogo ? (
            <img
              src={settings!.logo_url!}
              alt={familyTitle}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-white/20"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#27513D] text-[#E6D7BE]">
              <GitFork className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate font-serif text-base font-semibold tracking-tight text-white">
              {familyTitle}
            </p>
            <p className="truncate text-[11px] text-[#B7C7BE] tabular-nums">
              {totalMembers} anggota tercatat
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Menu Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F8F6F1] text-[#163023]'
                    : 'text-[#CEDAD3] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-5 py-4 text-xs text-[#9FB2A7]">
          <p className="font-medium text-[#DCE5DF]">Arsip Keluarga Terpadu</p>
          <p className="mt-0.5 leading-relaxed">
            Seluruh perubahan nasab & memori tersimpan otomatis ke database.
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#101C15]/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#163023] text-[#F2EFE9] shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <div className="flex items-center gap-2.5 min-w-0">
                {showLogo ? (
                  <img
                    src={settings!.logo_url!}
                    alt={familyTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoError(true)}
                    className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-white/20"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#27513D] text-[#E6D7BE]">
                    <GitFork className="h-4 w-4" />
                  </div>
                )}
                <span className="truncate font-serif text-base font-semibold text-white">
                  {familyTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#CEDAD3] hover:bg-white/10"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#F8F6F1] text-[#163023]'
                        : 'text-[#CEDAD3] hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E4DFD5] bg-white/95 px-4 backdrop-blur-xs md:px-7">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#E4DFD5] p-2 text-[#1B3B2B] hover:bg-[#F3EFE6] lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-[#6D7B72] sm:inline whitespace-nowrap">
                {familyTitle}
              </span>
              <span className="hidden text-[#B9C2BC] sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-serif text-lg font-semibold text-[#1B3B2B]">
                {currentNav?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs font-medium text-[#34423A] transition-colors hover:bg-[#F3EFE6] disabled:opacity-50 whitespace-nowrap shrink-0"
              title="Segarkan data dari database"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sinkronkan</span>
            </button>
            <button
              type="button"
              onClick={onAddMember}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#132B1F] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Anggota</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-7">{children}</main>
      </div>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
                t.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : t.type === 'success'
                  ? 'border-[#C8DACF] bg-white text-[#1B3B2B]'
                  : 'border-[#E4DFD5] bg-white text-[#1A241E]'
              }`}
            >
              {t.type === 'error' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B3B2B]" />
              )}
              <p className="flex-1 text-xs leading-relaxed font-medium">{t.message}</p>
              <button
                type="button"
                onClick={() => onDismissToast(t.id)}
                className="rounded p-0.5 opacity-60 hover:opacity-100"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
