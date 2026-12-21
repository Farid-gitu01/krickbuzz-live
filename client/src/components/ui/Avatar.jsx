const SIZE_MAP = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-12 w-12 text-base',
};

export function Avatar({ name = 'Fan', src = '', size = 'md', className = '' }) {
  const initials = String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'F';

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`rounded-full object-cover border border-border-subtle ${SIZE_MAP[size] || SIZE_MAP.md} ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-indigo-royal font-semibold text-white shadow-xs ${SIZE_MAP[size] || SIZE_MAP.md} ${className}`}
    >
      {initials}
    </span>
  );
}
