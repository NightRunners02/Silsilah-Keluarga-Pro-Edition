import {
  FileText,
  Images,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  createFamilyDocument,
  createGalleryItem,
  deleteFamilyDocument,
  deleteGalleryItem,
} from '../services/galleryService';
import { uploadFileToSupabase } from '../services/storageService';
import type {
  DocumentType,
  FamilyDocument,
  FamilyGalleryItem,
  FamilyMember,
  GalleryCategory,
} from '../types/family';
import {
  documentTypeLabel,
  formatBytes,
  formatDateId,
  galleryCategoryLabel,
  getYearFromDate,
  isSafeHttpUrl,
} from '../utils/formatters';

interface GalleryProps {
  members: FamilyMember[];
  gallery: FamilyGalleryItem[];
  documents: FamilyDocument[];
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function Gallery({
  members,
  gallery,
  documents,
  onDataChanged,
  onNotify,
}: GalleryProps) {
  const [activeTab, setActiveTab] = useState<'photos' | 'documents'>('photos');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [lightboxItem, setLightboxItem] = useState<FamilyGalleryItem | null>(null);

  // Photo Upload Form
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GalleryCategory>('family_portrait');
  const [eventDate, setEventDate] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Document Upload Form
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<DocumentType>('archive');
  const [docMemberId, setDocMemberId] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const item of gallery) {
      const y = getYearFromDate(item.event_date || item.uploaded_at);
      if (y) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [gallery]);

