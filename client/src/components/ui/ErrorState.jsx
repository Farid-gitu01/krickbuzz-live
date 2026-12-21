import { AlertTriangle } from 'lucide-react';
import { Button } from './Button.jsx';

export function ErrorState({
  title = 'Unable to load content',
  message = 'Something went wrong while fetching data.',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-wicket/25 bg-[#FFF7F7] px-6 py-10 text-center ${className}`}
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FEECEC] text-wicket">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-muted">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Try Again
        </Button>
      ) : null}
    </div>
  );
}
