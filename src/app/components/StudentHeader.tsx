interface StudentHeaderProps {
  studentName: string;
  studentEmail: string;
  onLogout: () => void;
  notificationCount: number;
}

export function StudentHeader({ studentName, studentEmail, onLogout, notificationCount }: StudentHeaderProps) {
  return (
    <div className="bg-white border-b border-gray-200 py-3 px-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-red-600 to-red-700 rounded-full flex items-center justify-center text-white font-semibold">
            {studentName.split(' ').map(n => n[0]).join('').slice(0, 2)}
          </div>
          <div>
            <p className="font-semibold text-gray-900">{studentName}</p>
            <p className="text-xs text-gray-600">{studentEmail}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {notificationCount > 0 && (
            <div className="flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg border border-blue-200">
              <span className="text-sm">🔔</span>
              <span className="text-sm font-medium">
                {notificationCount} active notification{notificationCount > 1 ? 's' : ''}
              </span>
            </div>
          )}
          <button
            onClick={onLogout}
            className="text-sm text-gray-600 hover:text-red-600 font-medium transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
