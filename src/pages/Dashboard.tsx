import {
  ArrowRight,
  Cake,
  Crown,
  GitFork,
  Heart,
  History,
  Layers,
  TreePine,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LifeStatusBadge } from '../components/common/StatusBadge';
import type { ThemeMode } from '../hooks/useTheme';
import type {
  Family,
  FamilyActivityLog,
  FamilyMarriage,
  FamilyMember,
  FamilySettings,
  NavSection,
} from '../types/family';
import {
  calculateAge,
  formatDateId,
  genderLabel,
  getInitials,
  isBirthdaySoon,
  isSafeHttpUrl,
} from '../utils/formatters';
import { getGenerationLabel, type KinshipGraph } from '../utils/kinship';

export interface MemberListFilter {
  gender?: 'all' | 'male' | 'female';
  status?: 'all' | 'alive' | 'deceased';
  generation?: number | 'all';
  onlyWithChildren?: boolean;
  onlyMarried?: boolean;
  onlyChildren?: boolean;
}

interface DashboardProps {
  canEdit: boolean;
  theme: ThemeMode;
  activeFamily: Family | null;
  members: FamilyMember[];
  marriages: FamilyMarriage[];
  activityLogs: FamilyActivityLog[];
  settings: FamilySettings | null;
  graph: KinshipGraph;
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onOpenMembersWithFilter: (filter: MemberListFilter) => void;
  onOpenMemberDetail: (memberId: string) => void;
  onFocusMemberOnTree: (memberId: string) => void;
  onAddMember: () => void;
}

