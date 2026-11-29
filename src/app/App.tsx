import { useState, useMemo, useEffect } from 'react';
import { FacultyCard } from './components/FacultyCard';
import { FilterBar } from './components/FilterBar';
import { StatsCard } from './components/StatsCard';
import { ProfessorDashboard } from './components/ProfessorDashboard';
import { LandingPage } from './components/LandingPage';
import { NotificationModal } from './components/NotificationModal';
import { NotificationPanel } from './components/NotificationPanel';
import { StudentLoginModal } from './components/StudentLoginModal';
import { FacultyLoginModal } from './components/FacultyLoginModal';
import { StudentRegisterModal } from './components/StudentRegisterModal';
import { FacultyRegisterModal } from './components/FacultyRegisterModal';
import { StudentHeader } from './components/StudentHeader';
import { LoginRequired } from './components/LoginRequired';
import { AIChatbot } from './components/AIChatbot';
import { api, type FacultyProfile, type NotificationRequest, type StudentUser } from './lib/api';
import vipsImage from '../imports/image.png';
import { Link, useLocation, useNavigate, useRoutes } from 'react-router';

interface Student extends StudentUser {
  token: string;
}

interface LoggedInFaculty extends FacultyProfile {
  token: string;
}

interface SelectedFaculty {
  name: string;
  email: string;
}

