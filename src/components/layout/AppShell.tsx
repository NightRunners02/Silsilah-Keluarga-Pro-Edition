import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  GitFork,
  HeartHandshake,
  Images,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Shield,
  Sun,
  TreePine,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { ToastMessage } from '../../hooks/useFamilyData';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthUserSession, Family, FamilySettings, NavSection } from '../../types/family';
import { isSafeHttpUrl } from '../../utils/formatters';

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  settings: FamilySettings | null;
  families: Family[];
  activeFamily: Family | null;
  session: AuthUserSession | null;
  isAdmin: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenLogin: () => void;
  onOpenOwnProfile?: (memberId: string) => void;
  onLogout: () => void;
  onSwitchFamily: (familyId: string) => void;
  totalMembers: number;
  loading: boolean;
  onRefresh: () => void;
  toasts: ToastMessage[];
  onDismissToast: (id: string) => void;
  children: ReactNode;
}

const BASE_NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tree', label: 'Family Tree', icon: TreePine },
  { id: 'members', label: 'Anggota Keluarga', icon: Users },
  { id: 'relationships', label: 'Hubungan Keluarga', icon: HeartHandshake },
  { id: 'generations', label: 'Generasi', icon: Layers },
  { id: 'gallery', label: 'Galeri Keluarga', icon: Images },
  { id: 'timeline', label: 'Timeline Keluarga', icon: CalendarClock },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
  { id: 'admin', label: 'Dashboard Admin', icon: Shield, adminOnly: true },
];

function roleLabel(role?: AuthUserSession['role']): string {
  switch (role) {
    case 'admin':
      return 'Admin Utama';
    case 'kepala_keluarga':
      return 'Kepala Keluarga';
    case 'anggota':
      return 'Anggota (Lihat)';
    default:
      return 'Mode Baca';
  }
}

