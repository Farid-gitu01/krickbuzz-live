const BADGE_VARIANTS = {
  live: 'bg-wicket text-white',
  success: 'bg-[#E8FAF3] text-live border border-[#B9EED9]',
  indigo: 'bg-[#ECE9FD] text-indigo-royal',
  lavender: 'bg-[#F5E8FF] text-lavender',
  rose: 'bg-[#FDE9F3] text-rose-pink',
  gold: 'bg-[#FEF6E2] text-[#A16D0A] border border-[#F6DB9A]',
  goldSolid: 'bg-soft-gold text-ink font-semibold',
  neutral: 'bg-pearl text-ink-muted border border-border-subtle',
  danger: 'bg-[#FEECEC] text-wicket',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 ${BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