  const filteredGallery = useMemo(() => {
    return gallery.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (yearFilter !== 'all') {
        const y = getYearFromDate(item.event_date || item.uploaded_at);
        if (y !== yearFilter) return false;
      }
      return true;
    });
  }, [gallery, categoryFilter, yearFilter]);

  const handlePhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadFileToSupabase('family-gallery', file, 'memories');
      setImageUrl(url);
      if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ''));
      onNotify('success', 'Foto berhasil diunggah ke Supabase Storage.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreatePhoto = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl.trim()) {
      onNotify('error', 'Judul dan foto wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await createGalleryItem({
        title: title.trim(),
        description: description.trim() || null,
        image_url: imageUrl.trim(),
        category,
        event_date: eventDate || null,
        member_ids: selectedMemberIds,
      });
      setTitle('');
      setDescription('');
      setEventDate('');
      setImageUrl('');
      setSelectedMemberIds([]);
      setShowPhotoModal(false);
      onNotify('success', 'Foto kenangan ditambahkan ke galeri keluarga.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan foto galeri.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDocument = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const { url } = await uploadFileToSupabase('family-documents', file, 'arsip');
      await createFamilyDocument({
        member_id: docMemberId || null,
        document_name: docName.trim() || file.name,
        document_type: docType,
        file_url: url,
        file_size: file.size,
        notes: docNotes.trim() || null,
      });
      setDocName('');
      setDocNotes('');
      onNotify('success', 'Dokumen keluarga berhasil diunggah.');
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const toggleMemberTag = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">
            Galeri Foto & Arsip Dokumen Keluarga
          </h2>
          <p className="text-xs text-[#526058]">
            Simpan foto pernikahan, masa kecil, reuni, keluarga besar, dan arsip dokumen penting di Supabase Storage.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-[#EFEBE3] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('photos')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                activeTab === 'photos' ? 'bg-[#1B3B2B] text-white' : 'text-[#49574F]'
              }`}
            >
              Foto Kenangan ({gallery.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                activeTab === 'documents' ? 'bg-[#1B3B2B] text-white' : 'text-[#49574F]'
              }`}
            >
              Dokumen & Arsip ({documents.length})
            </button>
          </div>

          {activeTab === 'photos' && (
            <button
              type="button"
              onClick={() => setShowPhotoModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Unggah Foto</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'photos' ? (
        <>
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E4DFD5] bg-white p-3.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs"
            >
              <option value="all">Semua Kategori</option>
              <option value="wedding">Pernikahan</option>
              <option value="childhood">Masa Kecil</option>
              <option value="reunion">Reuni</option>
              <option value="family_portrait">Keluarga Besar</option>
              <option value="archive">Arsip</option>
              <option value="other">Lainnya</option>
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs tabular-nums"
            >
              <option value="all">Semua Tahun</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
          </div>

          {filteredGallery.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white py-14 text-center">
              <Images className="h-8 w-8 text-[#96A29B]" />
              <p className="mt-3 font-serif text-base font-semibold text-[#1B3B2B]">
                Galeri Foto Masih Kosong
              </p>
              <p className="mt-1 text-xs text-[#6D7B72]">
                Unggah foto kenangan keluarga dan tautkan ke anggota yang ada di foto tersebut.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredGallery.map((item) => {
                const taggedNames = (item.member_ids || [])
                  .map((id) => members.find((m) => m.id === id)?.full_name)
                  .filter(Boolean);
                return (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-[#E4DFD5] bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxItem(item)}
                      className="group relative aspect-[4/3] w-full overflow-hidden bg-[#EFEBE3]"
                    >
                      {isSafeHttpUrl(item.image_url) && (
                        <img
                          src={item.image_url}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      )}
                    </button>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="text-[11px] font-medium text-[#7A5C43]">
                          {galleryCategoryLabel(item.category)} ·{' '}
                          {formatDateId(item.event_date || item.uploaded_at)}
                        </p>
                        <h3 className="mt-1 font-serif text-base font-semibold text-[#1B3B2B]">
                          {item.title}
                        </h3>
                        {item.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-[#526058]">
                            {item.description}
                          </p>
                        )}
                        {taggedNames.length > 0 && (
                          <p className="mt-2 text-[11px] text-[#6D7B72]">
                            Anggota: {taggedNames.join(', ')}
                          </p>
                        )}
                      </div>
                      <div className="mt-3 flex justify-end border-t border-[#EFEBE3] pt-2.5">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteGalleryItem(item.id, item.title);
                              onNotify('success', 'Foto dihapus dari galeri.');
                              onDataChanged();
                            } catch (err) {
                              onNotify(
                                'error',
                                err instanceof Error ? err.message : 'Gagal menghapus foto.'
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-5">
          {/* Upload Document Panel */}
          <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 space-y-4">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
              Unggah Dokumen / Arsip Keluarga
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Nama dokumen (opsional)"
                className="rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
              />
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs"
              >
                <option value="birth_certificate">Akta Kelahiran</option>
                <option value="marriage_certificate">Akta Pernikahan</option>
                <option value="deed">Sertifikat / Surat Tanah</option>
                <option value="letter">Surat / Manuskrip</option>
                <option value="archive">Arsip Keluarga</option>
                <option value="other">Lainnya</option>
              </select>
              <select
                value={docMemberId}
                onChange={(e) => setDocMemberId(e.target.value)}
                className="rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs"
              >
                <option value="">Tautkan ke anggota (opsional)...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F]">
                {uploadingDoc ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{uploadingDoc ? 'Mengunggah...' : 'Pilih & Unggah Berkas'}</span>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp,text/plain"
                  onChange={handleUploadDocument}
                  disabled={uploadingDoc}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="text"
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              placeholder="Catatan tambahan arsip (opsional)"
              className="w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
            />
          </div>

          {documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CEC2] bg-white py-14 text-center">
              <FileText className="h-8 w-8 text-[#96A29B]" />
              <p className="mt-3 font-serif text-base font-semibold text-[#1B3B2B]">
                Belum Ada Dokumen Tersimpan
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFEBE3] rounded-xl border border-[#E4DFD5] bg-white">
              {documents.map((doc) => {
                const owner = members.find((m) => m.id === doc.member_id);
                return (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-[#7A5C43]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1A241E]">
                          {doc.document_name}
                        </p>
                        <p className="text-[#6D7B72]">
                          {documentTypeLabel(doc.document_type)}
                          {owner ? ` · Milik ${owner.full_name}` : ''} ·{' '}
                          {formatBytes(doc.file_size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isSafeHttpUrl(doc.file_url) && (
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-[#DCD5C9] px-3 py-1.5 font-medium text-[#1B3B2B] hover:bg-[#F3EFE6]"
                        >
                          Lihat Berkas
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteFamilyDocument(doc.id, doc.document_name);
                            onNotify('success', 'Dokumen dihapus.');
                            onDataChanged();
                          } catch (err) {
                            onNotify(
                              'error',
                              err instanceof Error ? err.message : 'Gagal menghapus dokumen.'
                            );
                          }
                        }}
                        className="rounded-lg p-1.5 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Upload Photo Modal */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreatePhoto}
            className="w-full max-w-lg rounded-2xl border border-[#E4DFD5] bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[#1B3B2B]">
                Unggah Foto Kenangan Keluarga
              </h3>
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F3EFE6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="inline-flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#C9C1B4] bg-[#FAF7F0] p-5 text-center hover:border-[#1B3B2B]">
                {uploading ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#1B3B2B]" />
                ) : (
                  <Upload className="h-6 w-6 text-[#7A5C43]" />
                )}
                <span className="mt-2 text-xs font-medium text-[#1B3B2B]">
                  {imageUrl ? 'Foto siap disimpan (klik untuk ganti)' : 'Pilih foto JPG / PNG / WEBP'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#34423A]">Judul Foto *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs focus:border-[#1B3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A]">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GalleryCategory)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] bg-white px-3 py-2 text-xs"
                >
                  <option value="family_portrait">Foto Keluarga Besar</option>
                  <option value="wedding">Foto Pernikahan</option>
                  <option value="childhood">Foto Masa Kecil</option>
                  <option value="reunion">Foto Reuni</option>
                  <option value="archive">Arsip</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#34423A]">Tanggal Foto</label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#34423A]">Deskripsi</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCD5C9] px-3 py-2 text-xs"
              />
            </div>

            {members.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#34423A]">
                  Tautkan Anggota pada Foto
                </label>
                <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#E4DFD5] p-2">
                  {members.map((m) => {
                    const selected = selectedMemberIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMemberTag(m.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                          selected
                            ? 'bg-[#1B3B2B] text-white'
                            : 'bg-[#F3EFE6] text-[#34423A]'
                        }`}
                      >
                        {m.full_name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                className="rounded-lg border border-[#DCD5C9] px-4 py-2 text-xs font-medium text-[#34423A]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || uploading || !imageUrl}
                className="rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#132B1F] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan ke Galeri'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lightbox Preview */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            {isSafeHttpUrl(lightboxItem.image_url) && (
              <img
                src={lightboxItem.image_url}
                alt={lightboxItem.title}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-full object-contain bg-black"
              />
            )}
            <div className="flex items-start justify-between gap-4 p-4">
              <div>
                <p className="text-xs font-medium text-[#7A5C43]">
                  {galleryCategoryLabel(lightboxItem.category)} ·{' '}
                  {formatDateId(lightboxItem.event_date || lightboxItem.uploaded_at)}
                </p>
                <h4 className="font-serif text-lg font-semibold text-[#1B3B2B]">
                  {lightboxItem.title}
                </h4>
                {lightboxItem.description && (
                  <p className="mt-1 text-xs text-[#526058]">{lightboxItem.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="rounded-lg p-1.5 text-[#526058] hover:bg-[#F3EFE6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
