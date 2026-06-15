interface NotificationRequest {
  id: string;
  facultyName: string;
  studentEmail?: string;
  phone: string;
  createdAt?: string;
}

interface NotificationPanelProps {
  notifications: NotificationRequest[];
  onRemove: (id: string) => void;
}

export function NotificationPanel({ notifications, onRemove }: NotificationPanelProps) {
  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 bg-white rounded-lg shadow-2xl border border-gray-200 w-96 max-h-96 overflow-hidden z-40">
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2">
            🔔 Active Notifications
            <span className="bg-white text-blue-600 rounded-full px-2 py-0.5 text-xs font-bold">
              {notifications.length}
            </span>
          </h3>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto">
        {notifications.map((notif) => (
          <div
            key={notif.id}
            className="p-4 border-b border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="font-medium text-gray-900">{notif.facultyName}</p>
                {notif.studentEmail && (
                  <p className="text-sm text-gray-600 mt-1">📧 {notif.studentEmail}</p>
                )}
                {notif.phone && (
                  <p className="text-sm text-gray-600">📱 {notif.phone}</p>
                )}
                {notif.createdAt && (
                  <p className="text-xs text-gray-500 mt-2">Requested {new Date(notif.createdAt).toLocaleTimeString()}</p>
                )}
              </div>
              <button
                onClick={() => onRemove(notif.id)}
                className="text-gray-400 hover:text-red-600 text-xl ml-2"
                title="Remove notification"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 bg-gray-50 text-xs text-gray-600 text-center">
        You'll be notified when these faculty become available
      </div>
    </div>
  );
}
