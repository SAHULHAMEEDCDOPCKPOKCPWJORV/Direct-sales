export function Logo({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="17" r="7" fill="#f5a524" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <rect key={a} x="23" y="3" width="2" height="5" rx="1" fill="#f5a524" transform={`rotate(${a} 24 17)`} />
      ))}
      <path d="M6 44 L12 28 H36 L42 44 Z" fill="#2563eb" />
      <path d="M14 28 L11 44 M24 28 V44 M34 28 L37 44 M9 36 H39" stroke="#dbeafe" strokeWidth="1.4" />
    </svg>
  );
}
