import { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { FacultyProfile } from '../lib/api';

interface FacultyLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (token: string, user: FacultyProfile) => void;
  onSwitchToRegister?: () => void;
}

export function FacultyLoginModal({ isOpen, onClose, onLogin, onSwitchToRegister }: FacultyLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.endsWith('@vipstc.edu.in')) {
      setError('Please use your VIPS faculty email (@vipstc.edu.in)');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });

      if (signInError) {
        if (signInError.message.includes('Email not confirmed')) {
          setError('Please confirm your email address first, then try logging in again.');
        } else if (signInError.message.includes('Invalid login credentials')) {
          setError('Incorrect email or password. Please try again or register a new account.');
        } else {
          setError(signInError.message);
        }
        return;
      }

      const meta = data.user?.user_metadata ?? {};

      // Block only if explicitly registered as a student
      if (meta.role === 'student') {
        setError('This account is registered as a student. Please use Student Login.');
        await supabase.auth.signOut();
        return;
      }

      onLogin(data.session!.access_token, {
        name: meta.name ?? email.split('@')[0],
        email,
        role: 'faculty',
        department: meta.department ?? 'Not set',
        designation: meta.designation ?? 'Faculty',
        employeeId: meta.employeeId ?? '',
        phone: meta.phone ?? '',
        officeRoom: meta.officeRoom ?? '',
        status: 'available',
        location: meta.officeRoom ?? '',
        availableUntil: '',
        statusNote: '',
      });
      setEmail('');
      setPassword('');
    } catch (err) {
      setError('Something went wrong. Please try again.');
      console.error('Faculty login error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-2xl font-bold text-gray-900">Faculty Login</h3>
            <p className="text-sm text-gray-500 mt-1">Access your Professor Dashboard</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Faculty Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="yourname@vipstc.edu.in"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Enter your password"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3">
              <span className="text-red-500 shrink-0">⚠️</span>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 flex gap-2">
            <span className="shrink-0">🧑‍🏫</span>
            <p className="text-xs text-amber-800">Faculty access lets you update availability, manage timetable, and view student requests</p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 text-white py-3.5 px-4 rounded-xl hover:bg-red-700 active:bg-red-800 transition font-semibold text-base disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Signing In...
              </span>
            ) : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-gray-100 text-center space-y-2">
          <p className="text-xs text-gray-400">By signing in, you agree to use this system responsibly</p>
          {onSwitchToRegister && (
            <p className="text-sm text-gray-600">
              New faculty member?{' '}
              <button type="button" onClick={onSwitchToRegister} className="text-red-600 hover:text-red-700 font-semibold">
                Register here
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