export function AppShell({
  activeSection,
  onSelectSection,
  settings,
  families,
  activeFamily,
  session,
  isAdmin,
  theme,
  onToggleTheme,
  onOpenLogin,
  onOpenOwnProfile,
  onLogout,
  onSwitchFamily,
  totalMembers,
  loading,
  onRefresh,
  toasts,
  onDismissToast,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const navItems = BASE_NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const familyTitle = settings?.family_name?.trim() || activeFamily?.name || 'Silsilah Keluarga';
  const currentNav = navItems.find((item) => item.id === activeSection) || navItems[0];
  const logoSrc = settings?.logo_url || activeFamily?.logo_url || null;
  const showLogo = isSafeHttpUrl(logoSrc) && !logoError;

  const isSignedInAccount =
    session?.role === 'admin' || session?.role === 'kepala_keluarga' || session?.role === 'anggota';

  const switchableFamilies = isAdmin
    ? families
    : families.filter((f) => f.allow_public_read || f.id === activeFamily?.id);

  useEffect(() => {
    setLogoError(false);
  }, [logoSrc]);

  const handleNavClick = (id: NavSection) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#F8F6F1] text-[#1A241E] dark:bg-[#0F1713] dark:text-[#ECF1EE]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#E4DFD5] bg-[#163023] text-[#F2EFE9] dark:border-[#24362C] dark:bg-[#0D1E16] lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          {showLogo ? (
            <img
              src={logoSrc!}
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

        {/* Family Tree Switcher when multiple families are available */}
        {switchableFamilies.length > 1 && (
          <div className="border-b border-white/10 px-3 py-3">
            <label className="block px-1 text-[10px] font-semibold uppercase tracking-wider text-[#9FB2A7]">
              Pohon Keluarga Aktif
            </label>
            <select
              value={activeFamily?.id || ''}
              onChange={(e) => e.target.value && onSwitchFamily(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#1E3E2E] px-2.5 py-1.5 text-xs font-medium text-white focus:border-[#A8C9B5] focus:outline-none"
            >
              {switchableFamilies.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Menu Utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F8F6F1] text-[#163023] dark:bg-[#234333] dark:text-white'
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
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium text-[#DCE5DF]">{roleLabel(session?.role)}</p>
            {isSignedInAccount && (
              <button
                type="button"
                onClick={onLogout}
                title="Keluar sesi"
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[#E6C7C2] hover:bg-white/10"
              >
                <LogOut className="h-3 w-3" />
                <span>Keluar</span>
              </button>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#B7C7BE]">
            {session?.full_name || 'Pengunjung'}
            {activeFamily?.head_name ? ` · Kepala: ${activeFamily.head_name}` : ''}
          </p>
          {session?.member_id && onOpenOwnProfile && (
            <button
              type="button"
              onClick={() => onOpenOwnProfile(session.member_id!)}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-[#E9F2EC] hover:bg-white/15"
            >
              <UserRound className="h-3.5 w-3.5" />
              <span>Foto & Profil Saya</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#101C15]/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#163023] text-[#F2EFE9] shadow-2xl dark:bg-[#0D1E16]">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <div className="flex items-center gap-2.5 min-w-0">
                {showLogo ? (
                  <img
                    src={logoSrc!}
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

            {switchableFamilies.length > 1 && (
              <div className="border-b border-white/10 px-4 py-3">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#9FB2A7]">
                  Pohon Keluarga Aktif
                </label>
                <select
                  value={activeFamily?.id || ''}
                  onChange={(e) => e.target.value && onSwitchFamily(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#1E3E2E] px-2.5 py-1.5 text-xs font-medium text-white"
                >
                  {switchableFamilies.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#F8F6F1] text-[#163023] dark:bg-[#234333] dark:text-white'
                        : 'text-[#CEDAD3] hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-white/10 px-4 py-3 text-xs text-[#9FB2A7] space-y-2">
              <div className="flex items-center justify-between">
                <span className="truncate font-medium text-[#DCE5DF]">{roleLabel(session?.role)}</span>
                {isSignedInAccount && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#E6C7C2] hover:bg-white/10"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>Keluar</span>
                  </button>
                )}
              </div>
              {session?.member_id && onOpenOwnProfile && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenOwnProfile(session.member_id!);
                    setMobileMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-[#E9F2EC] hover:bg-white/15"
                >
                  <UserRound className="h-3.5 w-3.5" />
                  <span>Foto & Profil Saya</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E4DFD5] bg-white/95 px-4 backdrop-blur-xs dark:border-[#24362C] dark:bg-[#131E18]/95 md:px-7">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#E4DFD5] p-2 text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2B3D33] dark:text-[#D5E3DA] dark:hover:bg-[#1E2E25] lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-[#6D7B72] dark:text-[#92A69B] sm:inline whitespace-nowrap truncate max-w-[180px]">
                {familyTitle}
              </span>
              <span className="hidden text-[#B9C2BC] dark:text-[#44574D] sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-serif text-lg font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                {currentNav?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Ikon Kecil Login Admin / Akun di sebelah kiri ikon Sinkronkan */}
            <button
              type="button"
              onClick={onOpenLogin}
              title={
                isSignedInAccount
                  ? `${roleLabel(session?.role)} · Klik untuk ganti akun`
                  : 'Login Admin / Kepala Keluarga / Anggota'
              }
              aria-label="Login Admin atau Akun Keluarga"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 ${
                isAdmin
                  ? 'border-[#1B3B2B] bg-[#1B3B2B] text-white dark:border-[#4D8A6B] dark:bg-[#29543E]'
                  : isSignedInAccount
                  ? 'border-[#7A5C43] bg-[#FAF7F0] text-[#7A5C43] dark:border-[#8D6E54] dark:bg-[#25201B] dark:text-[#E1C4AA]'
                  : 'border-[#DCD5C9] bg-white text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2B3D33] dark:bg-[#18261F] dark:text-[#D5E3DA] dark:hover:bg-[#22342B]'
              }`}
            >
              {isAdmin ? <Shield className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            </button>

            {/* Ikon Kecil Mode Malam / Mode Siang */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Beralih ke Mode Siang' : 'Beralih ke Mode Malam'}
              aria-label={theme === 'dark' ? 'Beralih ke Mode Siang' : 'Beralih ke Mode Malam'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCD5C9] bg-white text-[#34423A] transition-colors hover:bg-[#F3EFE6] dark:border-[#2B3D33] dark:bg-[#18261F] dark:text-[#E5C97B] dark:hover:bg-[#22342B] shrink-0"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Tombol Sinkronkan */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 text-xs font-medium text-[#34423A] transition-colors hover:bg-[#F3EFE6] disabled:opacity-50 dark:border-[#2B3D33] dark:bg-[#18261F] dark:text-[#D5E3DA] dark:hover:bg-[#22342B] whitespace-nowrap shrink-0"
              title="Segarkan data dari database"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sinkronkan</span>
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
                  ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/90 dark:text-red-100'
                  : t.type === 'success'
                  ? 'border-[#C8DACF] bg-white text-[#1B3B2B] dark:border-[#2F4E3D] dark:bg-[#182720] dark:text-[#DCF0E4]'
                  : 'border-[#E4DFD5] bg-white text-[#1A241E] dark:border-[#2B3D33] dark:bg-[#182720] dark:text-[#ECF1EE]'
              }`}
            >
              {t.type === 'error' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B3B2B] dark:text-[#7AC49A]" />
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
