import { useState, useEffect } from 'react';
import { api, type FacultyProfile, type NotificationRequest, type TimetableEntry } from '../lib/api';

interface ProfessorDashboardProps {
  faculty: FacultyProfile & { token: string };
  onStatusUpdated: () => void;
}

// ── Schedule helpers (evaluated in IST, the campus timezone) ──────────────────
function istNowParts() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  let hour = get('hour');
  if (hour === '24') hour = '00';
  return {
    day: get('weekday'),
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: parseInt(hour, 10) * 60 + parseInt(get('minute'), 10),
  };
}

function toMinutes(hhmm: string): number | null {
  const [h, m] = (hhmm || '').split(':').map(Number);
  if (Number.isNaN(h)) return null;
  return h * 60 + (Number.isNaN(m) ? 0 : m);
}

function to12h(hhmm: string): string {
  const [hStr, m] = (hhmm || '').split(':');
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m ?? '00'} ${period}`;
}

export function ProfessorDashboard({ faculty, onStatusUpdated }: ProfessorDashboardProps) {
  const todayDate = istNowParts().date;
  const [onLeave, setOnLeave] = useState(faculty.leaveDate === todayDate);
  const [leaveLoading, setLeaveLoading] = useState(false);
  const [notifiedCount, setNotifiedCount] = useState(0);
  const [now, setNow] = useState(istNowParts());

  const [officeHours, setOfficeHours] = useState<TimetableEntry[]>([]);
  const [timetableLoading, setTimetableLoading] = useState(false);
  const [timetableSaving, setTimetableSaving] = useState(false);
  const [timetablePhoto, setTimetablePhoto] = useState<string | null>(null);
  const [timetableMode, setTimetableMode] = useState<'manual' | 'upload'>('manual');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');

  const [pendingNotifications, setPendingNotifications] = useState<NotificationRequest[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);

  useEffect(() => {
    loadTimetable();
    loadPendingNotifications();
    syncLeaveState();
  }, []);

  // Sync today's leave state from the server (login goes straight through Supabase
  // and doesn't carry the KV leave flag, so re-derive it here).
  const syncLeaveState = async () => {
    try {
      const res = await api.faculty.list();
      const me = res.faculty.find((f) => f.email === faculty.email);
      if (me) setOnLeave(me.leaveDate === todayDate);
    } catch (err) {
      console.error('Failed to sync leave state:', err);
    }
  };

  // Keep the live status preview ticking so it reflects class start/end times.
  useEffect(() => {
    const interval = setInterval(() => setNow(istNowParts()), 30000);
    return () => clearInterval(interval);
  }, []);

  const loadTimetable = async () => {
    setTimetableLoading(true);
    try {
      const res = await api.faculty.getTimetable(faculty.token);
      if (res.timetable.length > 0) {
        setOfficeHours(res.timetable);
      } else {
        // Default entries for a fresh account
        setOfficeHours([
          { id: 1, day: 'Monday', startTime: '10:00', endTime: '11:00', subject: '', room: '' },
        ]);
      }
    } catch (err) {
      console.error('Failed to load timetable:', err);
    } finally {
      setTimetableLoading(false);
    }
  };

  const loadPendingNotifications = async () => {
    setNotifLoading(true);
    try {
      const res = await api.notifications.getForFaculty(faculty.token);
      setPendingNotifications(res.notifications);
    } catch (err) {
      console.error('Failed to load faculty notifications:', err);
    } finally {
      setNotifLoading(false);
    }
  };

  // The class currently in session per the saved timetable (null if none).
  const currentClass = officeHours.find((h) => {
    if (h.day !== now.day) return false;
    const start = toMinutes(h.startTime);
    const end = toMinutes(h.endTime);
    if (start === null || end === null) return false;
    return now.minutes >= start && now.minutes < end;
  });

  // What students currently see for this faculty member.
  const liveStatus: { label: string; detail: string; color: string } = onLeave
    ? { label: 'On Leave', detail: 'You are marked unavailable for today', color: 'bg-purple-500' }
    : currentClass
      ? {
          label: 'Busy',
          detail: `${currentClass.subject ? `Teaching ${currentClass.subject}` : 'In class'}${currentClass.room ? ` · ${currentClass.room}` : ''} · free after ${to12h(currentClass.endTime)}`,
          color: 'bg-amber-500',
        }
      : { label: 'Available', detail: 'No class in session — students can reach you', color: 'bg-green-500' };

  const handleToggleLeave = async () => {
    const next = !onLeave;
    setLeaveLoading(true);
    setNotifiedCount(0);
    try {
      const res = await api.faculty.setLeave(faculty.token, next);
      setOnLeave(next);
      setNotifiedCount(res.notifiedCount);
      onStatusUpdated();
      if (res.notifiedCount > 0) {
        await loadPendingNotifications();
      }
    } catch (err) {
      alert(`Failed to update leave status: ${err instanceof Error ? err.message : err}`);
    } finally {
      setLeaveLoading(false);
    }
  };

  const addOfficeHour = () => {
    setOfficeHours((prev) => [...prev, { id: Date.now(), day: 'Monday', startTime: '09:00', endTime: '10:00', subject: '', room: '' }]);
  };

  const updateOfficeHour = (id: number, field: keyof TimetableEntry, value: string) => {
    setOfficeHours((prev) => prev.map((h) => h.id === id ? { ...h, [field]: value } : h));
  };

  const removeOfficeHour = (id: number) => {
    setOfficeHours((prev) => prev.filter((h) => h.id !== id));
  };

  const handleSaveTimetable = async () => {
    setTimetableSaving(true);
    try {
      await api.faculty.saveTimetable(faculty.token, officeHours);
      alert('Timetable saved successfully!');
    } catch (err) {
      alert(`Failed to save timetable: ${err instanceof Error ? err.message : err}`);
    } finally {
      setTimetableSaving(false);
    }
  };

  const handleTimetablePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalyzeError('');
    const reader = new FileReader();
    reader.onload = () => setTimetablePhoto(reader.result as string);
    reader.readAsDataURL(file);
  };

  // Send the uploaded photo to Gemini and turn the detected classes into entries.
  const handleAnalyzePhoto = async () => {
    if (!timetablePhoto) return;
    setAnalyzing(true);
    setAnalyzeError('');
    try {
      const res = await api.faculty.analyzeTimetable(faculty.token, timetablePhoto);
      if (res.timetable.length === 0) {
        setAnalyzeError('No classes could be detected in this image. Try a clearer photo or add entries manually.');
        return;
      }
      setOfficeHours(res.timetable);
      setTimetableMode('manual'); // switch to manual so the faculty can review/edit before saving
      alert(`Detected ${res.count} class${res.count > 1 ? 'es' : ''}. Review the entries and click Save.`);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleMarkNotified = async (id: string) => {
    try {
      await api.notifications.markNotified(faculty.token, id);
      setPendingNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      alert(`Failed to mark as notified: ${err instanceof Error ? err.message : err}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Professor Dashboard</h2>
        <p className="text-gray-600 mt-1">Manage your availability and appointments</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-6">

          {/* Today's availability */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">Today's Availability</h3>
            <p className="text-sm text-gray-600 mb-4">
              Your status updates automatically from your timetable — busy during class, free otherwise.
            </p>

            {/* Live status preview (what students see) */}
            <div className="flex items-start gap-3 p-4 rounded-lg bg-gray-50 border border-gray-200 mb-4">
              <span className={`mt-1 w-3.5 h-3.5 rounded-full shrink-0 ${liveStatus.color}`} />
              <div>
                <p className="text-sm text-gray-500">Students currently see you as</p>
                <p className="font-semibold text-gray-900">{liveStatus.label}</p>
                <p className="text-sm text-gray-600 mt-0.5">{liveStatus.detail}</p>
              </div>
            </div>

            {/* On leave toggle */}
            <div className={`flex items-center justify-between p-4 rounded-lg border ${onLeave ? 'bg-purple-50 border-purple-200' : 'bg-white border-gray-200'}`}>
              <div className="flex items-center gap-3">
                <span className="text-2xl">🌴</span>
                <div>
                  <p className="font-medium text-gray-900">On Leave Today</p>
                  <p className="text-sm text-gray-600">
                    {onLeave ? 'Students see you as “On Leave” for today.' : 'Mark yourself unavailable for the whole day.'}
                  </p>
                </div>
              </div>
              <button
                onClick={handleToggleLeave}
                disabled={leaveLoading}
                className={`px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                  onLeave ? 'bg-purple-600 text-white hover:bg-purple-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {leaveLoading ? 'Saving...' : onLeave ? "I'm Back" : 'Mark On Leave'}
              </button>
            </div>

            {notifiedCount > 0 && (
              <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2">
                <span className="text-2xl">✅</span>
                <div>
                  <p className="text-sm font-medium text-green-800">{notifiedCount} student{notifiedCount > 1 ? 's' : ''} notified</p>
                  <p className="text-xs text-green-600">Students waiting for you have been alerted</p>
                </div>
              </div>
            )}
          </div>

          {/* Timetable */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Timetable</h3>
              <div className="flex gap-2">
                {timetableMode === 'manual' && (
                  <button onClick={addOfficeHour} className="bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 text-sm font-medium">
                    + Add Class
                  </button>
                )}
                <button
                  onClick={handleSaveTimetable}
                  disabled={timetableSaving || timetableMode === 'upload'}
                  className="bg-green-600 text-white px-3 py-1.5 rounded-lg hover:bg-green-700 text-sm font-medium disabled:opacity-50"
                >
                  {timetableSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>

            <div className="flex gap-1 p-1 bg-gray-100 rounded-lg mb-5">
              {(['manual', 'upload'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setTimetableMode(mode)}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    timetableMode === mode ? 'bg-white text-red-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {mode === 'manual' ? '✏️ Manual Entry' : '📷 Upload Photo'}
                </button>
              ))}
            </div>

            {timetableLoading && <p className="text-sm text-gray-500 text-center py-4">Loading timetable...</p>}

            {!timetableLoading && timetableMode === 'upload' && (
              <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
                <label className="block text-sm font-medium text-gray-700 mb-2">Upload Timetable Photo</label>
                <input type="file" accept="image/*" onChange={handleTimetablePhotoUpload}
                  className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-red-600 file:text-white hover:file:bg-red-700 file:cursor-pointer file:font-medium" />
                <p className="text-xs text-gray-500 mt-2">Upload a photo of your printed timetable and let AI fill in your classes automatically.</p>
                {timetablePhoto && (
                  <>
                    <div className="mt-3 relative">
                      <img src={timetablePhoto} alt="Timetable" className="w-full max-h-64 object-contain rounded-lg border border-gray-200 bg-white" />
                      <button onClick={() => { setTimetablePhoto(null); setAnalyzeError(''); }}
                        className="absolute top-2 right-2 bg-white text-red-600 rounded-full w-8 h-8 flex items-center justify-center shadow-md border border-gray-200">✕</button>
                    </div>
                    <button
                      onClick={handleAnalyzePhoto}
                      disabled={analyzing}
                      className="mt-3 w-full bg-red-600 text-white py-2.5 px-4 rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {analyzing ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Analyzing timetable...
                        </>
                      ) : '✨ Analyze with AI'}
                    </button>
                    {analyzeError && (
                      <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{analyzeError}</div>
                    )}
                  </>
                )}
              </div>
            )}

            {!timetableLoading && timetableMode === 'manual' && (
              <div className="space-y-3">
                {officeHours.map((hour) => (
                  <div key={hour.id} className="p-3 bg-gray-50 rounded-lg space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <select value={hour.day} onChange={(e) => updateOfficeHour(hour.id, 'day', e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600">
                        {['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((d) => <option key={d}>{d}</option>)}
                      </select>
                      <input type="time" value={hour.startTime} onChange={(e) => updateOfficeHour(hour.id, 'startTime', e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600" />
                      <span className="text-gray-500">to</span>
                      <input type="time" value={hour.endTime} onChange={(e) => updateOfficeHour(hour.id, 'endTime', e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600" />
                      <button onClick={() => removeOfficeHour(hour.id)} className="ml-auto text-red-600 hover:text-red-700 p-2">✕</button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input type="text" value={hour.subject} onChange={(e) => updateOfficeHour(hour.id, 'subject', e.target.value)}
                        placeholder="Subject (e.g., Data Structures)"
                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600" />
                      <input type="text" value={hour.room} onChange={(e) => updateOfficeHour(hour.id, 'room', e.target.value)}
                        placeholder="Room (e.g., Room 301, Lab 2)"
                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Student notification requests */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Pending Student Requests</h3>
              <button onClick={loadPendingNotifications} className="text-sm text-red-600 hover:text-red-700">Refresh</button>
            </div>

            {notifLoading ? (
              <p className="text-sm text-gray-500 text-center py-4">Loading requests...</p>
            ) : pendingNotifications.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-4xl mb-2">🔔</div>
                <p className="text-gray-600">No pending notification requests</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingNotifications.map((req) => (
                  <div key={req.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div>
                      <h4 className="font-medium text-gray-900">{req.studentName}</h4>
                      <p className="text-sm text-gray-600">{req.studentEmail}</p>
                      {req.phone && <p className="text-sm text-gray-500">📱 {req.phone}</p>}
                      <p className="text-xs text-gray-400 mt-1">Requested: {new Date(req.createdAt).toLocaleString()}</p>
                    </div>
                    <button
                      onClick={() => handleMarkNotified(req.id)}
                      className="bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 text-sm font-medium"
                    >
                      Mark Notified
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Profile Information</h3>
            <div className="space-y-3">
              {[
                { label: 'Name', value: faculty.name },
                { label: 'Department', value: faculty.department },
                { label: 'Designation', value: faculty.designation },
                { label: 'Email', value: faculty.email },
                { label: 'Phone', value: faculty.phone ?? '—' },
                { label: 'Office Room', value: faculty.officeRoom ?? '—' },
              ].map(({ label, value }) => (
                <div key={label}>
                  <label className="text-sm text-gray-600">{label}</label>
                  <p className="font-medium text-gray-900">{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Current Status</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className={`w-4 h-4 rounded-full ${liveStatus.color}`} />
                <span className="font-medium text-gray-900">{liveStatus.label}</span>
              </div>
              <p className="text-sm text-gray-600">{liveStatus.detail}</p>
              {currentClass && !onLeave && (
                <div className="pt-2 border-t border-gray-100">
                  <label className="text-sm text-gray-600">Current Class</label>
                  <p className="font-medium text-gray-900">
                    {currentClass.subject || 'Class'} ({to12h(currentClass.startTime)} – {to12h(currentClass.endTime)})
                  </p>
                  {currentClass.room && <p className="text-sm text-gray-500">📍 {currentClass.room}</p>}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Stats</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Pending Requests</span>
                <span className="font-semibold text-amber-600">{pendingNotifications.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Timetable Entries</span>
                <span className="font-semibold text-gray-900">{officeHours.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Notified Today</span>
                <span className="font-semibold text-green-600">{notifiedCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
