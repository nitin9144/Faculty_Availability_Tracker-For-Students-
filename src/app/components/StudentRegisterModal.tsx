import { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { StudentUser } from '../lib/api';

interface StudentRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: (token: string, user: StudentUser) => void;
  onSwitchToLogin: () => void;
}

export function StudentRegisterModal({ isOpen, onClose, onRegister, onSwitchToLogin }: StudentRegisterModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [course, setCourse] = useState('');
  const [year, setYear] = useState('1st Year');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  if (!isOpen) return null;

  const reset = () => {
    setName(''); setEmail(''); setRollNo(''); setCourse('');
    setYear('1st Year'); setPassword(''); setConfirmPassword('');
    setError(''); setEmailSent(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) { setError('Please enter your full name'); return; }
    if (!email.endsWith('@vipstc.edu.in')) { setError('Please use your VIPS college email (@vipstc.edu.in)'); return; }
    if (rollNo.trim().length < 3) { setError('Please enter a valid roll number'); return; }
    if (course.trim().length < 2) { setError('Please enter your course (e.g., BTech CSE)'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }

    setLoading(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name, role: 'student', rollNo, course, year },
        },
      });

      if (signUpError) {
        if (
          signUpError.message.includes('already registered') ||
          signUpError.message.includes('User already registered') ||
          signUpError.message.includes('already been registered')
        ) {
          setError('__EXISTS__');
        } else {
          setError(signUpError.message);
        }
        return;
      }

      // If session is present, email confirmation is disabled → auto-login
      if (data.session) {
        onRegister(data.session.access_token, {
          name,
          email,
          role: 'student',
        });
        reset();
      } else {
        // Email confirmation is enabled → show message
        setEmailSent(true);
      }
    } catch (err) {
      setError('Something went wrong. Please try again.');
      console.error('Student register error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (emailSent) {
    return (
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center">
          <div className="text-6xl mb-4">📧</div>
          <h3 className="text-2xl font-bold text-gray-900 mb-3">Check Your Email</h3>
          <p className="text-gray-600 mb-2">
            We sent a confirmation link to <span className="font-semibold text-gray-900">{email}</span>
          </p>
          <p className="text-sm text-gray-500 mb-6">
            Click the link in the email to activate your account, then come back and sign in.
          </p>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-left">
            <p className="text-sm text-amber-800">
              <strong>Admin tip:</strong> To skip email confirmation, go to your Supabase dashboard →
              Authentication → Email → disable <em>"Enable email confirmations"</em>.
            </p>
          </div>
          <button
            onClick={() => { reset(); onSwitchToLogin(); }}
            className="w-full bg-red-600 text-white py-3 rounded-xl hover:bg-red-700 font-semibold"
          >
            Go to Login
          </button>
          <button onClick={() => { reset(); onClose(); }} className="mt-3 text-sm text-gray-500 hover:text-gray-700">
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-2xl font-bold text-gray-900">Student Sign Up</h3>
            <p className="text-sm text-gray-500 mt-1">Create your VIPS student account</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required
              placeholder="e.g., Rahul Sharma"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">College Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
              placeholder="yourname@vipstc.edu.in"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition" />
            <p className="text-xs text-gray-400 mt-1">Must end with @vipstc.edu.in</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Roll Number</label>
            <input type="text" value={rollNo} onChange={(e) => setRollNo(e.target.value)} required
              placeholder="e.g., 03414802022"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Course</label>
              <input type="text" value={course} onChange={(e) => setCourse(e.target.value)} required
                placeholder="e.g., BTech CSE"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Year</label>
              <select value={year} onChange={(e) => setYear(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition bg-white">
                <option>1st Year</option>
                <option>2nd Year</option>
                <option>3rd Year</option>
                <option>4th Year</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
              placeholder="At least 6 characters"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm Password</label>
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required
              placeholder="Re-enter password"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition" />
          </div>

          {error === '__EXISTS__' ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-sm text-amber-800 font-medium mb-1">Account already exists</p>
              <p className="text-sm text-amber-700">
                An account with this email is already registered.{' '}
                <button type="button" onClick={onSwitchToLogin} className="underline font-semibold hover:text-amber-900">
                  Sign in instead
                </button>
              </p>
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3">
              <span className="text-red-500 shrink-0">⚠️</span>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          ) : null}

          <button type="submit" disabled={loading}
            className="w-full bg-red-600 text-white py-3.5 px-4 rounded-xl hover:bg-red-700 active:bg-red-800 transition font-semibold text-base disabled:opacity-60 disabled:cursor-not-allowed mt-2">
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Creating Account...
              </span>
            ) : 'Create Account'}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-gray-100 text-center">
          <p className="text-sm text-gray-600">
            Already have an account?{' '}
            <button type="button" onClick={onSwitchToLogin} className="text-red-600 hover:text-red-700 font-semibold">Sign In</button>
          </p>
        </div>
      </div>
    </div>
  );
}
