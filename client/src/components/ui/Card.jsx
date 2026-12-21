export function Card({ children, className = '', padding = 'p-5', ...rest }) {
  return (
    <section
      className={`rounded-2xl border border-border-subtle bg-card shadow-(--shadow-card) ${padding} ${className}`}
      {...rest}
    >
      {children}
    </section>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={`mb-4 flex items-center justify-between gap-3 ${className}`}>{children}</div>;
}

export function CardContent({ children, className = '' }) {
  return <div className={className}>{children}</div>;
}
