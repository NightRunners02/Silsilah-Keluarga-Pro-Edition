import {
  Download,
  Edit3,
  FileText,
  GitFork,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { createFamilyDocument, deleteFamilyDocument } from '../../services/galleryService';
import { uploadFileToSupabase } from '../../services/storageService';
import type {
  DocumentType,
  FamilyDocument,
  FamilyGalleryItem,
  FamilyMember,
  MemberKinship,
} from '../../types/family';
import {
  exportLineageListToExcel,
  exportMemberProfileToPdf,
} from '../../utils/exportUtils';
import {
  calculateAge,
  documentTypeLabel,
  formatBytes,
  formatDateId,
  genderLabel,
  getInitials,
  isSafeHttpUrl,
  marriageStatusLabel,
} from '../../utils/formatters';
import type { KinshipGraph } from '../../utils/kinship';

interface MemberDetailModalProps {
  kinship: MemberKinship | null;
  gallery: FamilyGalleryItem[];
  documents: FamilyDocument[];
  graph: KinshipGraph;
  customLabels?: Record<string, string>;
  onClose: () => void;
  onSelectMember: (memberId: string) => void;
  onEdit: (member: FamilyMember) => void;
  onDelete: (kinship: MemberKinship) => void;
  onFocusOnTree: (memberId: string) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function MemberDetailModal({
  kinship,
  gallery,
  documents,
  graph,
  customLabels,
  onClose,
  onSelectMember,
  onEdit,
  onDelete,
  onFocusOnTree,
  onDataChanged,
  onNotify,
}: MemberDetailModalProps) {
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docType, setDocType] = useState<DocumentType>('archive');

  if (!kinship) return null;

  const { member } = kinship;
  const age = calculateAge(member.birth_date, member.death_date, member.is_alive);
  const memberPhotos = gallery.filter((g) => g.member_ids?.includes(member.id));
  const memberDocs = documents.filter((d) => d.member_id === member.id);

  const handleUploadDoc = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const { url } = await uploadFileToSupabase('family-documents', file, member.id);
      await createFamilyDocument({
        member_id: member.id,
        document_name: file.name,
        document_type: docType,
        file_url: url,
        file_size: file.size,
        notes: null,
      });
      onNotify('success', `Dokumen "${file.name}" berhasil disimpan.`);
      onDataChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah dokumen.';
      onNotify('error', msg);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDoc = async (doc: FamilyDocument) => {
    try {
      await deleteFamilyDocument(doc.id, doc.document_name);
      onNotify('success', `Dokumen "${doc.document_name}" dihapus.`);
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus dokumen.');
    }
  };

  const renderClickableList = (list: FamilyMember[], emptyText: string) => {
    if (list.length === 0) {
      return <span className="text-sm text-[#7A877F]">{emptyText}</span>;
    }
    return (
      <div className="flex flex-wrap gap-2">
        {list.map((rel) => (
          <button
            key={rel.id}
            type="button"
            onClick={() => onSelectMember(rel.id)}
            className="rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#EFE9DC]"
          >
            {rel.full_name}
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/55 p-3 backdrop-blur-xs md:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DFD5] bg-[#FAF7F0] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D8D0C2] bg-[#1B3B2B] text-white">
              {isSafeHttpUrl(member.photo_url) ? (
                <img
                  src={member.photo_url!}
                  alt={member.full_name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-serif text-lg font-semibold">
                  {getInitials(member.full_name)}
                </span>
              )}
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1B3B2B]">
                {member.full_name}
              </h2>
              <p className="mt-0.5 text-xs text-[#526058]">
                {member.nickname ? `"${member.nickname}" · ` : ''}
                {kinship.generationLabel} · {genderLabel(member.gender)} ·{' '}
                {member.is_alive ? 'Masih Hidup' : 'Telah Meninggal'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onFocusOnTree(member.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6]"
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>Fokus Tree</span>
            </button>
            <button
              type="button"
              onClick={() => exportMemberProfileToPdf(kinship)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onEdit(member)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#132B1F]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(kinship)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#526058] hover:bg-[#EDE7DA]"
              aria-label="Tutup profil"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-7">
          {/* Identity Grid */}
          <section className="grid grid-cols-1 gap-4 rounded-xl border border-[#EAE5DC] bg-[#FCFBF8] p-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72]">Tempat & Tanggal Lahir</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E]">
                {member.birth_place || '—'}, {formatDateId(member.birth_date)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72]">Usia</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] tabular-nums">
                {age !== null ? `${age} tahun` : '—'}
              </p>
            </div>
            {!member.is_alive && (
              <div>
                <p className="text-[11px] font-medium text-[#6D7B72]">Wafat</p>
                <p className="mt-1 text-sm font-medium text-[#1A241E]">
                  {member.death_place || '—'}, {formatDateId(member.death_date)}
                </p>
              </div>
            )}
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72]">Pekerjaan</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E]">
                {member.occupation || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72]">Pendidikan</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E]">
                {member.education || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72]">Agama</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E]">{member.religion || '—'}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-[11px] font-medium text-[#6D7B72]">Domisili</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E]">{member.address || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72]">Kontak</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] tabular-nums">
                {[member.phone, member.email].filter(Boolean).join(' · ') || '—'}
              </p>
            </div>
          </section>

          {/* Family Connections */}
          <section className="space-y-4">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
              Hubungan Keluarga
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72]">Orang Tua</p>
                {renderClickableList(kinship.parents, 'Belum tercatat')}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72]">Pasangan & Pernikahan</p>
                {kinship.spouses.length === 0 ? (
                  <span className="text-sm text-[#7A877F]">Belum tercatat</span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {kinship.spouses.map(({ member: sp, marriage }) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onSelectMember(sp.id)}
                        className="rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-left text-xs font-medium text-[#1B3B2B] hover:border-[#1B3B2B]"
                      >
                        {sp.full_name}
                        {marriage && (
                          <span className="ml-1.5 text-[#7A5C43]">
                            ({marriageStatusLabel(marriage.marriage_status)})
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72]">
                  Anak ({kinship.children.length})
                </p>
                {renderClickableList(kinship.children, 'Belum ada anak tercatat')}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72]">
                  Saudara Kandung ({kinship.siblings.length})
                </p>
                {renderClickableList(kinship.siblings, 'Belum ada saudara tercatat')}
              </div>
            </div>

            {/* Ancestors & Descendants Summary with Export */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#ECE7DD] pt-4 md:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#34423A]">
                    Leluhur ({kinship.ancestors.length})
                  </p>
                  {kinship.ancestors.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        exportLineageListToExcel(
                          'Leluhur',
                          member,
                          kinship.ancestors,
                          graph,
                          customLabels,
                          `leluhur-${member.full_name.toLowerCase().replace(/\s+/g, '-')}.xlsx`
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1B3B2B] hover:underline"
                    >
                      <Download className="h-3 w-3" />
                      Ekspor Excel
                    </button>
                  )}
                </div>
                {renderClickableList(kinship.ancestors, 'Tidak ada data leluhur')}
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#34423A]">
                    Keturunan ({kinship.descendants.length})
                  </p>
                  {kinship.descendants.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        exportLineageListToExcel(
                          'Keturunan',
                          member,
                          kinship.descendants,
                          graph,
                          customLabels,
                          `keturunan-${member.full_name.toLowerCase().replace(/\s+/g, '-')}.xlsx`
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1B3B2B] hover:underline"
                    >
                      <Download className="h-3 w-3" />
                      Ekspor Excel
                    </button>
                  )}
                </div>
                {renderClickableList(kinship.descendants, 'Tidak ada data keturunan')}
              </div>
            </div>
          </section>

          {/* Biography & Life Story */}
          {(member.biography || member.life_story || member.achievements || member.notes) && (
            <section className="space-y-3 border-t border-[#ECE7DD] pt-5">
              <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
                Riwayat Hidup & Catatan Keluarga
              </h3>
              {member.biography && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72]">Biografi</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831]">
                    {member.biography}
                  </p>
                </div>
              )}
              {member.life_story && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72]">Cerita Kehidupan</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831]">
                    {member.life_story}
                  </p>
                </div>
              )}
              {member.achievements && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72]">Prestasi & Pencapaian</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831]">
                    {member.achievements}
                  </p>
                </div>
              )}
              {member.notes && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72]">Catatan Keluarga</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831]">
                    {member.notes}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Member Gallery */}
          <section className="space-y-3 border-t border-[#ECE7DD] pt-5">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
              Galeri Foto Terkait ({memberPhotos.length})
            </h3>
            {memberPhotos.length === 0 ? (
              <p className="text-sm text-[#7A877F]">
                Belum ada foto kenangan yang ditautkan dengan anggota ini.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {memberPhotos.map((item) => (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-[#E4DFD5] bg-[#FAF7F0]"
                  >
                    {isSafeHttpUrl(item.image_url) && (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-28 w-full object-cover"
                      />
                    )}
                    <p className="truncate px-2.5 py-2 text-xs font-medium text-[#1A241E]">
                      {item.title}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Member Documents */}
          <section className="space-y-3 border-t border-[#ECE7DD] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
                Arsip & Dokumen ({memberDocs.length})
              </h3>
              <div className="flex items-center gap-2">
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as DocumentType)}
                  className="rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-1.5 text-xs text-[#34423A]"
                >
                  <option value="birth_certificate">Akta Kelahiran</option>
                  <option value="marriage_certificate">Akta Pernikahan</option>
                  <option value="deed">Surat / Sertifikat</option>
                  <option value="letter">Surat / Manuskrip</option>
                  <option value="archive">Arsip Keluarga</option>
                </select>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1B3B2B] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingDoc ? 'Mengunggah...' : 'Unggah Dokumen'}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp,text/plain"
                    onChange={handleUploadDoc}
                    disabled={uploadingDoc}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {memberDocs.length === 0 ? (
              <p className="text-sm text-[#7A877F]">Belum ada dokumen terlampir.</p>
            ) : (
              <div className="divide-y divide-[#ECE7DD] rounded-xl border border-[#E4DFD5]">
                {memberDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-[#7A5C43]" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#1A241E]">{doc.document_name}</p>
                        <p className="text-xs text-[#6D7B72]">
                          {documentTypeLabel(doc.document_type)} · {formatBytes(doc.file_size)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isSafeHttpUrl(doc.file_url) && (
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-[#DCD5C9] px-2.5 py-1 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6]"
                        >
                          Buka
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc)}
                        className="rounded-lg p-1.5 text-red-700 hover:bg-red-50"
                        title="Hapus dokumen"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
