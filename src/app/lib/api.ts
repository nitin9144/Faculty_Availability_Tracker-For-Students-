import { projectId, publicAnonKey } from '/utils/supabase/info';
import { createAuthenticatedSupabase } from './supabase';

const BASE = `https://${projectId}.supabase.co/functions/v1/make-server-8e27595f`;
const CHAT_API_BASE = (
  import.meta.env.VITE_CHAT_API_URL || 'https://faculty-availability-tracker-api-1.onrender.com'
).replace(/\/$/, '');

async function request<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? publicAnonKey}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `Request failed with status ${res.status}`);
  return data as T;
}

export interface StudentUser {
  name: string;
  email: string;
  role: 'student';
}

export interface StoredChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StoredChatConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: StoredChatMessage[];
}

async function listChatSessions(accessToken: string): Promise<StoredChatConversation[]> {
  const client = createAuthenticatedSupabase(accessToken);
  const { data: sessions, error: sessionsError } = await client
    .from('chat_sessions')
    .select('id, title, updated_at')
    .order('updated_at', { ascending: false });

  if (sessionsError) throw new Error(sessionsError.message);
  const sessionRows = sessions ?? [];
  if (!sessionRows.length) return [];

  const { data: messages, error: messagesError } = await client
    .from('chat_messages')
    .select('id, session_id, role, content')
    .in('session_id', sessionRows.map((session) => session.id))
    .order('id', { ascending: true });

  if (messagesError) throw new Error(messagesError.message);

  const messagesBySession = new Map<string, StoredChatMessage[]>();
  for (const message of messages ?? []) {
    const conversationMessages = messagesBySession.get(message.session_id) ?? [];
    conversationMessages.push({
      role: message.role,
      content: message.content,
    });
    messagesBySession.set(message.session_id, conversationMessages);
  }

  return sessionRows.map((session) => ({
    id: session.id,
    title: session.title,
    updatedAt: session.updated_at,
    messages: messagesBySession.get(session.id) ?? [],
  }));
}

async function createChatSession(accessToken: string): Promise<StoredChatConversation> {
  const { data, error } = await createAuthenticatedSupabase(accessToken)
    .from('chat_sessions')
    .insert({ title: 'New conversation' })
    .select('id, title, updated_at')
    .single();

  if (error) throw new Error(error.message);
  if (!data) throw new Error('The chat service returned no session record.');

  return {
    id: data.id,
    title: data.title,
    updatedAt: data.updated_at,
    messages: [],
  };
}

async function deleteChatSession(accessToken: string, sessionId: string): Promise<void> {
  const { error } = await createAuthenticatedSupabase(accessToken)
    .from('chat_sessions')
    .delete()
    .eq('id', sessionId);

  if (error) throw new Error(error.message);
}

async function saveChatMessage(
  accessToken: string,
  sessionId: string,
  role: StoredChatMessage['role'],
  content: string,
): Promise<void> {
  const { error } = await createAuthenticatedSupabase(accessToken)
    .from('chat_messages')
    .insert({ session_id: sessionId, role, content });

  if (error) throw new Error(error.message);
}

async function sendChatMessage(
  sessionId: string,
  message: string,
  accessToken: string,
): Promise<{ reply: string }> {
  const response = await fetch(`${CHAT_API_BASE}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      apikey: publicAnonKey,
    },
    body: JSON.stringify({ session_id: sessionId, message }),
  });
  const data: unknown = await response.json();

  if (!response.ok) {
    const detail =
      typeof data === 'object' && data !== null && 'detail' in data && typeof data.detail === 'string'
        ? data.detail
        : `Chat request failed with status ${response.status}`;
    throw new Error(detail);
  }

  if (typeof data !== 'object' || data === null || !('reply' in data) || typeof data.reply !== 'string') {
    throw new Error('The chat service returned an invalid response.');
  }

  return { reply: data.reply };
}

export interface FacultyProfile {
  name: string;
  email: string;
  role: 'faculty';
  department: string;
  designation: string;
  employeeId?: string;
  phone?: string;
  officeRoom?: string;
  status: 'available' | 'busy' | 'offline' | 'on-leave';
  location?: string;
  availableUntil?: string;
  statusNote?: string;
  updatedAt?: string;
  leaveDate?: string;
  isMock?: boolean;
}

export interface NotificationRequest {
  id: string;
  studentEmail: string;
  studentName: string;
  facultyEmail: string;
  facultyName: string;
  phone: string;
  status: 'pending' | 'notified';
  createdAt: string;
  notifiedAt?: string;
}

export const api = {
  chat: {
    listSessions: listChatSessions,
    createSession: createChatSession,
    deleteSession: deleteChatSession,
    saveMessage: saveChatMessage,
    send: sendChatMessage,
  },

  auth: {
    studentRegister: (data: {
      name: string; email: string; rollNo: string; course: string; year: string; password: string;
    }) => request<{ success: boolean; token: string; user: StudentUser }>('POST', '/auth/student/register', data),

    studentLogin: (email: string, password: string) =>
      request<{ success: boolean; token: string; user: StudentUser }>('POST', '/auth/student/login', { email, password }),

    facultyRegister: (data: {
      name: string; email: string; employeeId: string; department: string; designation: string;
      phone: string; officeRoom: string; password: string;
    }) => request<{ success: boolean; token: string; user: FacultyProfile }>('POST', '/auth/faculty/register', data),

    facultyLogin: (email: string, password: string) =>
      request<{ success: boolean; token: string; user: FacultyProfile }>('POST', '/auth/faculty/login', { email, password }),
  },

  faculty: {
    list: () => request<{ faculty: FacultyProfile[] }>('GET', '/faculty'),

    updateStatus: (token: string, data: { status: string; location: string; availableUntil: string; statusNote: string }) =>
      request<{ success: boolean; profile: FacultyProfile; notifiedCount: number }>('PUT', '/faculty/status', data, token),

    setLeave: (token: string, onLeave: boolean) =>
      request<{ success: boolean; profile: FacultyProfile; leaveDate: string | null; notifiedCount: number }>('PUT', '/faculty/leave', { onLeave }, token),

    getTimetable: (token: string) =>
      request<{ timetable: TimetableEntry[] }>('GET', '/faculty/timetable', undefined, token),

    saveTimetable: (token: string, timetable: TimetableEntry[]) =>
      request<{ success: boolean }>('PUT', '/faculty/timetable', { timetable }, token),

    analyzeTimetable: (token: string, image: string) =>
      request<{ timetable: TimetableEntry[]; count: number }>('POST', '/faculty/timetable/analyze', { image }, token),
  },

  notifications: {
    create: (token: string, data: { facultyEmail: string; facultyName: string; phone: string }) =>
      request<{ success: boolean; notification: NotificationRequest }>('POST', '/notifications', data, token),

    getForStudent: (token: string) =>
      request<{ notifications: NotificationRequest[] }>('GET', '/notifications/student', undefined, token),

    cancel: (token: string, id: string) =>
      request<{ success: boolean }>('DELETE', `/notifications/${id}`, undefined, token),

    getForFaculty: (token: string) =>
      request<{ notifications: NotificationRequest[] }>('GET', '/notifications/faculty', undefined, token),

    markNotified: (token: string, id: string) =>
      request<{ success: boolean }>('PUT', `/notifications/${id}/notified`, undefined, token),
  },
};

export interface TimetableEntry {
  id: number;
  day: string;
  startTime: string;
  endTime: string;
  subject: string;
  room: string;
}
