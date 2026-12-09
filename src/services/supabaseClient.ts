import { createClient } from '@supabase/supabase-js';
import { QCStatus } from '../types/lj';
import { StaffAssignment } from './staffDirectory';

const DEFAULT_SUPABASE_URL = 'https://qqitrqthazemtjjaskml.supabase.co';
const DEFAULT_SUPABASE_KEY =
  'sb_publishable_ZHwZi70_AzV8ztNORsg2TA_kHkksx6u';

export const SUPABASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
  DEFAULT_SUPABASE_URL;

export const SUPABASE_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
  DEFAULT_SUPABASE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export interface SharedReportStatus {
  report_id: string;
  student_id: string;
  student_name?: string;
  checkpoint: string;
  qc_status: QCStatus;
  send_status: string;
  qc_by?: string;
  qc_at?: string;
  email_sent_by?: string;
  email_sent_at?: string;
  email_sent_channel?: string;
  zalo_sent_by?: string;
  zalo_sent_at?: string;
  custom_recipient_to?: string;
  custom_recipient_cc?: string;
  custom_strengths?: string;
  custom_improvements?: string;
  qc_note?: string;
  updated_by?: string;
  updated_at?: string;
}

export type TeamRole = 'admin' | 'coordinator' | 'viewer';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  pin: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const INITIAL_TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'member_thao',
    name: 'Thảo Võ',
    email: 'thaovo@axcelavietnam.com',
    role: 'admin',
    pin: '2026', // Mã PIN mặc định cho Admin Thảo (có thể đổi)
    is_active: true,
  },
  {
    id: 'member_thang',
    name: 'Thắng NT',
    email: 'thang.nt@axcelavietnam.com',
    role: 'coordinator',
    pin: '1234',
    is_active: true,
  },
  {
    id: 'member_nhi',
    name: 'Nhi NT',
    email: 'nhi.nt@axcelavietnam.com',
    role: 'coordinator',
    pin: '1234',
    is_active: true,
  },
  {
    id: 'member_quyen',
    name: 'Quyên NM',
    email: 'quyen.nm@axcelavietnam.com',
    role: 'coordinator',
    pin: '1234',
    is_active: true,
  },
  {
    id: 'member_hang',
    name: 'Hằng NT',
    email: 'hang.nt@axcelavietnam.com',
    role: 'coordinator',
    pin: '1234',
    is_active: true,
  },
  {
    id: 'member_admin',
    name: 'Academic Team Admin',
    email: 'academicteam@axcelavietnam.com',
    role: 'admin',
    pin: '8888',
    is_active: true,
  },
];

const COORDINATOR_STORAGE_KEY = 'AXCELA_ACTIVE_COORDINATOR';
const ACTIVE_MEMBER_ID_STORAGE_KEY = 'AXCELA_ACTIVE_MEMBER_ID';

export const DEFAULT_COORDINATORS = INITIAL_TEAM_MEMBERS.map(
  (m) => `${m.name} (${m.email})`
);

export function getActiveMemberId(): string {
  try {
    return (
      localStorage.getItem(ACTIVE_MEMBER_ID_STORAGE_KEY) ||
      INITIAL_TEAM_MEMBERS[0].id
    );
  } catch {
    return INITIAL_TEAM_MEMBERS[0].id;
  }
}

export function setActiveMemberId(memberId: string): void {
  try {
    localStorage.setItem(ACTIVE_MEMBER_ID_STORAGE_KEY, memberId);
  } catch {
    // ignore
  }
}

export async function fetchTeamMembers(): Promise<TeamMember[]> {
  try {
    const { data, error } = await supabase
      .from('lj_team_members')
      .select('*')
      .order('role', { ascending: true })
      .order('name', { ascending: true });

    if (error || !data || data.length === 0) {
      return INITIAL_TEAM_MEMBERS;
    }
    return data.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: (row.role as TeamRole) || 'coordinator',
      pin: row.pin || '1234',
      is_active: row.is_active ?? true,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));
  } catch {
    return INITIAL_TEAM_MEMBERS;
  }
}

export async function saveTeamMember(
  member: TeamMember,
  actorName: string
): Promise<boolean> {
  try {
    const payload = {
      ...member,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase
      .from('lj_team_members')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      console.warn('saveTeamMember error:', error.message);
      return false;
    }

    await logAuditEvent('MEMBER_UPSERT', { memberId: member.id, role: member.role, name: member.name });
    return true;
  } catch (err) {
    console.warn('saveTeamMember exception:', err);
    return false;
  }
}

