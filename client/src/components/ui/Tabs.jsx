export function Tabs({
  items = [],
  activeKey,
  onChange,
  variant = 'pills',
  className = '',
  ariaLabel = 'Section tabs',
}) {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`grid grid-cols-2 border-b border-border-subtle ${className}`}
      >
        {items.map((item) => {
          const isActive = item.key === activeKey;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.key)}
              className={`cursor-pointer border-b-2 px-3 py-2.5 text-center text-xs font-semibold transition sm:text-sm ${
                isActive
                  ? 'border-indigo-royal text-indigo-royal'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.key)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              isActive
                ? 'kb-accent-gradient text-white shadow-sm'
                : 'border border-border-subtle bg-white text-ink-muted hover:border-indigo-royal/30 hover:text-indigo-royal'
            }`}
          >
            {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
