const STATUS_STYLES = {
  live: {
    dot: 'bg-live',
    pill: 'bg-white border-border-subtle text-ink',
    text: 'Live',
  },
  connecting: {
    dot: 'bg-soft-gold',
    pill: 'bg-white border-border-subtle text-ink',
    text: 'Connecting',
  },
  offline: {
    dot: 'bg-silver',
    pill: 'bg-white border-border-subtle text-ink-muted',
    text: 'Offline',
  },
  error: {
    dot: 'bg-wicket',
    pill: 'bg-[#FEECEC] border-wicket/30 text-wicket',
    text: 'Disconnected',
  },
};

export function StatusIndicator({ status = 'live', label, className = '' }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.live;
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-xs ${config.pill} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${config.dot}`} aria-hidden="true" />
      <span>{label || config.text}</span>
    </span>
  );
}