export async function deleteTeamMember(
  memberId: string,
  actorName: string
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('lj_team_members')
      .delete()
      .eq('id', memberId);

    if (error) {
      console.warn('deleteTeamMember error:', error.message);
      return false;
    }

    await logAuditEvent('MEMBER_DELETED', { memberId });
    return true;
  } catch (err) {
    console.warn('deleteTeamMember exception:', err);
    return false;
  }
}

export function subscribeToTeamMembers(
  onUpdate: () => void
) {
  try {
    const channel = supabase
      .channel('public:lj_team_members')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lj_team_members' },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  } catch {
    return () => {};
  }
}

export function getActiveCoordinator(): string {
  try {
    return (
      localStorage.getItem(COORDINATOR_STORAGE_KEY) || DEFAULT_COORDINATORS[0]
    );
  } catch {
    return DEFAULT_COORDINATORS[0];
  }
}

export function setActiveCoordinator(name: string): void {
  try {
    localStorage.setItem(COORDINATOR_STORAGE_KEY, name.trim());
  } catch {
    // ignore
  }
}

export async function fetchSharedReportStatuses(): Promise<
  Record<string, SharedReportStatus>
> {
  try {
    const { data, error } = await supabase
      .from('lj_reports_status')
      .select('*');
    if (error) {
      console.warn('Supabase fetchSharedReportStatuses error:', error.message);
      return {};
    }
    const map: Record<string, SharedReportStatus> = {};
    (data || []).forEach((row) => {
      if (row.report_id) {
        map[row.report_id] = row as SharedReportStatus;
      }
    });
    return map;
  } catch (err) {
    console.warn('Supabase fetchSharedReportStatuses exception:', err);
    return {};
  }
}

export async function upsertReportStatus(
  status: Partial<SharedReportStatus> & { report_id: string; student_id: string; checkpoint: string }
): Promise<boolean> {
  try {
    const actor = getActiveCoordinator();
    const payload = {
      ...status,
      updated_by: status.updated_by || actor,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase
      .from('lj_reports_status')
      .upsert(payload, { onConflict: 'report_id' });
    if (error) {
      if (error.message.includes('qc_note')) {
        const fallback = { ...payload };
        delete (fallback as any).qc_note;
        await supabase.from('lj_reports_status').upsert(fallback, { onConflict: 'report_id' });
        return true;
      }
      console.warn('Supabase upsertReportStatus error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Supabase upsertReportStatus exception:', err);
    return false;
  }
}

export function subscribeToReportStatuses(
  onUpdate: (updatedRow: SharedReportStatus) => void
) {
  try {
    const channel = supabase
      .channel('public:lj_reports_status')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lj_reports_status' },
        (payload) => {
          if (payload.new && (payload.new as any).report_id) {
            onUpdate(payload.new as SharedReportStatus);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  } catch (err) {
    console.warn('Supabase subscribe error:', err);
    return () => {};
  }
}

export async function fetchSharedStaffDirectory(): Promise<StaffAssignment[] | null> {
  try {
    const { data, error } = await supabase
      .from('lj_staff_assignments')
      .select('*');
    if (error || !data || data.length === 0) return null;
    return data.map((row) => ({
      studentId: row.student_id,
      studentName: row.student_name,
      classLabel: row.class_label,
      teachers: Array.isArray(row.teachers) ? row.teachers : [],
      coaches: Array.isArray(row.coaches) ? row.coaches : [],
    }));
  } catch {
    return null;
  }
}

export async function upsertSharedStaffDirectory(
  assignments: StaffAssignment[]
): Promise<boolean> {
  try {
    const actor = getActiveCoordinator();
    const rows = assignments.map((a) => ({
      student_id: a.studentId,
      student_name: a.studentName,
      class_label: a.classLabel,
      teachers: a.teachers,
      coaches: a.coaches,
      updated_by: actor,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase
      .from('lj_staff_assignments')
      .upsert(rows, { onConflict: 'student_id' });
    if (error) {
      console.warn('Supabase staff upsert error:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function logAuditEvent(
  action: string,
  details?: Record<string, any>,
  reportId?: string,
  studentId?: string
): Promise<void> {
  try {
    const actor = getActiveCoordinator();
    await supabase.from('lj_audit_logs').insert({
      action,
      actor_name: actor,
      report_id: reportId || null,
      student_id: studentId || null,
      details: details || {},
    });
  } catch {
    // Ignore logging failures
  }
}