export function Dashboard({
  canEdit,
  theme,
  activeFamily,
  members,
  marriages,
  activityLogs,
  settings,
  graph,
  loading,
  onNavigate,
  onOpenMembersWithFilter,
  onOpenMemberDetail,
  onFocusMemberOnTree,
  onAddMember,
}: DashboardProps) {
  const customLabels = settings?.generation_labels;
  const isDark = theme === 'dark';

  const stats = useMemo(() => {
    const totalMembers = members.length;
    const totalMale = members.filter((m) => m.gender === 'male').length;
    const totalFemale = members.filter((m) => m.gender === 'female').length;
    const totalAlive = members.filter((m) => m.is_alive).length;
    const totalDeceased = members.filter((m) => !m.is_alive).length;

    const genSet = new Set<number>();
    for (const g of graph.generations.values()) {
      if (typeof g === 'number') genSet.add(g);
    }
    const totalGenerations = genSet.size;

    const pairKeys = new Set<string>();
    for (const m of marriages) {
      pairKeys.add([m.person_one_id, m.person_two_id].sort().join('--'));
    }
    for (const [pId, spSet] of graph.spousesOf.entries()) {
      for (const sId of spSet) {
        pairKeys.add([pId, sId].sort().join('--'));
      }
    }
    const totalCouples = pairKeys.size;

    const totalChildren = members.filter(
      (m) => (graph.parentsOf.get(m.id)?.size || 0) > 0
    ).length;

    return {
      totalMembers,
      totalMale,
      totalFemale,
      totalGenerations,
      totalCouples,
      totalChildren,
      totalAlive,
      totalDeceased,
      sortedGens: Array.from(genSet).sort((a, b) => a - b),
    };
  }, [members, marriages, graph]);

  const generationChartData = useMemo(() => {
    return stats.sortedGens.map((gen) => {
      const genMembers = members.filter((m) => graph.generations.get(m.id) === gen);
      return {
        name: `Gen ${gen}`,
        Laki: genMembers.filter((m) => m.gender === 'male').length,
        Perempuan: genMembers.filter((m) => m.gender === 'female').length,
      };
    });
  }, [stats.sortedGens, members, graph.generations]);

  const recentMembers = useMemo(
    () =>
      [...members]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 5),
    [members]
  );

  const birthdayMembers = useMemo(() => {
    return members
      .map((m) => {
        const b = isBirthdaySoon(m.birth_date, 30);
        return b ? { member: m, ...b } : null;
      })
      .filter((x): x is { member: FamilyMember; isToday: boolean; daysUntil: number } => Boolean(x))
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 5);
  }, [members]);

  const oldestGen = stats.sortedGens[0];
  const latestGen = stats.sortedGens[stats.sortedGens.length - 1];
  const oldestGenMembers = useMemo(
    () =>
      oldestGen !== undefined
        ? members.filter((m) => graph.generations.get(m.id) === oldestGen).slice(0, 4)
        : [],
    [oldestGen, members, graph.generations]
  );
  const latestGenMembers = useMemo(
    () =>
      latestGen !== undefined
        ? members.filter((m) => graph.generations.get(m.id) === latestGen).slice(0, 4)
        : [],
    [latestGen, members, graph.generations]
  );

  const kpiCards = [
    {
      label: 'Total Anggota',
      value: stats.totalMembers,
      icon: Users,
      sub: 'Seluruh generasi',
      onClick: () => onOpenMembersWithFilter({ gender: 'all', status: 'all', generation: 'all' }),
    },
    {
      label: 'Laki-laki',
      value: stats.totalMale,
      icon: Users,
      sub: 'Anggota pria',
      onClick: () => onOpenMembersWithFilter({ gender: 'male' }),
    },
    {
      label: 'Perempuan',
      value: stats.totalFemale,
      icon: Users,
      sub: 'Anggota wanita',
      onClick: () => onOpenMembersWithFilter({ gender: 'female' }),
    },
    {
      label: 'Total Generasi',
      value: stats.totalGenerations,
      icon: Layers,
      sub: 'Tingkat keturunan',
      onClick: () => onNavigate('generations'),
    },
    {
      label: 'Total Pasangan',
      value: stats.totalCouples,
      icon: Heart,
      sub: 'Ikatan pernikahan',
      onClick: () => onNavigate('relationships'),
    },
    {
      label: 'Total Anak',
      value: stats.totalChildren,
      icon: GitFork,
      sub: 'Tautan orang tua',
      onClick: () => onOpenMembersWithFilter({ onlyChildren: true }),
    },
    {
      label: 'Masih Hidup',
      value: stats.totalAlive,
      icon: UserCheck,
      sub: 'Generasi kini',
      onClick: () => onOpenMembersWithFilter({ status: 'alive' }),
    },
    {
      label: 'Telah Meninggal',
      value: stats.totalDeceased,
      icon: UserMinus,
      sub: 'Dalam kenangan',
      onClick: () => onOpenMembersWithFilter({ status: 'deceased' }),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Summary Strip */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E4DFD5] bg-white p-6 dark:border-[#24362C] dark:bg-[#15201A] md:flex-row md:items-center">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold tracking-wide text-[#7A5C43] dark:text-[#D1AA89]">
              Pustaka Keluarga Lintas Generasi
            </p>
            {activeFamily?.head_name && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF7F0] px-2 py-0.5 text-[11px] font-medium text-[#1B3B2B] border border-[#E4DFD5] dark:bg-[#1E2E25] dark:border-[#2C4034] dark:text-[#9EDBBA]">
                <Crown className="h-3 w-3 text-[#7A5C43] dark:text-[#D1AA89]" />
                Kepala Keluarga: {activeFamily.head_name}
              </span>
            )}
          </div>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] text-balance">
            {settings?.family_name || activeFamily?.name || 'Silsilah Keluarga Besar'}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#526058] dark:text-[#9CB0A4]">
            {settings?.description ||
              activeFamily?.description ||
              'Kelola profil anggota, garis keturunan, pasangan, galeri foto, dan timeline sejarah keluarga dalam satu bagan interaktif.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tree')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#132B1F] dark:bg-[#2E5D46] dark:hover:bg-[#387054]"
          >
            <TreePine className="h-4 w-4" />
            <span>Buka Family Tree</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={onAddMember}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-4 py-2.5 text-sm font-medium text-[#1B3B2B] hover:bg-[#F0EAD9] dark:border-[#2F4237] dark:bg-[#1A2720] dark:text-[#DCE8E1] dark:hover:bg-[#24362C]"
            >
              <span>Tambah Anggota</span>
            </button>
          )}
        </div>
      </section>

      {/* 8 Clickable KPI Stat Cards */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="group flex flex-col justify-between rounded-xl border border-[#E4DFD5] bg-white p-4 text-left transition-colors hover:border-[#1B3B2B] dark:border-[#24362C] dark:bg-[#15201A] dark:hover:border-[#4D8A6B]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#526058] dark:text-[#9CB0A4]">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-[#7A5C43] opacity-80 group-hover:text-[#1B3B2B] dark:text-[#D1AA89] dark:group-hover:text-[#7AC49A]" />
              </div>
              <p className="mt-3 font-serif text-3xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE] tabular-nums">
                {loading ? '—' : card.value}
              </p>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#6D7B72] dark:text-[#82978B]">
                <span>{card.sub}</span>
                <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            </button>
          );
        })}
      </section>

      {/* Middle Row: Generation Distribution Chart + Structure Summary */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 lg:col-span-2 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                Sebaran Anggota per Generasi
              </h3>
              <p className="mt-0.5 text-xs text-[#6D7B72] dark:text-[#92A69B]">
                Dihitung otomatis dari relasi orang tua dan anak di database
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('generations')}
              className="text-xs font-medium text-[#1B3B2B] hover:underline dark:text-[#7AC49A]"
            >
              {canEdit ? 'Kelola Generasi' : 'Lihat Generasi'}
            </button>
          </div>

          <div className="mt-4 h-64 w-full min-w-0">
            {generationChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#E4DFD5] bg-[#FAF7F0] text-xs text-[#6D7B72] dark:border-[#2A3D32] dark:bg-[#101914] dark:text-[#92A69B]">
                Belum ada data anggota dengan relasi generasi pada pohon keluarga ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={256} minWidth={0}>
                <BarChart
                  data={generationChartData}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#26372E' : '#EAE5DC'}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: isDark ? '#A2B6AB' : '#49574F' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: isDark ? '#A2B6AB' : '#49574F' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: `1px solid ${isDark ? '#2B3D33' : '#DCD5C9'}`,
                      backgroundColor: isDark ? '#15201A' : '#FFFFFF',
                      color: isDark ? '#ECF1EE' : '#1A241E',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="Laki"
                    name="Laki-laki"
                    fill={isDark ? '#3B8662' : '#1B3B2B'}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Perempuan"
                    name="Perempuan"
                    fill={isDark ? '#B98D68' : '#7A5C43'}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Oldest & Latest Generations Summary */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E4DFD5] bg-white p-5 space-y-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div>
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Ringkasan Struktur Generasi
            </h3>
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#7A5C43] dark:text-[#D1AA89]">
                  Generasi Tertua {oldestGen ? `· ${getGenerationLabel(oldestGen, customLabels)}` : ''}
                </p>
                {oldestGenMembers.length === 0 ? (
                  <p className="mt-1 text-xs text-[#7A877F] dark:text-[#82978B]">Belum ada data</p>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {oldestGenMembers.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOpenMemberDetail(m.id)}
                        className="flex w-full items-center justify-between rounded-lg border border-[#EAE5DC] bg-[#FAF7F0] px-3 py-1.5 text-left text-xs hover:border-[#1B3B2B] dark:border-[#283B31] dark:bg-[#1A2720] dark:hover:border-[#4D8A6B]"
                      >
                        <span className="truncate font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                          {m.full_name}
                        </span>
                        <LifeStatusBadge isAlive={m.is_alive} compact className="shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-[#ECE7DD] pt-4 dark:border-[#24362C]">
                <p className="text-xs font-semibold text-[#1B3B2B] dark:text-[#7AC49A]">
                  Generasi Terbaru {latestGen ? `· ${getGenerationLabel(latestGen, customLabels)}` : ''}
                </p>
                {latestGenMembers.length === 0 ? (
                  <p className="mt-1 text-xs text-[#7A877F] dark:text-[#82978B]">Belum ada data</p>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {latestGenMembers.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOpenMemberDetail(m.id)}
                        className="flex w-full items-center justify-between rounded-lg border border-[#EAE5DC] bg-[#FAF7F0] px-3 py-1.5 text-left text-xs hover:border-[#1B3B2B] dark:border-[#283B31] dark:bg-[#1A2720] dark:hover:border-[#4D8A6B]"
                      >
                        <span className="truncate font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                          {m.full_name}
                        </span>
                        <span className="shrink-0 text-[#6D7B72] dark:text-[#92A69B] tabular-nums">
                          {calculateAge(m.birth_date, m.death_date, m.is_alive) !== null
                            ? `${calculateAge(m.birth_date, m.death_date, m.is_alive)} thn`
                            : '—'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Row: Recent Members, Birthdays, Activity Log */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Recent Members */}
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Anggota Terbaru
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="text-xs font-medium text-[#1B3B2B] hover:underline dark:text-[#7AC49A]"
            >
              Semua Anggota
            </button>
          </div>

          {recentMembers.length === 0 ? (
            <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
              Belum ada anggota keluarga tercatat.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#EFEBE3] dark:divide-[#24362C]">
              {recentMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenMemberDetail(m.id)}
                    className="flex items-center gap-3 min-w-0 text-left hover:opacity-80"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#1B3B2B] text-xs font-semibold text-white dark:bg-[#2E5D46]">
                      {isSafeHttpUrl(m.photo_url) ? (
                        <img
                          src={m.photo_url!}
                          alt={m.full_name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(m.full_name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                        {m.full_name}
                      </p>
                      <p className="truncate text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                        {genderLabel(m.gender)} ·{' '}
                        {getGenerationLabel(graph.generations.get(m.id), customLabels)}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFocusMemberOnTree(m.id)}
                    className="shrink-0 rounded-lg border border-[#DCD5C9] px-2.5 py-1 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#9EDBBA] dark:hover:bg-[#1E2E25]"
                  >
                    Tree
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Birthdays */}
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Ulang Tahun (30 Hari Ke Depan)
            </h3>
            <Cake className="h-4 w-4 text-[#7A5C43] dark:text-[#D1AA89]" />
          </div>

          {birthdayMembers.length === 0 ? (
            <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
              Tidak ada anggota yang berulang tahun dalam 30 hari mendatang.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#EFEBE3] dark:divide-[#24362C]">
              {birthdayMembers.map(({ member, isToday, daysUntil }) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onOpenMemberDetail(member.id)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:opacity-80"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {member.full_name}
                    </p>
                    <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B] tabular-nums">
                      {formatDateId(member.birth_date)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold tabular-nums ${
                      isToday
                        ? 'text-[#1B3B2B] dark:text-[#7AC49A]'
                        : 'text-[#7A5C43] dark:text-[#D1AA89]'
                    }`}
                  >
                    {isToday ? 'Hari Ini' : `${daysUntil} hari lagi`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Activity History */}
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Riwayat Aktivitas Data
            </h3>
            <History className="h-4 w-4 text-[#6D7B72] dark:text-[#92A69B]" />
          </div>

          {activityLogs.length === 0 ? (
            <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
              Aktivitas penambahan atau perubahan data akan tercatat otomatis di sini.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#EFEBE3] dark:divide-[#24362C]">
              {activityLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5">
                  <p className="text-xs font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                    {log.description}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#6D7B72] dark:text-[#92A69B] tabular-nums">
                    {new Date(log.created_at).toLocaleString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
