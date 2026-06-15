import { ImageWithFallback } from './figma/ImageWithFallback';

interface FacultyCardProps {
  id?: string | number;
  name: string;
  department: string;
  designation: string;
  status: 'available' | 'busy' | 'offline' | 'on-leave';
  location?: string;
  availableUntil?: string;
  statusNote?: string;
  image?: string;
  onNotifyRequest?: () => void;
}

export function FacultyCard({ name, department, designation, status, location, availableUntil, statusNote, image, onNotifyRequest }: FacultyCardProps) {
  const statusColors = {
    available: 'bg-green-500',
    busy: 'bg-amber-500',
    offline: 'bg-gray-400',
    'on-leave': 'bg-purple-500'
  };

  const statusText = {
    available: 'Available',
    busy: 'Busy',
    offline: 'Offline',
    'on-leave': 'On Leave'
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-lg transition-shadow">
      <div className="flex items-start gap-4">
        <div className="relative">
          {image ? (
            <ImageWithFallback
              src={image}
              alt={name}
              className="w-16 h-16 rounded-full object-cover"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-semibold">
              {name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
          )}
          <div className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white ${statusColors[status]}`}></div>
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">{name}</h3>
          <p className="text-sm text-gray-600">{designation}</p>
          <p className="text-sm text-gray-500">{department}</p>

          <div className="flex items-center gap-2 mt-2">
            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium text-white ${statusColors[status]}`}>
              {statusText[status]}
            </span>
            {location && (status === 'available' || status === 'busy') && (
              <span className="text-xs text-gray-500">📍 {location}</span>
            )}
          </div>

          {statusNote && status === 'busy' && (
            <p className="text-xs text-amber-700 mt-1">{statusNote}</p>
          )}

          {availableUntil && (status === 'available' || status === 'busy') && (
            <p className="text-xs text-gray-500 mt-1">
              {status === 'busy' ? 'Free after' : 'Until'} {availableUntil}
            </p>
          )}

          {status === 'on-leave' && (
            <p className="text-xs text-purple-700 mt-1">Not available today</p>
          )}
        </div>
      </div>

      {status === 'busy' && onNotifyRequest && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <button
            onClick={onNotifyRequest}
            className="w-full bg-blue-50 text-blue-700 border border-blue-200 py-2 px-4 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium flex items-center justify-center gap-2"
          >
            🔔 Notify me when free
          </button>
        </div>
      )}
    </div>
  );
}
