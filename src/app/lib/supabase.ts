import { createClient } from '@supabase/supabase-js';
import { projectId, publicAnonKey } from '/utils/supabase/info';

export const supabase = createClient(
  `https://${projectId}.supabase.co`,
  publicAnonKey,
);

export function createAuthenticatedSupabase(accessToken: string) {
  return createClient(`https://${projectId}.supabase.co`, publicAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  });
}

export type UserRole = 'student' | 'faculty';

export interface StudentMeta {
  role: 'student';
  name: string;
  rollNo: string;
  course: string;
  year: string;
}

export interface FacultyMeta {
  role: 'faculty';
  name: string;
  employeeId: string;
  department: string;
  designation: string;
  phone: string;
  officeRoom: string;
}
