import { useState } from 'react';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  facultyName: string;
  studentEmail: string;
  onSubmit: (phone: string) => Promise<void>;
}

export function NotificationModal({ isOpen, onClose, facultyName, studentEmail, onSubmit }: NotificationModalProps) {
  const [phone, setPhone] = useState('');
  const [notifyVia, setNotifyVia] = useState<'email' | 'sms' | 'both'>('email');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const finalPhone = (notifyVia === 'sms' || notifyVia === 'both') ? phone : '';
      await onSubmit(finalPhone);
      setPhone('');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold text-gray-900">Get Notified</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl">×</button>
        </div>

        <p className="text-gray-600 mb-6">
          You'll be notified when <span className="font-semibold">{facultyName}</span> becomes available.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Notification Method</label>
              <div className="flex gap-2">
                {(['email', 'sms', 'both'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setNotifyVia(method)}
                    className={`flex-1 py-2 px-4 rounded-lg border-2 transition-all ${
                      notifyVia === method ? 'bg-red-600 text-white border-red-600' : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {method === 'email' ? '📧 Email' : method === 'sms' ? '📱 SMS' : 'Both'}
                  </button>
                ))}
              </div>
            </div>

            {(notifyVia === 'email' || notifyVia === 'both') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                <input
                  type="email"
                  value={studentEmail}
                  readOnly
                  className="w-full px-3 py-2 border border-gray-200 bg-gray-50 rounded-md text-gray-600"
                />
                <p className="text-xs text-gray-500 mt-1">Using your registered college email</p>
              </div>
            )}

            {(notifyVia === 'sms' || notifyVia === 'both') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                💡 You'll be notified as soon as {facultyName.split(' ')[1] || facultyName} updates their status to "Available"
              </p>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button type="button" onClick={onClose} className="flex-1 bg-gray-100 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-200 transition-colors font-medium">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 bg-red-600 text-white py-3 px-4 rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-60">
              {loading ? 'Subscribing...' : 'Subscribe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
