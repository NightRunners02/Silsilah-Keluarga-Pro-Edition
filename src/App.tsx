import { KeyRound, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { DeleteMemberConfirmModal } from './components/layout/ConfirmModal';
import { LoginModal } from './components/layout/LoginModal';
import { SetupNotice } from './components/layout/SetupNotice';
import { MemberDetailModal } from './components/members/MemberDetailModal';
import { MemberFormModal, type PresetRelationContext } from './components/members/MemberFormModal';
import { useAuth } from './hooks/useAuth';
import { useFamilyData } from './hooks/useFamilyData';
import { useTheme } from './hooks/useTheme';
import { isSupabaseConfigured } from './lib/supabase';
import { AdminDashboard } from './pages/AdminDashboard';
import { Dashboard, type MemberListFilter } from './pages/Dashboard';
import { FamilyTreePage } from './pages/FamilyTreePage';
import { Gallery } from './pages/Gallery';
import { Generations } from './pages/Generations';
import { Members } from './pages/Members';
import { Relationships } from './pages/Relationships';
import { Settings } from './pages/Settings';
import { Timeline } from './pages/Timeline';
import { safelyDeleteFamilyMember } from './services/relationshipService';
import type { FamilyMember, MemberKinship, NavSection } from './types/family';
import { getMemberKinship } from './utils/kinship';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    session,
    hasAdmin,
    families,
    activeFamilyId,
    activeFamily,
    isAdmin,
    canEditFamily,
    canManageSettings,
    authLoading,
    authError,
    bootstrapAuth,
    reloadFamilies,
    claimAdmin,
    login,
    switchFamily,
    logout,
  } = useAuth();

  const {
    members,
    generations,
    relationships,
    guardians,
    marriages,
    events,
    gallery,
    documents,
    settings,
    activityLogs,
    kinshipGraph,
    loading,
    error,
    toasts,
    notify,
    dismissToast,
    refreshData,
    upsertMemberInState,
    updateSettingsInState,
  } = useFamilyData(activeFamilyId);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [treeFocusMemberId, setTreeFocusMemberId] = useState<string | null>(null);
  const [membersFilter, setMembersFilter] = useState<MemberListFilter | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [returnDetailAfterEditId, setReturnDetailAfterEditId] = useState<string | null>(null);
  const [presetRelation, setPresetRelation] = useState<PresetRelationContext | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemberKinship | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (activeSection === 'admin' && !isAdmin) {
      setActiveSection('dashboard');
    }
  }, [activeSection, isAdmin]);

  const handleSelectSection = (sec: NavSection) => {
    if (sec === 'admin' && !isAdmin) {
      notify('error', 'Halaman Dashboard Admin hanya dapat diakses oleh Admin.');
      return;
    }
    if (sec !== 'members') setMembersFilter(null);
    setActiveSection(sec);
  };

  const openAddMember = (preset: PresetRelationContext | null = null) => {
    if (!canEditFamily) {
      notify('error', 'Anda tidak memiliki izin menambah atau mengubah data keluarga.');
      return;
    }
    setEditingMember(null);
    setReturnDetailAfterEditId(null);
    setPresetRelation(preset);
    setFormModalOpen(true);
  };

  const openEditMember = (member: FamilyMember, returnToDetail = false) => {
    if (!canEditFamily) {
      notify('error', 'Anda tidak memiliki izin mengubah data anggota.');
      return;
    }
    setPresetRelation(null);
    setEditingMember(member);
    setReturnDetailAfterEditId(returnToDetail ? member.id : null);
    setFormModalOpen(true);
  };

  const handleRequestDeleteMember = (kinship: MemberKinship) => {
    if (!canEditFamily) {
      notify('error', 'Anda tidak memiliki izin menghapus data anggota.');
      return;
    }
    setDeleteTarget(kinship);
  };

  const handleFocusOnTree = (memberId: string) => {
    setDetailMemberId(null);
    setTreeFocusMemberId(memberId);
    setActiveSection('tree');
  };

  const handleSwitchFamily = async (familyId: string) => {
    try {
      await switchFamily(familyId);
      setDetailMemberId(null);
      setTreeFocusMemberId(null);
      setDeleteTarget(null);
      setFormModalOpen(false);
      notify('info', 'Pohon keluarga aktif berhasil diganti.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal berpindah pohon keluarga.');
    }
  };

  const handleLogout = async () => {
    await logout();
    setActiveSection('dashboard');
    setFormModalOpen(false);
    setDeleteTarget(null);
    setDetailMemberId(null);
    notify('info', 'Anda telah keluar dari sesi akun.');
  };

  const handleSyncRefresh = async () => {
    await bootstrapAuth();
    await refreshData(false, false);
  };

  const handleConfirmDeleteMember = async (cleanupDirectRelations: boolean) => {
    if (!deleteTarget || !activeFamilyId || !canEditFamily) return;
    setDeleting(true);
    try {
      await safelyDeleteFamilyMember(
        activeFamilyId,
        deleteTarget.member.id,
        deleteTarget.member.full_name,
        cleanupDirectRelations
      );
      notify(
        'success',
        `${deleteTarget.member.full_name} berhasil dihapus tanpa memengaruhi anggota lain.`
      );
      if (detailMemberId === deleteTarget.member.id) {
        setDetailMemberId(null);
      }
      setDeleteTarget(null);
      await refreshData(true, true);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus anggota.');
    } finally {
      setDeleting(false);
    }
  };

  const detailKinship = detailMemberId
    ? getMemberKinship(detailMemberId, kinshipGraph, settings?.generation_labels)
    : null;

  const combinedError = authError || error;
  const requiresPrivateLogin =
    !authLoading && !activeFamilyId && isSupabaseConfigured && !combinedError;
  const activeFamilyName =
    settings?.family_name || activeFamily?.name || 'Silsilah Keluarga Besar';
  const activeHeadMemberId = activeFamily?.head_member_id || null;
  const activeHeadName = activeFamily?.head_name || null;

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      settings={settings}
      families={families}
      activeFamily={activeFamily}
      session={session}
      isAdmin={isAdmin}
      theme={theme}
      onToggleTheme={toggleTheme}
      onOpenLogin={() => setLoginModalOpen(true)}
      onOpenOwnProfile={(memberId) => setDetailMemberId(memberId)}
      onLogout={handleLogout}
      onSwitchFamily={handleSwitchFamily}
      totalMembers={members.length}
      loading={loading || authLoading}
      onRefresh={handleSyncRefresh}
      toasts={toasts}
      onDismissToast={dismissToast}
    >
      {combinedError && <SetupNotice error={combinedError} onRetry={handleSyncRefresh} />}

      {requiresPrivateLogin ? (
        <div className="mx-auto my-12 max-w-md rounded-2xl border border-[#E4DFD5] bg-white p-8 text-center shadow-sm dark:border-[#24362C] dark:bg-[#15201A]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#1B3B2B] text-white dark:bg-[#2E5D46]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-serif text-xl font-semibold text-[#1B3B2B] dark:text-[#ECF1EE]">
            Pohon Keluarga Bersifat Privat
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#526058] dark:text-[#9CB0A4]">
            Akses baca publik saat ini dinonaktifkan. Silakan masuk sebagai Admin, Kepala Keluarga, atau Anggota terdaftar untuk melihat silsilah keluarga.
          </p>
          <button
            type="button"
            onClick={() => setLoginModalOpen(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#132B1F] dark:bg-[#2E5D46]"
          >
            <KeyRound className="h-4 w-4" />
            <span>Masuk Akun Admin / Keluarga</span>
          </button>
        </div>
      ) : (
        <>
          {activeSection === 'dashboard' && (
            <Dashboard
              canEdit={canEditFamily}
              theme={theme}
              activeFamily={activeFamily}
              members={members}
              marriages={marriages}
              activityLogs={activityLogs}
              settings={settings}
              graph={kinshipGraph}
              loading={loading || authLoading}
              onNavigate={handleSelectSection}
              onOpenMembersWithFilter={(filter) => {
                setMembersFilter(filter);
                setActiveSection('members');
              }}
              onOpenMemberDetail={(id) => setDetailMemberId(id)}
              onFocusMemberOnTree={handleFocusOnTree}
              onAddMember={() => openAddMember(null)}
            />
          )}

          {activeSection === 'tree' && (
            <FamilyTreePage
              familyId={activeFamilyId}
              canEdit={canEditFamily}
              currentUserMemberId={session?.member_id || null}
              theme={theme}
              members={members}
              marriages={marriages}
              settings={settings}
              headMemberId={activeHeadMemberId}
              headName={activeHeadName}
              graph={kinshipGraph}
              initialFocusMemberId={treeFocusMemberId}
              onOpenFullProfile={(id) => setDetailMemberId(id)}
              onQuickAddRelation={(role, target) =>
                openAddMember({ relationRole: role, targetMember: target })
              }
              onAddFirstMember={() => openAddMember(null)}
              onMemberUpdated={(updatedMember) => {
                upsertMemberInState(updatedMember);
                if (updatedMember.id === activeHeadMemberId) {
                  void reloadFamilies();
                }
                void refreshData(true, true);
              }}
              onNotify={notify}
            />
          )}

          {activeSection === 'members' && (
            <Members
              canEdit={canEditFamily}
              familyName={activeFamilyName}
              headName={activeHeadName}
              headMemberId={activeHeadMemberId}
              members={members}
              settings={settings}
              graph={kinshipGraph}
              initialFilter={membersFilter}
              onAddMember={() => openAddMember(null)}
              onEditMember={openEditMember}
              onViewMember={(id) => setDetailMemberId(id)}
              onDeleteMember={handleRequestDeleteMember}
              onFocusOnTree={handleFocusOnTree}
            />
          )}

          {activeSection === 'relationships' && (
            <Relationships
              familyId={activeFamilyId}
              familyName={activeFamilyName}
              headName={activeHeadName}
              canEdit={canEditFamily}
              members={members}
              relationships={relationships}
              guardians={guardians}
              marriages={marriages}
              graph={kinshipGraph}
              onDataChanged={() => refreshData(true, true)}
              onNotify={notify}
            />
          )}

          {activeSection === 'generations' && (
            <Generations
              familyId={activeFamilyId}
              canEdit={canEditFamily}
              members={members}
              generations={generations}
              settings={settings}
              graph={kinshipGraph}
              onOpenMemberDetail={(id) => setDetailMemberId(id)}
              onFocusOnTree={handleFocusOnTree}
              onDataChanged={() => refreshData(true, true)}
              onNotify={notify}
            />
          )}

          {activeSection === 'gallery' && (
            <Gallery
              familyId={activeFamilyId}
              canEdit={canEditFamily}
              members={members}
              gallery={gallery}
              documents={documents}
              onDataChanged={() => refreshData(true, true)}
              onNotify={notify}
            />
          )}

          {activeSection === 'timeline' && (
            <Timeline
              familyId={activeFamilyId}
              canEdit={canEditFamily}
              members={members}
              events={events}
              onDataChanged={() => refreshData(true, true)}
              onNotify={notify}
            />
          )}

          {activeSection === 'settings' && (
            <Settings
              familyId={activeFamilyId}
              canManageSettings={canManageSettings}
              settings={settings}
              onSettingsUpdated={updateSettingsInState}
              onDataChanged={async () => {
                await reloadFamilies();
                await refreshData(true, true);
              }}
              onNotify={notify}
            />
          )}

          {activeSection === 'admin' && isAdmin && (
            <AdminDashboard
              families={families}
              activeFamilyId={activeFamilyId}
              activeFamilyMembers={members}
              onSwitchFamily={handleSwitchFamily}
              onFamiliesUpdated={async () => {
                await reloadFamilies();
                await refreshData(true, true);
              }}
              onNotify={notify}
            />
          )}
        </>
      )}

      {/* Login Modal */}
      <LoginModal
        open={loginModalOpen}
        hasAdmin={hasAdmin}
        families={families}
        activeFamilyId={activeFamilyId}
        currentSession={session}
        onClose={() => setLoginModalOpen(false)}
        onClaimAdmin={claimAdmin}
        onLogin={login}
        onSuccessNotify={(msg) => notify('success', msg)}
      />

      {/* Add / Edit Member Modal */}
      <MemberFormModal
        open={formModalOpen && canEditFamily}
        familyId={activeFamilyId}
        editMember={editingMember}
        presetRelation={presetRelation}
        allMembers={members}
        graph={kinshipGraph}
        onClose={() => {
          setFormModalOpen(false);
          setEditingMember(null);
          setReturnDetailAfterEditId(null);
        }}
        onSaved={(savedMember) => {
          upsertMemberInState(savedMember);
          if (returnDetailAfterEditId === savedMember.id) {
            setDetailMemberId(savedMember.id);
          }
          setReturnDetailAfterEditId(null);
          if (savedMember.id === activeHeadMemberId) {
            void reloadFamilies();
          }
          void refreshData(true, true);
        }}
        onNotify={notify}
      />

      {/* Full Member Profile Modal */}
      <MemberDetailModal
        familyId={activeFamilyId}
        familyName={activeFamilyName}
        headMemberId={activeHeadMemberId}
        currentUserMemberId={session?.member_id || null}
        canEdit={canEditFamily}
        kinship={detailKinship}
        gallery={gallery}
        documents={documents}
        graph={kinshipGraph}
        customLabels={settings?.generation_labels}
        onClose={() => setDetailMemberId(null)}
        onSelectMember={(id) => setDetailMemberId(id)}
        onEdit={(m) => {
          setDetailMemberId(null);
          openEditMember(m, true);
        }}
        onDelete={handleRequestDeleteMember}
        onFocusOnTree={handleFocusOnTree}
        onMemberUpdated={(updatedMember) => {
          upsertMemberInState(updatedMember);
          if (updatedMember.id === activeHeadMemberId) {
            void reloadFamilies();
          }
        }}
        onDataChanged={() => refreshData(true, true)}
        onNotify={notify}
      />

      {/* Safe Delete Confirmation Modal */}
      <DeleteMemberConfirmModal
        kinship={canEditFamily ? deleteTarget : null}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteMember}
      />
    </AppShell>
  );
}
