import { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { DeleteMemberConfirmModal } from './components/layout/ConfirmModal';
import { SetupNotice } from './components/layout/SetupNotice';
import { MemberDetailModal } from './components/members/MemberDetailModal';
import { MemberFormModal, type PresetRelationContext } from './components/members/MemberFormModal';
import { useFamilyData } from './hooks/useFamilyData';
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
  const {
    members,
    relationships,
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
  } = useFamilyData();

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [treeFocusMemberId, setTreeFocusMemberId] = useState<string | null>(null);
  const [membersFilter, setMembersFilter] = useState<MemberListFilter | null>(null);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [presetRelation, setPresetRelation] = useState<PresetRelationContext | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemberKinship | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openAddMember = (preset: PresetRelationContext | null = null) => {
    setEditingMember(null);
    setPresetRelation(preset);
    setFormModalOpen(true);
  };

  const openEditMember = (member: FamilyMember) => {
    setPresetRelation(null);
    setEditingMember(member);
    setFormModalOpen(true);
  };

  const handleFocusOnTree = (memberId: string) => {
    setDetailMemberId(null);
    setTreeFocusMemberId(memberId);
    setActiveSection('tree');
  };

  const handleConfirmDeleteMember = async (cleanupDirectRelations: boolean) => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await safelyDeleteFamilyMember(
        deleteTarget.member.id,
        deleteTarget.member.full_name,
        cleanupDirectRelations
      );
      notify('success', `${deleteTarget.member.full_name} berhasil dihapus tanpa memengaruhi anggota lain.`);
      if (detailMemberId === deleteTarget.member.id) {
        setDetailMemberId(null);
      }
      setDeleteTarget(null);
      await refreshData(true);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus anggota.');
    } finally {
      setDeleting(false);
    }
  };

  const detailKinship = detailMemberId
    ? getMemberKinship(detailMemberId, kinshipGraph, settings?.generation_labels)
    : null;

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={(sec) => {
        if (sec !== 'members') setMembersFilter(null);
        setActiveSection(sec);
      }}
      settings={settings}
      totalMembers={members.length}
      loading={loading}
      onRefresh={() => refreshData(false)}
      onAddMember={() => openAddMember(null)}
      toasts={toasts}
      onDismissToast={dismissToast}
    >
      {error && <SetupNotice error={error} onRetry={() => refreshData(false)} />}

      {activeSection === 'dashboard' && (
        <Dashboard
          members={members}
          marriages={marriages}
          activityLogs={activityLogs}
          settings={settings}
          graph={kinshipGraph}
          loading={loading}
          onNavigate={setActiveSection}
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
          members={members}
          marriages={marriages}
          settings={settings}
          graph={kinshipGraph}
          initialFocusMemberId={treeFocusMemberId}
          onOpenFullProfile={(id) => setDetailMemberId(id)}
          onQuickAddRelation={(role, target) =>
            openAddMember({ relationRole: role, targetMember: target })
          }
          onAddFirstMember={() => openAddMember(null)}
          onDataChanged={() => refreshData(true)}
          onNotify={notify}
        />
      )}

      {activeSection === 'members' && (
        <Members
          members={members}
          settings={settings}
          graph={kinshipGraph}
          initialFilter={membersFilter}
          onAddMember={() => openAddMember(null)}
          onEditMember={openEditMember}
          onViewMember={(id) => setDetailMemberId(id)}
          onDeleteMember={(k) => setDeleteTarget(k)}
          onFocusOnTree={handleFocusOnTree}
        />
      )}

      {activeSection === 'relationships' && (
        <Relationships
          members={members}
          relationships={relationships}
          marriages={marriages}
          graph={kinshipGraph}
          onDataChanged={() => refreshData(true)}
          onNotify={notify}
        />
      )}

      {activeSection === 'generations' && (
        <Generations
          members={members}
          settings={settings}
          graph={kinshipGraph}
          onOpenMemberDetail={(id) => setDetailMemberId(id)}
          onFocusOnTree={handleFocusOnTree}
          onDataChanged={() => refreshData(true)}
          onNotify={notify}
        />
      )}

      {activeSection === 'gallery' && (
        <Gallery
          members={members}
          gallery={gallery}
          documents={documents}
          onDataChanged={() => refreshData(true)}
          onNotify={notify}
        />
      )}

      {activeSection === 'timeline' && (
        <Timeline
          members={members}
          events={events}
          onDataChanged={() => refreshData(true)}
          onNotify={notify}
        />
      )}

      {activeSection === 'settings' && (
        <Settings
          settings={settings}
          onDataChanged={() => refreshData(true)}
          onNotify={notify}
        />
      )}

      {/* Add / Edit Member Modal */}
      <MemberFormModal
        open={formModalOpen}
        editMember={editingMember}
        presetRelation={presetRelation}
        allMembers={members}
        graph={kinshipGraph}
        onClose={() => setFormModalOpen(false)}
        onSaved={() => refreshData(true)}
        onNotify={notify}
      />

      {/* Full Member Profile Modal */}
      <MemberDetailModal
        kinship={detailKinship}
        gallery={gallery}
        documents={documents}
        graph={kinshipGraph}
        customLabels={settings?.generation_labels}
        onClose={() => setDetailMemberId(null)}
        onSelectMember={(id) => setDetailMemberId(id)}
        onEdit={(m) => {
          setDetailMemberId(null);
          openEditMember(m);
        }}
        onDelete={(k) => setDeleteTarget(k)}
        onFocusOnTree={handleFocusOnTree}
        onDataChanged={() => refreshData(true)}
        onNotify={notify}
      />

      {/* Safe Delete Confirmation Modal */}
      <DeleteMemberConfirmModal
        kinship={deleteTarget}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteMember}
      />
    </AppShell>
  );
}
