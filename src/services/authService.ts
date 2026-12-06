import { getReadableSupabaseError, setSupabaseSessionToken, supabase } from '../lib/supabase';
import type { AppUser, AuthUserSession, Family, FamilyMember } from '../types/family';

export interface AuthBootstrapStatus {
  has_admin: boolean;
  families: Family[];
}

export interface LoginRpcResponse {
  token: string;
  user: AuthUserSession;
}

export async function getAuthBootstrapStatus(): Promise<AuthBootstrapStatus> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('get_auth_bootstrap_status');
  if (error) throw new Error(getReadableSupabaseError(error));
  return data as AuthBootstrapStatus;
}

export async function claimInitialAdmin(input: {
  password: string;
  email?: string;
  fullName?: string;
}): Promise<LoginRpcResponse> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('claim_initial_admin', {
    p_password: input.password,
    p_email: input.email?.trim() || null,
    p_full_name: input.fullName?.trim() || 'Administrator Utama',
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  const res = data as LoginRpcResponse;
  setSupabaseSessionToken(res.token);
  return res;
}

export async function loginAppUser(input: {
  loginMode: 'admin' | 'family';
  password: string;
  identifier?: string;
  familyId?: string | null;
}): Promise<LoginRpcResponse> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('login_app_user', {
    p_login_mode: input.loginMode,
    p_password: input.password,
    p_identifier: input.identifier?.trim() || null,
    p_family_id: input.familyId || null,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  const res = data as LoginRpcResponse;
  setSupabaseSessionToken(res.token);
  return res;
}

export async function openPublicFamilySession(familyId: string): Promise<LoginRpcResponse> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('open_public_family_session', {
    p_family_id: familyId,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  const res = data as LoginRpcResponse;
  setSupabaseSessionToken(res.token);
  return res;
}

export async function switchAdminFamily(familyId: string): Promise<AuthUserSession> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('switch_admin_family', {
    p_family_id: familyId,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  return {
    id: data.user_id ?? null,
    role: data.role,
    family_id: data.family_id,
    full_name: data.full_name,
    email: data.email,
    username: data.username,
    member_id: data.member_id ?? null,
  };
}

export async function logoutAppSession(): Promise<void> {
  if (supabase) {
    try {
      await supabase.rpc('logout_app_session');
    } catch {
      // Ignore logout network error
    }
  }
  setSupabaseSessionToken(null);
}

export async function adminListUsers(): Promise<AppUser[]> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('admin_list_users');
  if (error) throw new Error(getReadableSupabaseError(error));
  return (data || []) as AppUser[];
}

export async function adminUpsertUser(input: {
  id?: string | null;
  role: 'admin' | 'kepala_keluarga' | 'anggota';
  family_id: string | null;
  member_id?: string | null;
  full_name: string;
  username?: string | null;
  email?: string | null;
  password?: string | null;
  is_active?: boolean;
}): Promise<AppUser> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('admin_upsert_user', {
    p_id: input.id || null,
    p_role: input.role,
    p_family_id: input.family_id || null,
    p_member_id: input.member_id || null,
    p_full_name: input.full_name.trim(),
    p_username: input.username?.trim() || null,
    p_email: input.email?.trim() || null,
    p_password: input.password || null,
    p_is_active: input.is_active ?? true,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  return data as AppUser;
}

export async function adminDeleteUser(userId: string): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase.rpc('admin_delete_user', {
    p_user_id: userId,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
}

export async function adminCreateFamily(input: {
  name: string;
  description?: string | null;
  allowPublicRead?: boolean;
}): Promise<Family> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('admin_create_family', {
    p_name: input.name.trim(),
    p_description: input.description?.trim() || null,
    p_allow_public_read: input.allowPublicRead ?? true,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  return data as Family;
}

export async function adminUpdateFamily(input: {
  familyId: string;
  name: string;
  description?: string | null;
  allowPublicRead: boolean;
}): Promise<Family> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('admin_update_family', {
    p_family_id: input.familyId,
    p_name: input.name.trim(),
    p_description: input.description?.trim() || null,
    p_allow_public_read: input.allowPublicRead,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  return data as Family;
}

export async function adminDeleteFamily(familyId: string): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase.rpc('admin_delete_family', {
    p_family_id: familyId,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
}

export async function adminAssignFamilyHead(input: {
  familyId: string;
  memberId?: string | null;
  userId?: string | null;
}): Promise<Family> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('admin_assign_family_head', {
    p_family_id: input.familyId,
    p_member_id: input.memberId || null,
    p_user_id: input.userId || null,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  return data as Family;
}

export async function adminChangeOwnPassword(input: {
  currentPassword: string;
  newPassword: string;
  newEmail?: string | null;
}): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase.rpc('admin_change_own_password', {
    p_current_password: input.currentPassword,
    p_new_password: input.newPassword,
    p_new_email: input.newEmail?.trim() || null,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
}

export async function updateOwnMemberPhoto(photoUrl: string | null): Promise<FamilyMember> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase.rpc('update_own_member_photo', {
    p_photo_url: photoUrl || null,
  });
  if (error) throw new Error(getReadableSupabaseError(error));
  return data as FamilyMember;
}
