import vipsImage from '../../imports/image.png';

interface LoginRequiredProps {
  onLoginClick: () => void;
}

export function LoginRequired({ onLoginClick }: LoginRequiredProps) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center overflow-hidden mx-auto mb-6 border-4 border-red-600 shadow-lg">
          <img src={vipsImage} alt="VIPS Logo" className="w-full h-full object-cover" />
        </div>

        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-8">
          <div className="text-6xl mb-4">🔒</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Login Required</h2>
          <p className="text-gray-600 mb-6">
            Please sign in with your VIPS college email to access the Faculty Availability Tracker
          </p>

          <button
            onClick={onLoginClick}
            className="w-full bg-red-600 text-white py-3 px-6 rounded-lg hover:bg-red-700 transition-colors font-semibold text-lg shadow-md"
          >
            🎓 Sign In with College Email
          </button>

          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-600 mb-3">Why login is required:</p>
            <ul className="text-sm text-gray-600 space-y-2 text-left">
              <li className="flex items-start gap-2">
                <span className="text-green-600">✓</span>
                <span>Receive notifications when faculty become available</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-600">✓</span>
                <span>Track your notification requests</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-600">✓</span>
                <span>Secure and verified student access</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-xs text-blue-800">
              🔐 Only students with valid @vipstc.edu.in email addresses can access this system
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