export default function App() {
  const [activeView, setActiveView] = useState<'landing' | 'tracker' | 'dashboard'>('landing');
  const location = useLocation();
  const navigate = useNavigate();

  // Auth state
  const [student, setStudent] = useState<Student | null>(null);
  const [faculty, setFaculty] = useState<LoggedInFaculty | null>(null);

  // Faculty list (only real, registered faculty from the backend)
  const [facultyList, setFacultyList] = useState<FacultyProfile[]>([]);
  const [facultyLoading, setFacultyLoading] = useState(false);
  const [facultyError, setFacultyError] = useState(false);

  // Filters
  const [selectedDepartment, setSelectedDepartment] = useState('All Departments');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Notifications
  const [notificationRequests, setNotificationRequests] = useState<NotificationRequest[]>([]);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedFaculty, setSelectedFaculty] = useState<SelectedFaculty | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isFacultyLoginOpen, setIsFacultyLoginOpen] = useState(false);
  const [isStudentRegisterOpen, setIsStudentRegisterOpen] = useState(false);
  const [isFacultyRegisterOpen, setIsFacultyRegisterOpen] = useState(false);

  // Load faculty list from backend
  const loadFaculty = async () => {
    setFacultyLoading(true);
    try {
      const res = await api.faculty.list();
      setFacultyList(res.faculty ?? []);
      setFacultyError(false);
    } catch (err) {
      console.error('Failed to load faculty list:', err);
      setFacultyError(true);
    } finally {
      setFacultyLoading(false);
    }
  };

  const loadStudentNotifications = async (token: string) => {
    try {
      const res = await api.notifications.getForStudent(token);
      setNotificationRequests(res.notifications);
    } catch (err) {
      console.warn('Could not load notifications from backend:', err);
    }
  };

  useEffect(() => {
    loadFaculty();
  }, []);

  // Refresh faculty list every 30 seconds so status changes by other professors appear
  useEffect(() => {
    const interval = setInterval(loadFaculty, 30000);
    return () => clearInterval(interval);
  }, []);

  const filteredFaculty = useMemo(() => {
    return facultyList.filter((f) => {
      const matchesDept = selectedDepartment === 'All Departments' || f.department === selectedDepartment;
      const matchesStatus = selectedStatus === 'all' || f.status === selectedStatus;
      const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesDept && matchesStatus && matchesSearch;
    });
  }, [facultyList, selectedDepartment, selectedStatus, searchQuery]);

  const stats = useMemo(() => ({
    available: facultyList.filter((f) => f.status === 'available').length,
    busy: facultyList.filter((f) => f.status === 'busy').length,
    onLeave: facultyList.filter((f) => f.status === 'on-leave').length,
    total: facultyList.length,
  }), [facultyList]);

  // ── Auth handlers ──────────────────────────────────────────────────────────
  const handleStudentLogin = (token: string, user: StudentUser) => {
    const loggedIn: Student = { ...user, token };
    setStudent(loggedIn);
    setIsLoginModalOpen(false);
    loadStudentNotifications(token);
    if (selectedFaculty) {
      setIsModalOpen(true);
    }
  };

  const handleStudentLogout = () => {
    setStudent(null);
    setNotificationRequests([]);
    setActiveView('landing');
  };

  const handleFacultyLogin = (token: string, user: FacultyProfile) => {
    setFaculty({ ...user, token });
    setIsFacultyLoginOpen(false);
    setActiveView('dashboard');
  };

  const handleFacultyLogout = () => {
    setFaculty(null);
    setActiveView('landing');
    loadFaculty();
  };

  // ── Notification handlers ──────────────────────────────────────────────────
  const handleNotifyRequest = (facultyName: string, facultyEmail: string) => {
    if (!student) {
      setSelectedFaculty({ name: facultyName, email: facultyEmail });
      setIsLoginModalOpen(true);
      return;
    }
    setSelectedFaculty({ name: facultyName, email: facultyEmail });
    setIsModalOpen(true);
  };

  const handleNotificationSubmit = async (phone: string) => {
    if (!student || !selectedFaculty) return;
    try {
      const res = await api.notifications.create(student.token, {
        facultyEmail: selectedFaculty.email,
        facultyName: selectedFaculty.name,
        phone,
      });
      setNotificationRequests((prev) => [...prev, res.notification]);
      alert(`Notification set! You'll be alerted when ${selectedFaculty.name} becomes available.`);
    } catch (err) {
      alert(`Failed to set notification: ${err instanceof Error ? err.message : err}`);
    }
  };

  const handleRemoveNotification = async (id: string) => {
    if (!student) return;
    try {
      await api.notifications.cancel(student.token, id);
      setNotificationRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error('Failed to cancel notification:', err);
    }
  };

  // Called by ProfessorDashboard when faculty updates their status, so the tracker refreshes
  const handleStatusUpdated = () => {
    loadFaculty();
  };

  const isChatbotRoute = location.pathname === '/ai-chatbot';
  const chatbotRoute = useRoutes([
    {
      path: '/ai-chatbot',
      element: student ? (
        <AIChatbot
          accessToken={student.token}
          onBack={() => {
            setActiveView('tracker');
            navigate('/');
          }}
        />
      ) : (
        <LoginRequired onLoginClick={() => setIsLoginModalOpen(true)} />
      ),
    },
  ]);

  if (activeView === 'landing' && !isChatbotRoute) {
    return (
      <LandingPage
        onNavigate={setActiveView}
        onFacultyLoginClick={() => setIsFacultyLoginOpen(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-gradient-to-r from-red-800 to-red-600 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center overflow-hidden">
                <img src={vipsImage} alt="VIPS Logo" className="w-full h-full object-cover" />
              </div>
              <div>
                <h1 className="text-3xl font-bold">Faculty Availability Tracker</h1>
                <p className="text-red-100 mt-1">Vivekananda Institute of Professional Studies</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setActiveView('landing');
                  navigate('/');
                }}
                className="px-4 py-2 rounded-lg font-medium bg-red-700 text-white hover:bg-red-600 transition-colors"
              >
                ← Home
              </button>

              {student && (
                <button
                  onClick={() => setActiveView('tracker')}
                  className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                    activeView === 'tracker' ? 'bg-white text-red-600' : 'bg-red-700 text-white hover:bg-red-600'
                  }`}
                >
                  Faculty Tracker
                </button>
              )}

              <button
                onClick={() => {
                  if (faculty) {
                    setActiveView('dashboard');
                  } else {
                    setIsFacultyLoginOpen(true);
                  }
                }}
                className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                  activeView === 'dashboard' ? 'bg-white text-red-600' : 'bg-red-700 text-white hover:bg-red-600'
                }`}
              >
                Professor Dashboard
              </button>

              {activeView === 'dashboard' && faculty && (
                <button
                  onClick={handleFacultyLogout}
                  className="ml-2 px-4 py-2 rounded-lg font-medium bg-white text-red-600 hover:bg-red-50 transition-colors"
                >
                  Sign Out ({faculty.name.split(' ')[0]})
                </button>
              )}

              {activeView === 'tracker' && !student && (
                <button
                  onClick={() => setIsLoginModalOpen(true)}
                  className="ml-2 px-6 py-2 rounded-lg font-medium bg-white text-red-600 hover:bg-red-50 transition-colors border-2 border-white"
                >
                  Student Login
                </button>
              )}

              {student && (
                <Link
                  to="/ai-chatbot"
                  className={`ml-2 px-6 py-2 rounded-lg font-medium transition-colors border-2 border-white ${
                    isChatbotRoute ? 'bg-white text-red-600' : 'bg-red-700 text-white hover:bg-red-600'
                  }`}
                >
                  AI Chatbot
                </Link>
              )}

            </div>
          </div>
        </div>
      </header>

      {activeView === 'tracker' && student && (
        <StudentHeader
          studentName={student.name}
          studentEmail={student.email}
          onLogout={handleStudentLogout}
          notificationCount={notificationRequests.length}
        />
      )}

      <main>
        {isChatbotRoute ? chatbotRoute : activeView === 'dashboard' ? (
          faculty ? (
            <ProfessorDashboard faculty={faculty} onStatusUpdated={handleStatusUpdated} />
          ) : (
            <LoginRequired onLoginClick={() => setIsFacultyLoginOpen(true)} />
          )
        ) : !student ? (
          <LoginRequired onLoginClick={() => setIsLoginModalOpen(true)} />
        ) : (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <StatsCard title="Total Faculty" value={stats.total} icon="👥" color="border-l-4 border-blue-500" />
              <StatsCard title="Available" value={stats.available} icon="✅" color="border-l-4 border-green-500" />
              <StatsCard title="In Class" value={stats.busy} icon="⏰" color="border-l-4 border-amber-500" />
              <StatsCard title="On Leave" value={stats.onLeave} icon="🌴" color="border-l-4 border-purple-500" />
            </div>

            <FilterBar
              selectedDepartment={selectedDepartment}
              onDepartmentChange={setSelectedDepartment}
              selectedStatus={selectedStatus}
              onStatusChange={setSelectedStatus}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />

            {facultyError && (
              <div className="mb-4 bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center gap-2 text-sm text-red-800">
                <span>⚠️</span>
                <span>Couldn't load the faculty list. Please check your connection and try again.</span>
              </div>
            )}

            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">
                {filteredFaculty.length} Faculty Members
                {(selectedDepartment !== 'All Departments' || selectedStatus !== 'all' || searchQuery) && (
                  <span className="text-gray-500 font-normal"> (filtered)</span>
                )}
              </h2>
              {facultyLoading && <span className="text-sm text-gray-400">Refreshing...</span>}
            </div>

            {filteredFaculty.length === 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                <div className="text-6xl mb-4">{facultyList.length === 0 ? '👨‍🏫' : '🔍'}</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  {facultyList.length === 0 ? 'No Faculty Registered Yet' : 'No Faculty Found'}
                </h3>
                <p className="text-gray-600">
                  {facultyList.length === 0
                    ? 'Faculty members will appear here once they register and sign in to the Professor Dashboard.'
                    : 'Try adjusting your filters or search criteria'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFaculty.map((f) => (
                  <FacultyCard
                    key={f.email}
                    id={f.email}
                    name={f.name}
                    department={f.department}
                    designation={f.designation}
                    status={f.status}
                    location={f.location}
                    availableUntil={f.availableUntil}
                    statusNote={f.statusNote}
                    onNotifyRequest={() => handleNotifyRequest(f.name, f.email)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <NotificationModal
          isOpen={isModalOpen}
          onClose={() => { setIsModalOpen(false); setSelectedFaculty(null); }}
          facultyName={selectedFaculty?.name ?? ''}
          studentEmail={student?.email ?? ''}
          onSubmit={handleNotificationSubmit}
        />

        <StudentLoginModal
          isOpen={isLoginModalOpen}
          onClose={() => { setIsLoginModalOpen(false); setSelectedFaculty(null); }}
          onLogin={handleStudentLogin}
          onSwitchToRegister={() => { setIsLoginModalOpen(false); setIsStudentRegisterOpen(true); }}
        />

        <StudentRegisterModal
          isOpen={isStudentRegisterOpen}
          onClose={() => setIsStudentRegisterOpen(false)}
          onRegister={handleStudentLogin}
          onSwitchToLogin={() => { setIsStudentRegisterOpen(false); setIsLoginModalOpen(true); }}
        />

        <FacultyLoginModal
          isOpen={isFacultyLoginOpen}
          onClose={() => setIsFacultyLoginOpen(false)}
          onLogin={handleFacultyLogin}
          onSwitchToRegister={() => { setIsFacultyLoginOpen(false); setIsFacultyRegisterOpen(true); }}
        />

        <FacultyRegisterModal
          isOpen={isFacultyRegisterOpen}
          onClose={() => setIsFacultyRegisterOpen(false)}
          onRegister={handleFacultyLogin}
          onSwitchToLogin={() => { setIsFacultyRegisterOpen(false); setIsFacultyLoginOpen(true); }}
        />

        {student && (
          <NotificationPanel
            notifications={notificationRequests}
            onRemove={handleRemoveNotification}
          />
        )}
      </main>

      <footer className="bg-gray-800 text-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-center">
          <p>© 2026 VIPS Technical Campus. Last updated: {new Date().toLocaleString()}</p>
        </div>
      </footer>
    </div>
  );
}
