import {
  Camera,
  Download,
  Edit3,
  FileText,
  GitFork,
  Loader2,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { updateOwnMemberPhoto } from '../../services/authService';
import { updateFamilyMember } from '../../services/familyService';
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
} from '../../utils/formatters';
import type { KinshipGraph } from '../../utils/kinship';
import {
  FamilyHeadBadge,
  LifeStatusBadge,
  MaritalStatusBadge,
  resolveMemberMaritalStatus,
  resolvePairMaritalStatus,
} from '../common/StatusBadge';

interface MemberDetailModalProps {
  familyId: string | null;
  familyName?: string;
  headMemberId?: string | null;
  currentUserMemberId?: string | null;
  canEdit: boolean;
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
  onMemberUpdated?: (member: FamilyMember) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function MemberDetailModal({
  familyId,
  familyName = 'Silsilah Keluarga Besar',
  headMemberId = null,
  currentUserMemberId = null,
  canEdit,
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
  onMemberUpdated,
  onDataChanged,
  onNotify,
}: MemberDetailModalProps) {
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [docType, setDocType] = useState<DocumentType>('archive');

  if (!kinship) return null;

  const { member } = kinship;
  const isFamilyHead = Boolean(headMemberId && headMemberId === member.id);
  const isOwnProfile = Boolean(currentUserMemberId && member.id === currentUserMemberId);
  const canChangePhoto = canEdit || isOwnProfile;
  const overallMaritalStatus = resolveMemberMaritalStatus(kinship.spouses);
  const age = calculateAge(member.birth_date, member.death_date, member.is_alive);
  const memberPhotos = gallery.filter((g) => g.member_ids?.includes(member.id));
  const memberDocs = documents.filter((d) => d.member_id === member.id);

  const handleChangePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file || !familyId || !canChangePhoto) return;
    setUploadingPhoto(true);
    try {
      const { url } = await uploadFileToSupabase(
        'family-photos',
        file,
        `avatars/${member.id}`,
        familyId
      );
      const updated = canEdit
        ? await updateFamilyMember(member.id, familyId, { photo_url: url })
        : await updateOwnMemberPhoto(url);
      onMemberUpdated?.(updated);
      onDataChanged();
      onNotify(
        'success',
        'Foto profil diperbarui dan otomatis diterapkan sebagai latar kartu Family Tree.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui foto profil.');
    } finally {
      inputEl.value = '';
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!familyId || !canChangePhoto || !member.photo_url) return;
    setUploadingPhoto(true);
    try {
      const updated = canEdit
        ? await updateFamilyMember(member.id, familyId, { photo_url: null })
        : await updateOwnMemberPhoto(null);
      onMemberUpdated?.(updated);
      onDataChanged();
      onNotify('success', 'Foto profil dihapus; kartu kembali menggunakan gradien bawaan.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUploadDoc = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!canEdit || !familyId) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const { url } = await uploadFileToSupabase('family-documents', file, `docs/${member.id}`, familyId);
      await createFamilyDocument(familyId, {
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
    if (!canEdit || !familyId) return;
    try {
      await deleteFamilyDocument(doc.id, familyId, doc.document_name);
      onNotify('success', `Dokumen "${doc.document_name}" dihapus.`);
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus dokumen.');
    }
  };

  const renderClickableList = (
    list: FamilyMember[],
    emptyText: string,
    getSublabel?: (m: FamilyMember) => string | undefined
  ) => {
    if (list.length === 0) {
      return <span className="text-sm text-[#7A877F]">{emptyText}</span>;
    }
    return (
      <div className="flex flex-wrap gap-2">
        {list.map((rel) => {
          const sub = getSublabel?.(rel);
          return (
            <button
              key={rel.id}
              type="button"
              onClick={() => onSelectMember(rel.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#EDE9DC] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
            >
              <span>{rel.full_name}</span>
              {sub && (
                <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">({sub})</span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderRelationItems = (items: MemberKinship['paternalUnclesAunts']) => (
    <div className="flex flex-wrap gap-2">
      {items.map((item, idx) => (
        <button
          key={`${item.member.id}-${idx}`}
          type="button"
          onClick={() => onSelectMember(item.member.id)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-left text-xs font-medium text-[#1B3B2B] transition-colors hover:border-[#1B3B2B] hover:bg-[#EDE9DC] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
        >
          <span>{item.member.full_name}</span>
          <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">({item.label})</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/55 p-3 backdrop-blur-xs md:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-2xl dark:border-[#283B31] dark:bg-[#15201A]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DFD5] bg-[#FAF7F0] px-6 py-4 dark:border-[#24362C] dark:bg-[#18261F]">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D8D0C2] bg-[#1B3B2B] text-white dark:border-[#324A3C] dark:bg-[#2E5D46]">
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
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                  {member.full_name}
                </h2>
                {isFamilyHead && <FamilyHeadBadge />}
              </div>
              <p className="mt-0.5 text-xs text-[#526058] dark:text-[#9CB0A4]">
                {member.nickname ? `"${member.nickname}" · ` : ''}
                {kinship.generationLabel} · {genderLabel(member.gender)}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <LifeStatusBadge isAlive={member.is_alive} />
                <MaritalStatusBadge status={overallMaritalStatus} />
              </div>
              {canChangePhoto && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#D4CCC0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#324A3C] dark:bg-[#141F19] dark:text-[#9EDBBA]">
                    {uploadingPhoto ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Camera className="h-3 w-3" />
                    )}
                    <span>{uploadingPhoto ? 'Mengunggah...' : 'Ganti Foto'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleChangePhoto}
                      disabled={uploadingPhoto}
                      className="hidden"
                    />
                  </label>
                  {isSafeHttpUrl(member.photo_url) && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={uploadingPhoto}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#9A342B] hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Hapus Foto</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onFocusOnTree(member.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#9EDBBA]"
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>Fokus Tree</span>
            </button>
            <button
              type="button"
              onClick={() => exportMemberProfileToPdf(kinship, { familyName, headMemberId })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-medium text-[#34423A] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:bg-[#18261F] dark:text-[#D5E1DA]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / PDF</span>
            </button>
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(member)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B2B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#132B1F] dark:bg-[#2E5D46]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(kinship)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:bg-[#18261F] dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#526058] hover:bg-[#EDE7DA] dark:text-[#9CB0A4] dark:hover:bg-[#24372D]"
              aria-label="Tutup profil"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-7">
          <section className="grid grid-cols-1 gap-4 rounded-xl border border-[#EAE5DC] bg-[#FCFBF8] p-4 sm:grid-cols-3 dark:border-[#283B31] dark:bg-[#1A2720]">
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Tempat & Tanggal Lahir</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                {member.birth_place || '—'}, {formatDateId(member.birth_date)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Usia</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] tabular-nums dark:text-[#ECF1EE]">
                {age !== null ? `${age} tahun` : '—'}
              </p>
            </div>
            {!member.is_alive && (
              <div>
                <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Wafat</p>
                <p className="mt-1 text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                  {member.death_place || '—'}, {formatDateId(member.death_date)}
                </p>
              </div>
            )}
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Pekerjaan</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                {member.occupation || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Pendidikan</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                {member.education || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Agama</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">{member.religion || '—'}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Domisili</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] dark:text-[#ECF1EE]">{member.address || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6D7B72] dark:text-[#92A69B]">Kontak</p>
              <p className="mt-1 text-sm font-medium text-[#1A241E] tabular-nums dark:text-[#ECF1EE]">
                {[member.phone, member.email].filter(Boolean).join(' · ') || '—'}
              </p>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
              Hubungan Kekerabatan, Keturunan & Perwalian
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                  Orang Tua Biologis
                </p>
                {renderClickableList(kinship.biologicalParents, 'Belum tercatat', (p) =>
                  p.id === kinship.father?.id ? 'Ayah' : p.id === kinship.mother?.id ? 'Ibu' : undefined
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                  Pasangan & Pernikahan
                </p>
                {kinship.spouses.length === 0 ? (
                  <div className="flex items-center gap-2">
                    <MaritalStatusBadge status="unmarried" compact />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {kinship.spouses.map(({ member: sp, marriage }) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onSelectMember(sp.id)}
                        className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-left text-xs font-medium text-[#1B3B2B] hover:border-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
                      >
                        <span>{sp.full_name}</span>
                        <MaritalStatusBadge
                          status={resolvePairMaritalStatus(marriage)}
                          compact
                        />
                        {marriage?.marriage_date && (
                          <span className="text-[11px] text-[#6D7B72] tabular-nums dark:text-[#92A69B]">
                            ({formatDateId(marriage.marriage_date)})
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                  Anak ({kinship.children.length})
                </p>
                {renderClickableList(kinship.children, 'Belum ada anak tercatat', (c) =>
                  c.gender === 'male' ? 'Laki-laki' : c.gender === 'female' ? 'Perempuan' : undefined
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                  Saudara Kandung ({kinship.siblings.length})
                </p>
                {renderClickableList(kinship.siblings, 'Belum ada saudara tercatat', (s) => {
                  if (kinship.olderSiblings.some((o) => o.id === s.id)) return 'Kakak';
                  if (kinship.youngerSiblings.some((y) => y.id === s.id)) return 'Adik';
                  return s.gender === 'male' ? 'Saudara Lk' : s.gender === 'female' ? 'Saudara Pr' : undefined;
                })}
              </div>
            </div>

            {(kinship.paternalGrandparents.length > 0 ||
              kinship.maternalGrandparents.length > 0 ||
              kinship.paternalUnclesAunts.length > 0 ||
              kinship.maternalUnclesAunts.length > 0 ||
              kinship.paternalCousins.length > 0 ||
              kinship.maternalCousins.length > 0 ||
              kinship.nephewsNieces.length > 0) && (
              <div className="grid grid-cols-1 gap-4 border-t border-[#ECE7DD] pt-4 md:grid-cols-2 dark:border-[#24362C]">
                {(kinship.paternalGrandparents.length > 0 || kinship.maternalGrandparents.length > 0) && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                      Kakek & Nenek (Pihak Ayah / Ibu)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {kinship.paternalGrandparents.map((gp) => (
                        <button
                          key={`pat-${gp.id}`}
                          type="button"
                          onClick={() => onSelectMember(gp.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:border-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
                        >
                          <span>{gp.full_name}</span>
                          <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">
                            ({gp.gender === 'female' ? 'Nenek' : 'Kakek'} Pihak Ayah)
                          </span>
                        </button>
                      ))}
                      {kinship.maternalGrandparents.map((gp) => (
                        <button
                          key={`mat-${gp.id}`}
                          type="button"
                          onClick={() => onSelectMember(gp.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:border-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
                        >
                          <span>{gp.full_name}</span>
                          <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">
                            ({gp.gender === 'female' ? 'Nenek' : 'Kakek'} Pihak Ibu)
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(kinship.paternalUnclesAunts.length > 0 || kinship.maternalUnclesAunts.length > 0) && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                      Paman & Bibi
                    </p>
                    {renderRelationItems([
                      ...kinship.paternalUnclesAunts,
                      ...kinship.maternalUnclesAunts,
                    ])}
                  </div>
                )}

                {(kinship.paternalCousins.length > 0 || kinship.maternalCousins.length > 0) && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                      Sepupu (Pihak Ayah & Ibu)
                    </p>
                    {renderRelationItems([...kinship.paternalCousins, ...kinship.maternalCousins])}
                  </div>
                )}

                {kinship.nephewsNieces.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                      Keponakan ({kinship.nephewsNieces.length})
                    </p>
                    {renderRelationItems(kinship.nephewsNieces)}
                  </div>
                )}
              </div>
            )}

            {(kinship.grandchildren.length > 0 ||
              kinship.greatGrandchildren.length > 0 ||
              kinship.fourthGenDescendants.length > 0 ||
              kinship.furtherDescendants.length > 0 ||
              kinship.inLaws.length > 0 ||
              kinship.stepRelations.length > 0 ||
              kinship.otherRelations.length > 0) && (
              <div className="grid grid-cols-1 gap-4 border-t border-[#ECE7DD] pt-4 md:grid-cols-2 dark:border-[#24362C]">
                {(kinship.grandchildren.length > 0 ||
                  kinship.greatGrandchildren.length > 0 ||
                  kinship.fourthGenDescendants.length > 0 ||
                  kinship.furtherDescendants.length > 0) && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                      Cucu, Cicit, Piut & Keturunan Lanjutan
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {kinship.grandchildren.map((gc) => (
                        <button
                          key={`gc-${gc.id}`}
                          type="button"
                          onClick={() => onSelectMember(gc.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
                        >
                          <span>{gc.full_name}</span>
                          <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">
                            ({gc.gender === 'male' ? 'Cucu Lk' : gc.gender === 'female' ? 'Cucu Pr' : 'Cucu'})
                          </span>
                        </button>
                      ))}
                      {kinship.greatGrandchildren.map((ggc) => (
                        <button
                          key={`ggc-${ggc.id}`}
                          type="button"
                          onClick={() => onSelectMember(ggc.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
                        >
                          <span>{ggc.full_name}</span>
                          <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">
                            ({ggc.gender === 'male' ? 'Cicit Lk' : ggc.gender === 'female' ? 'Cicit Pr' : 'Cicit'})
                          </span>
                        </button>
                      ))}
                      {kinship.fourthGenDescendants.map((g4) => (
                        <button
                          key={`g4-${g4.id}`}
                          type="button"
                          onClick={() => onSelectMember(g4.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
                        >
                          <span>{g4.full_name}</span>
                          <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">(Piut)</span>
                        </button>
                      ))}
                      {kinship.furtherDescendants.map((fd) => (
                        <button
                          key={`fd-${fd.member.id}`}
                          type="button"
                          onClick={() => onSelectMember(fd.member.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#FAF7F0] px-3 py-1.5 text-xs font-medium text-[#1B3B2B] dark:border-[#2F4237] dark:bg-[#1B2B23] dark:text-[#D5E6DC]"
                        >
                          <span>{fd.member.full_name}</span>
                          <span className="text-[11px] text-[#7A5C43] dark:text-[#D1AA89]">
                            ({fd.label})
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(kinship.inLaws.length > 0 || kinship.stepRelations.length > 0) && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                      Mertua, Menantu, Ipar & Keluarga Tiri
                    </p>
                    {renderRelationItems([...kinship.inLaws, ...kinship.stepRelations])}
                  </div>
                )}

                {kinship.otherRelations.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#6D7B72] dark:text-[#92A69B]">
                      Kerabat & Hubungan Khusus
                    </p>
                    {renderRelationItems(kinship.otherRelations)}
                  </div>
                )}
              </div>
            )}

            {(kinship.guardianRelations.length > 0 ||
              kinship.wards.length > 0 ||
              kinship.caregivingRelations.length > 0) && (
              <div className="space-y-3 rounded-xl border border-[#CFE0F5] bg-[#F4F8FE] p-4 dark:border-[#294361] dark:bg-[#14202E]">
                <p className="text-xs font-semibold text-[#1D4E89] dark:text-[#93C5FD]">
                  Pengaturan Wali & Pengasuhan (Tidak Mengubah Garis Nasab Biologis)
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {kinship.guardianRelations.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                        Wali Resmi ({kinship.guardianRelations.length})
                      </p>
                      <div className="space-y-1.5">
                        {kinship.guardianRelations.map((gr, idx) => (
                          <button
                            key={`${gr.member.id}-${idx}`}
                            type="button"
                            onClick={() => onSelectMember(gr.member.id)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#BFDBFE] bg-white px-3 py-2 text-left text-xs hover:border-[#2563EB] dark:border-[#2C4E73] dark:bg-[#19293B]"
                          >
                            <div>
                              <p className="font-semibold text-[#1A241E] dark:text-[#ECF1EE]">
                                {gr.member.full_name}
                              </p>
                              <p className="text-[11px] text-[#1D4E89] dark:text-[#93C5FD]">
                                {gr.label}
                                {gr.guardianRecord?.start_date
                                  ? ` · Mulai ${formatDateId(gr.guardianRecord.start_date)}`
                                  : ''}
                                {gr.guardianRecord?.end_date
                                  ? ` s/d ${formatDateId(gr.guardianRecord.end_date)}`
                                  : ''}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {kinship.wards.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                        Anggota dalam Perwalian ({kinship.wards.length})
                      </p>
                      {renderRelationItems(kinship.wards)}
                    </div>
                  )}

                  {kinship.caregivingRelations.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                        Orang Tua / Anak Angkat & Asuh
                      </p>
                      {renderRelationItems(kinship.caregivingRelations)}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 border-t border-[#ECE7DD] pt-4 md:grid-cols-2 dark:border-[#24362C]">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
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
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1B3B2B] hover:underline dark:text-[#9EDBBA]"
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
                  <p className="text-xs font-semibold text-[#34423A] dark:text-[#D5E1DA]">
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
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1B3B2B] hover:underline dark:text-[#9EDBBA]"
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

          {(member.biography || member.life_story || member.achievements || member.notes) && (
            <section className="space-y-3 border-t border-[#ECE7DD] pt-5 dark:border-[#24362C]">
              <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                Riwayat Hidup & Catatan Keluarga
              </h3>
              {member.biography && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72] dark:text-[#92A69B]">Biografi</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831] dark:text-[#CBD7D0]">
                    {member.biography}
                  </p>
                </div>
              )}
              {member.life_story && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72] dark:text-[#92A69B]">Cerita Kehidupan</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831] dark:text-[#CBD7D0]">
                    {member.life_story}
                  </p>
                </div>
              )}
              {member.achievements && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72] dark:text-[#92A69B]">Prestasi & Pencapaian</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831] dark:text-[#CBD7D0]">
                    {member.achievements}
                  </p>
                </div>
              )}
              {member.notes && (
                <div>
                  <p className="text-xs font-semibold text-[#6D7B72] dark:text-[#92A69B]">Catatan Keluarga</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#2C3831] dark:text-[#CBD7D0]">
                    {member.notes}
                  </p>
                </div>
              )}
            </section>
          )}

          <section className="space-y-3 border-t border-[#ECE7DD] pt-5 dark:border-[#24362C]">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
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
                    className="overflow-hidden rounded-xl border border-[#E4DFD5] bg-[#FAF7F0] dark:border-[#283B31] dark:bg-[#1A2720]"
                  >
                    {isSafeHttpUrl(item.image_url) && (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-28 w-full object-cover"
                      />
                    )}
                    <p className="truncate px-2.5 py-2 text-xs font-medium text-[#1A241E] dark:text-[#ECF1EE]">
                      {item.title}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-[#ECE7DD] pt-5 dark:border-[#24362C]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-serif text-base font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
                Arsip & Dokumen ({memberDocs.length})
              </h3>
              {canEdit && (
                <div className="flex items-center gap-2">
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as DocumentType)}
                    className="rounded-lg border border-[#DCD5C9] bg-white px-2.5 py-1.5 text-xs text-[#34423A] dark:border-[#2F4237] dark:bg-[#101914] dark:text-[#EDF3EF]"
                  >
                    <option value="birth_certificate">Akta Kelahiran</option>
                    <option value="marriage_certificate">Akta Pernikahan</option>
                    <option value="deed">Surat / Sertifikat</option>
                    <option value="letter">Surat / Manuskrip</option>
                    <option value="archive">Arsip Keluarga</option>
                  </select>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1B3B2B] bg-white px-3 py-1.5 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#4D8A6B] dark:bg-[#18261F] dark:text-[#9EDBBA]">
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
              )}
            </div>

            {memberDocs.length === 0 ? (
              <p className="text-sm text-[#7A877F]">Belum ada dokumen terlampir.</p>
            ) : (
              <div className="divide-y divide-[#ECE7DD] rounded-xl border border-[#E4DFD5] dark:divide-[#24362C] dark:border-[#24362C]">
                {memberDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-[#7A5C43] dark:text-[#D1AA89]" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#1A241E] dark:text-[#ECF1EE]">{doc.document_name}</p>
                        <p className="text-xs text-[#6D7B72] dark:text-[#92A69B]">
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
                          className="rounded-lg border border-[#DCD5C9] px-2.5 py-1 text-xs font-medium text-[#1B3B2B] hover:bg-[#F3EFE6] dark:border-[#2F4237] dark:text-[#9EDBBA]"
                        >
                          Buka
                        </a>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc)}
                          className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          title="Hapus dokumen"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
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
