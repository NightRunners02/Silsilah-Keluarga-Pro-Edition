import { AlertTriangle, X } from 'lucide-react';
import { useState } from 'react';
import type { MemberKinship } from '../../types/family';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  danger = true,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-[#E4DFD5] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 rounded-lg p-2 ${
                danger ? 'bg-red-50 text-red-700' : 'bg-[#1B3B2B]/10 text-[#1B3B2B]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1A241E]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#526058]">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-[#64726A] hover:bg-[#F3EFE6]"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-[#D9D2C5] bg-white px-4 py-2 text-sm font-medium text-[#34423A] hover:bg-[#F8F6F1] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50 ${
              danger
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-[#1B3B2B] hover:bg-[#132B1F]'
            }`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteMemberModalProps {
  kinship: MemberKinship | null;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (cleanupDirectRelations: boolean) => void;
}

export function DeleteMemberConfirmModal({
  kinship,
  loading = false,
  onCancel,
  onConfirm,
}: DeleteMemberModalProps) {
  const [cleanupMode, setCleanupMode] = useState<'detach' | 'keep'>('detach');

  if (!kinship) return null;

  const hasRelations =
    kinship.spouses.length > 0 ||
    kinship.children.length > 0 ||
    kinship.parents.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142019]/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-xl border border-[#E4DFD5] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-red-50 p-2 text-red-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1A241E]">
                Hapus Anggota Keluarga?
              </h3>
              <p className="mt-1 text-sm text-[#526058]">
                Anda akan menghapus <strong className="text-[#1A241E]">{kinship.member.full_name}</strong>.
                Anggota keluarga lain tidak akan ikut terhapus.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-[#64726A] hover:bg-[#F3EFE6]"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {hasRelations && (
          <div className="mt-4 rounded-lg border border-[#E4DFD5] bg-[#FAF7F0] p-4 text-sm text-[#34423A]">
            <p className="font-semibold text-[#7A5C43]">
              Relasi Keluarga yang Masih Terhubung:
            </p>
            <ul className="mt-2 space-y-1 text-xs text-[#49574F]">
              {kinship.parents.length > 0 && (
                <li>
                  Orang tua: {kinship.parents.map((p) => p.full_name).join(', ')}
                </li>
              )}
              {kinship.spouses.length > 0 && (
                <li>
                  Pasangan: {kinship.spouses.map((s) => s.member.full_name).join(', ')}
                </li>
              )}
              {kinship.children.length > 0 && (
                <li>
                  Anak ({kinship.children.length}):{' '}
                  {kinship.children.map((c) => c.full_name).join(', ')}
                </li>
              )}
            </ul>

            <div className="mt-3 space-y-2 border-t border-[#E4DFD5] pt-3">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                <input
                  type="radio"
                  name="deleteRelMode"
                  checked={cleanupMode === 'detach'}
                  onChange={() => setCleanupMode('detach')}
                  className="mt-0.5 accent-[#1B3B2B]"
                />
                <span>
                  <strong className="text-[#1A241E]">Lepaskan relasi terhubung dengan aman</strong> —{' '}
                  Hapus tautan orang tua/pasangan yang merujuk anggota ini agar struktur Family Tree tetap utuh.
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                <input
                  type="radio"
                  name="deleteRelMode"
                  checked={cleanupMode === 'keep'}
                  onChange={() => setCleanupMode('keep')}
                  className="mt-0.5 accent-[#1B3B2B]"
                />
                <span>
                  <strong className="text-[#1A241E]">Hapus langsung via cascade database</strong> —{' '}
                  Pertahankan semua anggota lain; hanya catatan relasi milik anggota ini yang dihapus.
                </span>
              </label>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-[#D9D2C5] bg-white px-4 py-2 text-sm font-medium text-[#34423A] hover:bg-[#F8F6F1] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onConfirm(cleanupMode === 'detach')}
            disabled={loading}
            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50"
          >
            {loading ? 'Menghapus...' : 'Ya, Hapus Anggota'}
          </button>
        </div>
      </div>
    </div>
  );
}
