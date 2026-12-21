export function Skeleton({ className = 'h-4 w-full' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-[#ECEAF7] ${className}`}
    />
  );
}
