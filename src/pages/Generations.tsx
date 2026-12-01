import { Edit3, GitFork, Layers, Loader2, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { updateFamilySettings } from '../services/familyService';
import type { FamilyMember, FamilySettings } from '../types/family';
import { getInitials, getYearFromDate, isSafeHttpUrl } from '../utils/formatters';
import { DEFAULT_GENERATION_LABELS, getGenerationLabel, type KinshipGraph } from '../utils/kinship';

interface GenerationsProps {
  members: FamilyMember[];
  settings: FamilySettings | null;
  graph: KinshipGraph;
  onOpenMemberDetail: (memberId: string) => void;
  onFocusOnTree: (memberId: string) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function Generations({
  members,
  settings,
  graph,
  onOpenMemberDetail,
  onFocusOnTree,
  onDataChanged,
  onNotify,
}: GenerationsProps) {
  const [editingLabels, setEditingLabels] = useState(false);
  const [labelsDraft, setLabelsDraft] = useState<Record<string, string>>(DEFAULT_GENERATION_LABELS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLabelsDraft({
      ...DEFAULT_GENERATION_LABELS,
      ...(settings?.generation_labels || {}),
    });
  }, [settings]);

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

    const sortedGroups = Array.from(byGen.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([gen, list]) => ({
        gen,
        label: getGenerationLabel(gen, settings?.generation_labels),
        members: list.sort((a, b) =>
          (a.birth_date || '9999').localeCompare(b.birth_date || '9999')
        ),
      }));

    return { grouped: sortedGroups, unassigned: noGen };
  }, [members, graph.generations, settings?.generation_labels]);

  const handleSaveLabels = async () => {
    setSaving(true);
    try {
      await updateFamilySettings(settings?.id || null, {
        family_name: settings?.family_name || 'Silsilah Keluarga Besar',
        generation_labels: labelsDraft,
      });
      setEditingLabels(false);
      onDataChanged();
      onNotify('success', 'Label generasi berhasil disimpan.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan label generasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">
            Struktur Generasi Keluarga
          </h2>
          <p className="text-xs text-[#526058]">
            Urutan generasi dihitung otomatis dari relasi orang tua dan anak. Cabang yang belum terhubung tetap ditampilkan terpisah tanpa memaksakan generasi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditingLabels((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6]"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>{editingLabels ? 'Tutup Editor Label' : 'Sesuaikan Label Generasi'}</span>
        </button>
      </div>

      {editingLabels && (
        <div className="rounded-xl border border-[#DCD5C9] bg-white p-5 space-y-4">
          <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
            Penyesuaian Label Generasi
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:grid-cols-6">
            {['1', '2', '3', '4', '5', '6'].map((num) => (
              <div key={num}>
                <label className="block text-xs font-medium text-[#526058]">
                  Generasi {num}
                </label>
                <input
                  type="text"
                  value={labelsDraft[num] || ''}
                  onChange={(e) =>
                    setLabelsDraft((prev) => ({ ...prev, [num]: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-1.5 text-xs focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveLabels}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Simpan Label</span>
            </button>
          </div>
        </div>
      )}

      {grouped.length === 0 && unassigned.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white py-14 text-center">
          <Layers className="h-8 w-8 text-[#96A29B]" />
          <p className="mt-3 font-serif text-base font-semibold text-[#1B3B2B]">
            Belum Ada Data Generasi
          </p>
          <p className="mt-1 text-xs text-[#6D7B72]">
            Tambahkan anggota dan hubungkan orang tua-anak untuk melihat susunan generasi.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <section
              key={group.gen}
              className="rounded-xl border border-[#E4DFD5] bg-white p-5"
            >
              <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3">
                <h3 className="font-serif text-lg font-semibold text-[#1B3B2B]">
                  {group.label}
                </h3>
                <span className="text-xs font-medium text-[#6D7B72] tabular-nums">
                  {group.members.length} anggota
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FCFBF8] p-3"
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
                        <p className="truncate text-sm font-semibold text-[#1A241E]">
                          {m.full_name}
                        </p>
                        <p className="truncate text-[11px] text-[#6D7B72] tabular-nums">
                          {getYearFromDate(m.birth_date) || '—'} ·{' '}
                          {m.is_alive ? 'Hidup' : 'Meninggal'}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFocusOnTree(m.id)}
                      title="Fokus di Family Tree"
                      className="shrink-0 rounded-lg border border-[#DCD5C9] bg-white p-1.5 text-[#1B3B2B] hover:bg-[#F3EFE6]"
                    >
                      <GitFork className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {unassigned.length > 0 && (
            <section className="rounded-xl border border-[#E4DFD5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#EFEBE3] pb-3">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#7A5C43]">
                    Cabang Belum Terhubung ke Garis Keturunan
                  </h3>
                  <p className="text-xs text-[#6D7B72]">
                    Anggota ini belum memiliki relasi orang tua, anak, atau pasangan yang terhubung.
                  </p>
                </div>
                <span className="text-xs font-medium text-[#6D7B72] tabular-nums">
                  {unassigned.length} anggota
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {unassigned.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7F0] p-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenMemberDetail(m.id)}
                      className="min-w-0 text-left hover:underline"
                    >
                      <p className="truncate text-sm font-semibold text-[#1A241E]">
                        {m.full_name}
                      </p>
                      <p className="text-[11px] text-[#6D7B72]">Klik untuk detail & relasi</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFocusOnTree(m.id)}
                      className="shrink-0 rounded-lg border border-[#DCD5C9] bg-white p-1.5 text-[#1B3B2B]"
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
