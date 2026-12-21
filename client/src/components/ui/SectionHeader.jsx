import { Link } from 'react-router-dom';

export function SectionHeader({
  title,
  subtitle,
  icon: Icon,
  actionLabel,
  actionTo,
  actionSlot,
  className = '',
}) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon ? (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#ECE9FD] text-indigo-royal">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-ink sm:text-lg">{title}</h2>
          {subtitle ? <p className="text-xs text-ink-muted">{subtitle}</p> : null}
        </div>
      </div>

      {actionSlot ? (
        actionSlot
      ) : actionTo && actionLabel ? (
        <Link
          to={actionTo}
          className="text-xs font-semibold text-indigo-royal hover:text-lavender transition"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
