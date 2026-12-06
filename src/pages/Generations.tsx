import { Edit3, GitFork, Layers, Loader2, Lock, Plus, Save, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { LifeStatusBadge, MaritalStatusBadge } from '../components/common/StatusBadge';
import { deleteFamilyGeneration, upsertFamilyGeneration } from '../services/familyService';
import type { FamilyGeneration, FamilyMember, FamilySettings } from '../types/family';
import { getInitials, getYearFromDate, isSafeHttpUrl } from '../utils/formatters';
import { getGenerationLabel, getMemberMaritalStatusKey, type KinshipGraph } from '../utils/kinship';

interface GenerationsProps {
  familyId: string | null;
  canEdit: boolean;
  members: FamilyMember[];
  generations: FamilyGeneration[];
  settings: FamilySettings | null;
  graph: KinshipGraph;
  onOpenMemberDetail: (memberId: string) => void;
  onFocusOnTree: (memberId: string) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function Generations({
  familyId,
  canEdit,
  members,
  generations,
  settings,
  graph,
  onOpenMemberDetail,
  onFocusOnTree,
  onDataChanged,
  onNotify,
}: GenerationsProps) {
  const [showManager, setShowManager] = useState(false);
  const [genNumber, setGenNumber] = useState<string>('1');
  const [genLabel, setGenLabel] = useState<string>('');
  const [genDesc, setGenDesc] = useState<string>('');
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const generationMetaMap = useMemo(() => {
    const map = new Map<number, FamilyGeneration>();
    for (const g of generations) {
      map.set(g.generation_number, g);
    }
    return map;
  }, [generations]);

  const { grouped, unassigned } = useMemo(() => {
    const byGen = new Map<number, FamilyMember[]>();
    const noGen: FamilyMember[] = [];

    for (const m of members) {
      const g = graph.generations.get(m.id);
      if (typeof g === 'number') {
        if (!byGen.has(g)) byGen.set(g, []);
        byGen.get(g)!.push(m);
      } else {
        noGen.push(m);
      }
    }

    // Pastikan generasi yang sudah dibuat di family_generations tetap terlihat
    for (const cfg of generations) {
      if (!byGen.has(cfg.generation_number)) {
        byGen.set(cfg.generation_number, []);
      }
    }

    const sortedGroups = Array.from(byGen.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([gen, list]) => {
        const cfg = generationMetaMap.get(gen);
        return {
          gen,
          label: cfg?.label || getGenerationLabel(gen, settings?.generation_labels),
          description: cfg?.description || null,
          members: list.sort((a, b) =>
            (a.birth_date || '9999').localeCompare(b.birth_date || '9999')
          ),
        };
      });

    return { grouped: sortedGroups, unassigned: noGen };
  }, [members, graph.generations, generations, generationMetaMap, settings?.generation_labels]);

  const handleSaveGeneration = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    const num = Number.parseInt(genNumber, 10);
    if (!Number.isInteger(num) || num < 1) {
      onNotify('error', 'Nomor generasi harus berupa angka minimal 1.');
      return;
    }
    if (!genLabel.trim()) {
      onNotify('error', 'Nama atau label generasi wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await upsertFamilyGeneration({
        familyId,
        generationNumber: num,
        label: genLabel.trim(),
        description: genDesc.trim() || null,
      });
      setEditingRowId(null);
      setGenLabel('');
      setGenDesc('');
      setGenNumber(String(Math.max(1, generations.length + 1)));
      onDataChanged();
      onNotify('success', `Struktur Generasi ${num} berhasil disimpan.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan struktur generasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Struktur Generasi Keluarga
          </h2>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            Urutan generasi dihitung otomatis dari relasi orang tua dan anak serta disusun mengikuti struktur generasi keluarga ini.
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            onClick={() => setShowManager((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#9EDBBA] dark:hover:bg-[#22342B]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>{showManager ? 'Tutup Pengelola Generasi' : 'Kelola Struktur Generasi'}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DFD5] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#526058] dark:border-[#2B3D33] dark:bg-[#18261F] dark:text-[#9CB0A4]">
            <Lock className="h-3.5 w-3.5 text-[#7A5C43] dark:text-[#D1AA89]" />
            <span>Mode Lihat</span>
          </span>
        )}
      </div>

      {canEdit && showManager && (
        <div className="space-y-4 rounded-xl border border-[#DCD5C9] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
          <div>
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              {editingRowId ? 'Ubah Struktur Generasi' : 'Tambah / Atur Tingkat Generasi'}
            </h3>
            <p className="mt-0.5 text-xs text-[#6D7B72] dark:text-[#92A69B]">
              Tambah generasi baru (misalnya Generasi 7 atau 8), ubah nama tingkat keturunan, atau hapus generasi yang tidak terpakai.
            </p>
          </div>

          <form
            onSubmit={handleSaveGeneration}
            className="grid grid-cols-1 gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7F0] p-4 sm:grid-cols-6 dark:border-[#283B31] dark:bg-[#1A2720]"
          >
            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Generasi Ke- *
              </label>
              <input
                type="number"
                min={1}
                max={30}
                required
                value={genNumber}
                onChange={(e) => setGenNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] tabular-nums focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Label Generasi *
              </label>
              <input
                type="text"
                required
                value={genLabel}
                onChange={(e) => setGenLabel(e.target.value)}
                placeholder="Contoh: Buyut / Leluhur"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Keterangan (Opsional)
              </label>
              <input
                type="text"
                value={genDesc}
                onChange={(e) => setGenDesc(e.target.value)}
                placeholder="Catatan singkat tingkat keturunan"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1B3B2B] px-3 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : editingRowId ? (
                  <Save className="h-3.5 w-3.5" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>{editingRowId ? 'Simpan' : 'Tambah / Atur'}</span>
              </button>
            </div>
          </form>

          {generations.length > 0 && (
            <div className="divide-y divide-[#EFEBE3] dark:divide-[#24362C]">
              {generations.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                      Generasi {g.generation_number} · {g.label}
                    </p>
                    {g.description && (
                      <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                        {g.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRowId(g.id);
                        setGenNumber(String(g.generation_number));
                        setGenLabel(g.label);
                        setGenDesc(g.description || '');
                      }}
                      className="rounded-lg border border-[#DCD5C9] p-1.5 text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2E25]"
                      title="Edit generasi"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {familyId && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteFamilyGeneration(g.id, familyId, g.label);
                            onNotify('success', `Generasi ${g.generation_number} dihapus.`);
                            onDataChanged();
                          } catch (err) {
                            onNotify(
                              'error',
                              err instanceof Error ? err.message : 'Gagal menghapus generasi.'
                            );
                          }
                        }}
                        className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
                        title="Hapus generasi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {grouped.length === 0 && unassigned.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white py-14 text-center dark:border-[#2B3D33] dark:bg-[#15201A]">
          <Layers className="h-8 w-8 text-[#96A29B] dark:text-[#688072]" />
          <p className="mt-3 font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Belum Ada Data Generasi
          </p>
          <p className="mt-1 text-xs text-[#6D7B72] dark:text-[#92A69B]">
            Tambahkan anggota dan hubungkan orang tua-anak untuk melihat susunan generasi.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <section
              key={group.gen}
              className="rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]"
            >
              <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                    Generasi {group.gen} · {group.label}
                  </h3>
                  {group.description && (
                    <p className="text-xs text-[#6D7B72] dark:text-[#92A69B]">
                      {group.description}
                    </p>
                  )}
                </div>
                <span className="text-xs font-medium text-[#6D7B72] dark:text-[#92A69B] tabular-nums">
                  {group.members.length} anggota
                </span>
              </div>

              {group.members.length === 0 ? (
                <p className="mt-4 text-xs text-[#7A877F] dark:text-[#82978B]">
                  Belum ada anggota pada tingkat generasi ini.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FCFBF8] p-3 dark:border-[#283B31] dark:bg-[#1A2720]"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenMemberDetail(m.id)}
                        className="flex items-center gap-3 min-w-0 text-left hover:opacity-80"
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg text-xs font-semibold text-white ${
                            !m.is_alive
                              ? 'bg-[#6F6B64]'
                              : m.gender === 'female'
                              ? 'bg-[#7A5C43]'
                              : 'bg-[#1B3B2B]'
                          }`}
                        >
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
                          <p className="truncate text-sm font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                            {m.full_name}
                          </p>
                          <p className="truncate text-[11px] text-[#6D7B72] dark:text-[#92A69B] tabular-nums">
                            Lahir {getYearFromDate(m.birth_date) || '—'}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            <LifeStatusBadge isAlive={m.is_alive} compact />
                            <MaritalStatusBadge
                              status={getMemberMaritalStatusKey(m.id, graph)}
                              compact
                            />
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onFocusOnTree(m.id)}
                        title="Fokus di Family Tree"
                        className="shrink-0 rounded-lg border border-[#DCD5C9] bg-white p-1.5 text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#15201A] dark:text-[#9EDBBA] dark:hover:bg-[#22342B]"
                      >
                        <GitFork className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}

          {unassigned.length > 0 && (
            <section className="rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]">
              <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3 dark:border-[#24362C]">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#7A5C43] dark:text-[#D1AA89]">
                    Cabang Belum Terhubung ke Garis Keturunan
                  </h3>
                  <p className="text-xs text-[#6D7B72] dark:text-[#92A69B]">
                    Anggota ini belum memiliki relasi orang tua, anak, atau pasangan yang terhubung.
                  </p>
                </div>
                <span className="text-xs font-medium text-[#6D7B72] dark:text-[#92A69B] tabular-nums">
                  {unassigned.length} anggota
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {unassigned.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7F0] p-3 dark:border-[#283B31] dark:bg-[#1A2720]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenMemberDetail(m.id)}
                      className="min-w-0 text-left hover:underline"
                    >
                      <p className="truncate text-sm font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                        {m.full_name}
                      </p>
                      <p className="text-[11px] text-[#6D7B72] dark:text-[#92A69B]">
                        Klik untuk detail & relasi
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFocusOnTree(m.id)}
                      className="shrink-0 rounded-lg border border-[#DCD5C9] bg-white p-1.5 text-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#15201A] dark:text-[#9EDBBA]"
                    >
                      <GitFork className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
