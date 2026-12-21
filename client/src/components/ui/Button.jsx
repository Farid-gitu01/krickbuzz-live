const VARIANT_CLASSES = {
  primary: 'bg-indigo-royal text-white hover:bg-[#2F1FB0] shadow-sm',
  gradient: 'kb-brand-gradient text-white hover:opacity-95 shadow-(--shadow-nav)',
  secondary: 'bg-white text-ink border border-border-subtle hover:bg-pearl',
  gold: 'kb-gold-gradient text-ink font-semibold hover:brightness-95 shadow-sm',
  ghost: 'bg-transparent text-ink-muted hover:bg-pearl hover:text-indigo-royal',
  danger: 'bg-wicket text-white hover:bg-[#DC2626] shadow-sm',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-full',
  md: 'h-10 px-4 text-sm rounded-full',
  lg: 'h-11 px-6 text-sm rounded-full',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled = false,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-medium transition duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
