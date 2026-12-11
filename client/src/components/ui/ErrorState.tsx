import { AlertTriangle, KeyRound, RefreshCw, WifiOff } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { Button } from './Button';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  compact?: boolean;
}

function describe(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'UPSTREAM_UNAUTHORIZED':
        return {
          icon: KeyRound,
          title: 'API key rejected',
          text: 'The BeSoccer API refused this request. Check BESOCCER_API_KEY in the server .env file and that your plan includes this data.',
          retry: false,
        };
      case 'NETWORK':
        return { icon: WifiOff, title: 'Server unreachable', text: error.message, retry: true };
      case 'RATE_LIMITED':
      case 'UPSTREAM_RATE_LIMITED':
        return { icon: AlertTriangle, title: 'Too many requests', text: error.message, retry: true };
      case 'NOT_FOUND':
        return { icon: AlertTriangle, title: 'Not found', text: error.message, retry: false };
      case 'UPSTREAM_TIMEOUT':
        return { icon: AlertTriangle, title: 'The data provider is slow', text: error.message, retry: true };
      default:
        return { icon: AlertTriangle, title: 'Could not load data', text: error.message, retry: true };
    }
  }
  return { icon: AlertTriangle, title: 'Something went wrong', text: 'An unexpected error occurred.', retry: true };
}

export function ErrorState({ error, onRetry, compact }: ErrorStateProps) {
  const { icon: Icon, title, text, retry } = describe(error);
  return (
    <div role="alert" className={`flex flex-col items-center justify-center gap-3 text-center ${compact ? 'py-6' : 'py-12'}`}>
      <div className="flex size-11 items-center justify-center rounded-full bg-live-soft text-live">
        <Icon className="size-5" aria-hidden />
      </div>
      <div className="max-w-md space-y-1">
        <p className="font-semibold text-ink">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
      {onRetry && retry && (
        <Button size="sm" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden /> Try again
        </Button>
      )}
    </div>
  );
}
