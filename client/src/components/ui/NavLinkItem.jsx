import { NavLink } from 'react-router-dom';

export function NavLinkItem({
  to,
  label,
  icon: Icon,
  badge,
  collapsed = false,
  onClick,
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition duration-150 ${
          isActive
            ? 'kb-brand-gradient text-white shadow-(--shadow-nav)'
            : 'text-ink-muted hover:bg-pearl hover:text-indigo-royal'
        } ${collapsed ? 'justify-center px-2.5' : ''}`
      }
    >
      {({ isActive }) => (
        <>
          <span className="flex items-center gap-3 min-w-0">
            {Icon ? (
              <Icon
                className={`h-4.5 w-4.5 shrink-0 ${
                  isActive ? 'text-white' : 'text-silver group-hover:text-indigo-royal'
                }`}
                aria-hidden="true"
              />
            ) : null}
            {!collapsed ? <span className="truncate">{label}</span> : null}
          </span>
          {!collapsed && badge ? <span className="ml-2 shrink-0">{badge}</span> : null}
        </>
      )}
    </NavLink>
  );
}
