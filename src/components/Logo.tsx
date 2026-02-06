interface LogoProps {
  size?: number;
  showText?: boolean;
  className?: string;
}

export function Logo({ size = 32, showText = true, className = '' }: LogoProps) {
  return (
    <div className={`logo ${className}`} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0 }}
      >
        <rect width="32" height="32" rx="7" fill="#0366D6" />
        <path d="M9 9h8a5 5 0 0 1 0 10h-3v4H9V9Z" fill="#FFFFFF" fillOpacity="0.95" />
        <path d="M19 11h5v4h-5v-4Zm0 7h5v4h-5v-4Z" fill="#FFFFFF" fillOpacity="0.95" />
      </svg>
      {showText && (
        <span style={{ fontWeight: 600, fontSize: 18, color: 'var(--color-text)' }}>
          ProjectFlow
        </span>
      )}
    </div>
  );
}
