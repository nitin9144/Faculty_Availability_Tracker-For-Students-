import vipsImage from '../../imports/image.png';

interface LandingPageProps {
  onNavigate: (view: 'tracker' | 'dashboard') => void;
  onFacultyLoginClick?: () => void;
}

export function LandingPage({ onNavigate, onFacultyLoginClick }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-red-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center overflow-hidden border-2 border-red-600">
                <img src={vipsImage} alt="VIPS Logo" className="w-full h-full object-cover" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">VIPS Faculty Tracker</h1>
                <p className="text-xs text-gray-600">Vivekananda Institute of Professional Studies</p>
              </div>
            </div>
            <button
              onClick={() => onNavigate('dashboard')}
              className="text-red-600 hover:text-red-700 font-medium text-sm"
            >
              Faculty Login →
            </button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center">
            <div className="inline-block px-4 py-2 bg-red-100 text-red-700 rounded-full text-sm font-medium mb-6">
              🎓 Smart Campus Solution
            </div>
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
              Faculty Availability
              <span className="block text-red-600 mt-2">Made Simple</span>
            </h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-10">
              Connect with faculty members in real-time. Track availability, schedule appointments, and never miss an opportunity to learn.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => onNavigate('tracker')}
                className="bg-red-600 text-white px-8 py-4 rounded-lg hover:bg-red-700 transition-colors font-semibold text-lg shadow-lg hover:shadow-xl"
              >
                Student Login - View Faculty
              </button>
              <button
                onClick={() => onNavigate('dashboard')}
                className="bg-white text-red-600 border-2 border-red-600 px-8 py-4 rounded-lg hover:bg-red-50 transition-colors font-semibold text-lg"
              >
                Professor Dashboard
              </button>
            </div>
          </div>

          <div className="mt-16 relative">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-5xl mx-auto">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-4xl mb-3">✅</div>
                  <div className="text-3xl font-bold text-gray-900">32</div>
                  <div className="text-sm text-gray-600 mt-1">Faculty Available Now</div>
                </div>
                <div className="text-center">
                  <div className="text-4xl mb-3">📅</div>
                  <div className="text-3xl font-bold text-gray-900">156</div>
                  <div className="text-sm text-gray-600 mt-1">Appointments This Week</div>
                </div>
                <div className="text-center">
                  <div className="text-4xl mb-3">⏱️</div>
                  <div className="text-3xl font-bold text-gray-900">95%</div>
                  <div className="text-sm text-gray-600 mt-1">Response Rate</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Why Choose Our System?</h2>
            <p className="text-lg text-gray-600">Everything you need to connect with faculty members efficiently</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-gradient-to-br from-red-50 to-white p-8 rounded-xl border border-red-100">
              <div className="w-14 h-14 bg-red-600 rounded-lg flex items-center justify-center text-2xl mb-4">
                🔍
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Real-Time Tracking</h3>
              <p className="text-gray-600">
                Know exactly who's available, where they are, and when they'll be free. Updated in real-time by faculty members.
              </p>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-white p-8 rounded-xl border border-blue-100">
              <div className="w-14 h-14 bg-blue-600 rounded-lg flex items-center justify-center text-2xl mb-4">
                📊
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Smart Filtering</h3>
              <p className="text-gray-600">
                Search by department, availability status, or faculty name. Find exactly who you need in seconds.
              </p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-white p-8 rounded-xl border border-green-100">
              <div className="w-14 h-14 bg-green-600 rounded-lg flex items-center justify-center text-2xl mb-4">
                📅
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Office Hours</h3>
              <p className="text-gray-600">
                View weekly office hours and schedule appointments directly. Never miss a consultation opportunity.
              </p>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-white p-8 rounded-xl border border-purple-100">
              <div className="w-14 h-14 bg-purple-600 rounded-lg flex items-center justify-center text-2xl mb-4">
                🎯
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Location Updates</h3>
              <p className="text-gray-600">
                Know exactly where faculty members are located on campus. Save time searching.
              </p>
            </div>

            <div className="bg-gradient-to-br from-amber-50 to-white p-8 rounded-xl border border-amber-100">
              <div className="w-14 h-14 bg-amber-600 rounded-lg flex items-center justify-center text-2xl mb-4">
                👨‍🏫
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Professor Dashboard</h3>
              <p className="text-gray-600">
                Faculty can easily update their status, manage appointments, and set office hours.
              </p>
            </div>

            <div className="bg-gradient-to-br from-pink-50 to-white p-8 rounded-xl border border-pink-100">
              <div className="w-14 h-14 bg-pink-600 rounded-lg flex items-center justify-center text-2xl mb-4">
                📱
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Mobile Friendly</h3>
              <p className="text-gray-600">
                Access from anywhere, anytime. Fully responsive design works on all devices.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-r from-red-800 to-red-600 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-white mb-6">Ready to Get Started?</h2>
          <p className="text-xl text-red-100 mb-10 max-w-2xl mx-auto">
            Join hundreds of students and faculty members using our platform to stay connected
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => onNavigate('tracker')}
              className="bg-white text-red-600 px-8 py-4 rounded-lg hover:bg-gray-100 transition-colors font-semibold text-lg"
            >
              Student Login
            </button>
            <button
              onClick={() => onNavigate('dashboard')}
              className="bg-red-700 text-white border-2 border-white px-8 py-4 rounded-lg hover:bg-red-800 transition-colors font-semibold text-lg"
            >
              Access Dashboard
            </button>
          </div>
        </div>
      </section>

      <section className="bg-gray-50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-3xl font-bold text-red-600 mb-2">50+</div>
              <div className="text-sm text-gray-600">Faculty Members</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-red-600 mb-2">6</div>
              <div className="text-sm text-gray-600">Departments</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-red-600 mb-2">1000+</div>
              <div className="text-sm text-gray-600">Students Served</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-red-600 mb-2">24/7</div>
              <div className="text-sm text-gray-600">Platform Access</div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center overflow-hidden">
                  <img src={vipsImage} alt="VIPS Logo" className="w-full h-full object-cover" />
                </div>
                <span className="font-bold text-lg">VIPS</span>
              </div>
              <p className="text-gray-400 text-sm">
                Vivekananda Institute of Professional Studies - Technical Campus
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Quick Links</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><button onClick={() => onNavigate('tracker')} className="hover:text-white">Faculty Directory</button></li>
                <li><button onClick={() => onNavigate('dashboard')} className="hover:text-white">Professor Login</button></li>
                <li><a href="#" className="hover:text-white">About VIPS</a></li>
                <li><a href="#" className="hover:text-white">Contact Us</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Contact</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li>📧 info@vips.edu</li>
                <li>📞 +91 11 2345 6789</li>
                <li>📍 Outer Ring Road, Pitampura, Delhi</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm text-gray-400">
            <p>© 2026 VIPS Technical Campus. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
