import { Search, X } from 'lucide-react';

export function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Search matches, teams...',
  label = 'Search matches and teams',
  className = '',
}) {
  return (
    <div className={`relative w-full ${className}`}>
      <label className="sr-only" htmlFor="kb-global-search">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
        aria-hidden="true"
      />
      <input
        id="kb-global-search"
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="h-10 w-full rounded-full border border-border-subtle bg-white pl-10 pr-9 text-sm text-ink placeholder:text-silver shadow-xs transition focus:border-indigo-royal focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-silver hover:bg-pearl hover:text-ink cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
