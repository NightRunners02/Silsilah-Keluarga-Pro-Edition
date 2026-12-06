import { CalendarClock, Edit3, Loader2, MapPin, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  createFamilyEvent,
  deleteFamilyEvent,
  updateFamilyEvent,
} from '../services/galleryService';
import type { EventType, FamilyEvent, FamilyMember } from '../types/family';
import { eventTypeLabel, formatDateId, getYearFromDate } from '../utils/formatters';

interface TimelineProps {
  familyId: string | null;
  canEdit: boolean;
  members: FamilyMember[];
  events: FamilyEvent[];
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function Timeline({
  familyId,
  canEdit,
  members,
  events,
  onDataChanged,
  onNotify,
}: TimelineProps) {
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');

  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<FamilyEvent | null>(null);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventType, setEventType] = useState<EventType>('reunion');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const ev of events) {
      const y = getYearFromDate(ev.event_date);
      if (y) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (memberFilter !== 'all' && !(ev.member_ids || []).includes(memberFilter)) {
        return false;
      }
      if (yearFilter !== 'all' && getYearFromDate(ev.event_date) !== yearFilter) {
        return false;
      }
      return true;
    });
  }, [events, memberFilter, yearFilter]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setTitle('');
    setEventDate('');
    setEventType('reunion');
    setLocation('');
    setDescription('');
    setSelectedMemberIds([]);
    setShowModal(true);
  };

  const openEditModal = (ev: FamilyEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setEventDate(ev.event_date);
    setEventType(ev.event_type);
    setLocation(ev.location || '');
    setDescription(ev.description || '');
    setSelectedMemberIds(ev.member_ids || []);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !familyId) return;
    if (!title.trim() || !eventDate) {
      onNotify('error', 'Judul dan tanggal peristiwa wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        event_date: eventDate,
        event_type: eventType,
        location: location.trim() || null,
        member_ids: selectedMemberIds,
      };
      if (editingEvent) {
        await updateFamilyEvent(editingEvent.id, familyId, payload);
        onNotify('success', 'Peristiwa sejarah berhasil diperbarui.');
      } else {
        await createFamilyEvent(familyId, payload);
        onNotify('success', 'Peristiwa sejarah ditambahkan ke timeline.');
      }
      setShowModal(false);
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan peristiwa.');
    } finally {
      setSaving(false);
    }
  };

  const toggleMember = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Timeline & Sejarah Keluarga
          </h2>
          <p className="text-xs text-[#526058] dark:text-[#9CB0A4]">
            Catatan kronologis kelahiran, pernikahan, pendidikan, karier, kepindahan, hingga reuni keluarga besar.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] dark:bg-[#2E5D46]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Peristiwa</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E4DFD5] bg-white p-3.5 dark:border-[#24362C] dark:bg-[#15201A]">
        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
          className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs text-[#1A241E] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
        >
          <option value="all">Semua Anggota Keluarga</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name}
            </option>
          ))}
        </select>

        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs text-[#1A241E] tabular-nums dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
        >
          <option value="all">Semua Tahun</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              Tahun {y}
            </option>
          ))}
        </select>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white py-14 text-center dark:border-[#2B3D33] dark:bg-[#15201A]">
          <CalendarClock className="h-8 w-8 text-[#96A29B] dark:text-[#688072]" />
          <p className="mt-3 font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Belum Ada Peristiwa Tercatat
          </p>
          <p className="mt-1 text-xs text-[#6D7B72] dark:text-[#92A69B]">
            {canEdit
              ? 'Tambahkan momen penting keluarga agar generasi berikutnya dapat membaca jejak sejarahnya.'
              : 'Belum ada catatan peristiwa untuk filter yang dipilih.'}
          </p>
        </div>
      ) : (
        <div className="relative ml-3 space-y-4 border-l border-[#D5CEC2] pl-6 dark:border-[#2D4035]">
          {filteredEvents.map((ev) => {
            const linkedMembers = (ev.member_ids || [])
              .map((id) => members.find((m) => m.id === id)?.full_name)
              .filter(Boolean);
            return (
              <div
                key={ev.id}
                className="relative rounded-xl border border-[#E4DFD5] bg-white p-5 dark:border-[#24362C] dark:bg-[#15201A]"
              >
                <span className="absolute -left-[31px] top-6 h-3 w-3 rounded-full border-2 border-[#F8F6F1] bg-[#1B3B2B] dark:border-[#0F1713] dark:bg-[#4E9672]" />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#7A5C43] dark:text-[#D1AA89] tabular-nums">
                      {formatDateId(ev.event_date)} · {eventTypeLabel(ev.event_type)}
                    </p>
                    <h3 className="mt-1 font-serif text-lg font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                      {ev.title}
                    </h3>
                  </div>

                  {canEdit && familyId && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="rounded-lg border border-[#DCD5C9] p-1.5 text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#D5E1DA] dark:hover:bg-[#1E2E25]"
                        title="Edit peristiwa"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteFamilyEvent(ev.id, familyId, ev.title);
                            onNotify('success', 'Peristiwa dihapus.');
                            onDataChanged();
                          } catch (err) {
                            onNotify(
                              'error',
                              err instanceof Error ? err.message : 'Gagal menghapus peristiwa.'
                            );
                          }
                        }}
                        className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
                        title="Hapus peristiwa"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {ev.location && (
                  <p className="mt-2 inline-flex items-center gap-1 text-xs text-[#526058] dark:text-[#9CB0A4]">
                    <MapPin className="h-3.5 w-3.5 text-[#7A5C43] dark:text-[#D1AA89]" />
                    <span>{ev.location}</span>
                  </p>
                )}

                {ev.description && (
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#2C3831] dark:text-[#D5E1DA]">
                    {ev.description}
                  </p>
                )}

                {linkedMembers.length > 0 && (
                  <p className="mt-3 border-t border-[#EFEBE3] pt-2.5 text-xs text-[#6D7B72] dark:border-[#24362C] dark:text-[#92A69B]">
                    Tokoh terkait:{' '}
                    <strong className="text-[#1A241E] dark:text-[#ECF1EE]">
                      {linkedMembers.join(', ')}
                    </strong>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Event Form Modal */}
      {canEdit && showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-2xl space-y-4 dark:border-[#2B3D33] dark:bg-[#15201A]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                {editingEvent ? 'Edit Peristiwa Sejarah' : 'Tambah Peristiwa Keluarga'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F3EFE6] dark:text-[#9CB0A4] dark:hover:bg-[#22342B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Judul Peristiwa *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Reuni Akbar Keluarga Besar di Solo"
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] focus:border-[#1B3B2B] focus:outline-none dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                  Tanggal *
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] tabular-nums dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                  Jenis Peristiwa
                </label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as EventType)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                >
                  <option value="birth">Kelahiran</option>
                  <option value="marriage">Pernikahan</option>
                  <option value="childbirth">Kelahiran Anak</option>
                  <option value="education">Pendidikan</option>
                  <option value="career">Pekerjaan</option>
                  <option value="relocation">Perpindahan Domisili</option>
                  <option value="reunion">Reuni Keluarga</option>
                  <option value="death">Kematian / Wafat</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Lokasi
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                Deskripsi Cerita
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs text-[#1A241E] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
              />
            </div>

            {members.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#34423A] dark:text-[#D5E1DA]">
                  Anggota yang Terlibat
                </label>
                <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#E4DFD5] p-2 dark:border-[#2B3D33]">
                  {members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMember(m.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                        selectedMemberIds.includes(m.id)
                          ? 'bg-[#1B3B2B] text-white dark:bg-[#2E5D46]'
                          : 'bg-[#F3EFE6] text-[#34423A] dark:bg-[#1E2E25] dark:text-[#D5E1DA]'
                      }`}
                    >
                      {m.full_name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-[#DCD5C9] px-4 py-2 text-xs font-medium text-[#34423A] dark:border-[#2F4237] dark:text-[#D5E1DA]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50 dark:bg-[#2E5D46]"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{editingEvent ? 'Simpan Perubahan' : 'Simpan Peristiwa'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
