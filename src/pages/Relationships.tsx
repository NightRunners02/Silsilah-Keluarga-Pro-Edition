import { Heart, Link2, Loader2, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  createFamilyMarriage,
  createFamilyRelationship,
  deleteFamilyMarriage,
  deleteFamilyRelationship,
  updateFamilyMarriage,
} from '../services/relationshipService';
import type {
  FamilyMarriage,
  FamilyMember,
  FamilyRelationship,
  MarriageStatus,
  RelationshipType,
} from '../types/family';
import { formatDateId, marriageStatusLabel } from '../utils/formatters';
import type { KinshipGraph } from '../utils/kinship';

interface RelationshipsProps {
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  marriages: FamilyMarriage[];
  graph: KinshipGraph;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const REL_LABELS: Record<RelationshipType, string> = {
  father: 'Ayah dari',
  mother: 'Ibu dari',
  parent: 'Orang Tua dari',
  child: 'Anak dari',
  adoptive_parent: 'Orang Tua Angkat dari',
  adopted_child: 'Anak Angkat dari',
  guardian: 'Wali dari',
  sibling: 'Saudara Kandung dari',
  husband: 'Suami dari',
  wife: 'Istri dari',
  spouse: 'Pasangan dari',
};

export function Relationships({
  members,
  relationships,
  marriages,
  graph,
  onDataChanged,
  onNotify,
}: RelationshipsProps) {
  // Relationship form
  const [personId, setPersonId] = useState('');
  const [relType, setRelType] = useState<RelationshipType>('father');
  const [relatedPersonId, setRelatedPersonId] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [savingRel, setSavingRel] = useState(false);

  // Marriage form
  const [p1Id, setP1Id] = useState('');
  const [p2Id, setP2Id] = useState('');
  const [marriageDate, setMarriageDate] = useState('');
  const [divorceDate, setDivorceDate] = useState('');
  const [marriageStatus, setMarriageStatus] = useState<MarriageStatus>('married');
  const [marriageNotes, setMarriageNotes] = useState('');
  const [savingMarriage, setSavingMarriage] = useState(false);

  const handleAddRelationship = async (e: FormEvent) => {
    e.preventDefault();
    if (!personId || !relatedPersonId) {
      onNotify('error', 'Pilih kedua anggota keluarga terlebih dahulu.');
      return;
    }
    setSavingRel(true);
    try {
      await createFamilyRelationship(
        personId,
        relatedPersonId,
        relType,
        relNotes.trim() || null,
        graph
      );
      setRelNotes('');
      onNotify('success', 'Relasi keluarga berhasil disimpan.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambahkan relasi.');
    } finally {
      setSavingRel(false);
    }
  };

  const handleAddMarriage = async (e: FormEvent) => {
    e.preventDefault();
    if (!p1Id || !p2Id) {
      onNotify('error', 'Pilih kedua pasangan terlebih dahulu.');
      return;
    }
    if (marriageDate && divorceDate && divorceDate < marriageDate) {
      onNotify('error', 'Tanggal perceraian tidak boleh lebih awal dari tanggal pernikahan.');
      return;
    }
    setSavingMarriage(true);
    try {
      await createFamilyMarriage(
        {
          person_one_id: p1Id,
          person_two_id: p2Id,
          marriage_date: marriageDate || null,
          divorce_date: divorceDate || null,
          marriage_status: marriageStatus,
          notes: marriageNotes.trim() || null,
        },
        graph
      );
      setMarriageDate('');
      setDivorceDate('');
      setMarriageNotes('');
      onNotify('success', 'Catatan pernikahan berhasil disimpan.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan pernikahan.');
    } finally {
      setSavingMarriage(false);
    }
  };

  const handleToggleMarriageStatus = async (m: FamilyMarriage, nextStatus: MarriageStatus) => {
    try {
      await updateFamilyMarriage(m.id, { marriage_status: nextStatus });
      onNotify('success', 'Status pernikahan diperbarui.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  };

  const getName = (id: string) => graph.membersMap.get(id)?.full_name || 'Anggota Dihapus';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">
          Manajemen Hubungan & Pernikahan Keluarga
        </h2>
        <p className="text-xs text-[#526058]">
          Hubungkan orang tua, anak, orang tua angkat, wali, saudara, dan riwayat pernikahan. Sistem otomatis mencegah relasi duplikat dan siklus keturunan melingkar.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form Relasi Orang Tua / Anak / Wali */}
        <form
          onSubmit={handleAddRelationship}
          className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#1B3B2B]" />
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
              Tambah Hubungan Keluarga
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#49574F]">Anggota Pertama</label>
              <select
                required
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
              >
                <option value="">Pilih anggota...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#49574F]">Adalah</label>
              <select
                value={relType}
                onChange={(e) => setRelType(e.target.value as RelationshipType)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
              >
                <option value="father">Ayah dari</option>
                <option value="mother">Ibu dari</option>
                <option value="parent">Orang Tua dari</option>
                <option value="adoptive_parent">Orang Tua Angkat dari</option>
                <option value="guardian">Wali dari</option>
                <option value="sibling">Saudara Kandung dari</option>
                <option value="child">Anak dari</option>
                <option value="adopted_child">Anak Angkat dari</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#49574F]">Anggota Kedua</label>
              <select
                required
                value={relatedPersonId}
                onChange={(e) => setRelatedPersonId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
              >
                <option value="">Pilih anggota...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#49574F]">
              Catatan Relasi (Opsional)
            </label>
            <input
              type="text"
              value={relNotes}
              onChange={(e) => setRelNotes(e.target.value)}
              placeholder="Contoh: Anak sulung, wali sejak 2010"
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingRel || members.length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50"
          >
            {savingRel ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>Simpan Hubungan</span>
          </button>
        </form>

        {/* Form Riwayat Pernikahan */}
        <form
          onSubmit={handleAddMarriage}
          className="space-y-4 rounded-xl border border-[#E4DFD5] bg-white p-5"
        >
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-[#7A5C43]" />
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
              Catat Pernikahan / Pasangan
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#49574F]">Pasangan 1</label>
              <select
                required
                value={p1Id}
                onChange={(e) => setP1Id(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
              >
                <option value="">Pilih anggota...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#49574F]">Pasangan 2</label>
              <select
                required
                value={p2Id}
                onChange={(e) => setP2Id(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
              >
                <option value="">Pilih anggota...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#49574F]">Tanggal Nikah</label>
              <input
                type="date"
                value={marriageDate}
                onChange={(e) => setMarriageDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs tabular-nums focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#49574F]">Status</label>
              <select
                value={marriageStatus}
                onChange={(e) => setMarriageStatus(e.target.value as MarriageStatus)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
              >
                <option value="married">Menikah</option>
                <option value="divorced">Bercerai</option>
                <option value="widowed">Cerai Mati</option>
                <option value="separated">Berpisah</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#49574F]">
                Tanggal Cerai (Jika ada)
              </label>
              <input
                type="date"
                value={divorceDate}
                onChange={(e) => setDivorceDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs tabular-nums focus:border-[#1B3B2B] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#49574F]">
              Catatan Pernikahan (Opsional)
            </label>
            <input
              type="text"
              value={marriageNotes}
              onChange={(e) => setMarriageNotes(e.target.value)}
              placeholder="Contoh: Akad di Yogyakarta"
              className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingMarriage || members.length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A5C43] px-4 py-2 text-xs font-medium text-white hover:bg-[#624833] disabled:opacity-50"
          >
            {savingMarriage ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>Simpan Pernikahan</span>
          </button>
        </form>
      </div>

      {/* Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5">
          <h3 className="font-serif text-base font-semibold text-[#1B3B2B] tabular-nums">
            Daftar Hubungan Terdaftar ({relationships.length})
          </h3>
          {relationships.length === 0 ? (
            <p className="mt-3 text-xs text-[#7A877F]">Belum ada hubungan tercatat.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#EFEBE3]">
              {relationships.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="text-[#1A241E]">
                      <strong>{getName(r.person_id)}</strong>{' '}
                      <span className="text-[#7A5C43]">
                        {REL_LABELS[r.relationship_type] || r.relationship_type}
                      </span>{' '}
                      <strong>{getName(r.related_person_id)}</strong>
                    </p>
                    {r.notes && <p className="mt-0.5 text-[11px] text-[#6D7B72]">{r.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteFamilyRelationship(r.id);
                        onNotify('success', 'Relasi berhasil dihapus.');
                        onDataChanged();
                      } catch (err) {
                        onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
                      }
                    }}
                    className="rounded-lg p-1.5 text-red-700 hover:bg-red-50"
                    title="Hapus relasi"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5">
          <h3 className="font-serif text-base font-semibold text-[#1B3B2B] tabular-nums">
            Riwayat Pernikahan ({marriages.length})
          </h3>
          {marriages.length === 0 ? (
            <p className="mt-3 text-xs text-[#7A877F]">Belum ada catatan pernikahan.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#EFEBE3]">
              {marriages.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#1A241E]">
                      {getName(m.person_one_id)} & {getName(m.person_two_id)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6D7B72] tabular-nums">
                      {marriageStatusLabel(m.marriage_status)}
                      {m.marriage_date ? ` · Nikah: ${formatDateId(m.marriage_date)}` : ''}
                      {m.divorce_date ? ` · Cerai: ${formatDateId(m.divorce_date)}` : ''}
                    </p>
                    {m.notes && <p className="mt-0.5 text-[11px] text-[#6D7B72]">{m.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={m.marriage_status}
                      onChange={(e) =>
                        handleToggleMarriageStatus(m, e.target.value as MarriageStatus)
                      }
                      className="rounded-lg border border-[#DCD5C9] bg-white px-2 py-1 text-[11px]"
                    >
                      <option value="married">Menikah</option>
                      <option value="divorced">Bercerai</option>
                      <option value="widowed">Cerai Mati</option>
                      <option value="separated">Berpisah</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteFamilyMarriage(m.id);
                          onNotify('success', 'Catatan pernikahan dihapus.');
                          onDataChanged();
                        } catch (err) {
                          onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus.');
                        }
                      }}
                      className="rounded-lg p-1.5 text-red-700 hover:bg-red-50"
                      title="Hapus catatan pernikahan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
