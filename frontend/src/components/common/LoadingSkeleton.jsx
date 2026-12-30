export function Shimmer({ className = '', variant = 'text' }) {
  return <span aria-hidden="true" className={`loading-shimmer loading-shimmer--${variant} ${className}`} />;
}

export function LoadingNumber({ loading, value, fallback = '—', className = '' }) {
  if (!loading) return value ?? fallback;

  return (
    <>
      <Shimmer variant="number" className={className} />
      <span className="sr-only">Loading</span>
    </>
  );
}
