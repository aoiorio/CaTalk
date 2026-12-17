type Props = { className?: string };

/** Paw-pad motif. Used on buttons and loaders to quietly add a bit of cat. */
export default function PawIcon({ className }: Props) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="14" cy="28" rx="6.5" ry="8.5" transform="rotate(-18 14 28)" />
      <ellipse cx="26" cy="15" rx="6.5" ry="9" transform="rotate(-6 26 15)" />
      <ellipse cx="40" cy="15" rx="6.5" ry="9" transform="rotate(6 40 15)" />
      <ellipse cx="52" cy="28" rx="6.5" ry="8.5" transform="rotate(18 52 28)" />
      <path d="M32 30c-9 0-17 8-17 16 0 6 4.5 9 9.5 9 3 0 5-1.2 7.5-1.2s4.5 1.2 7.5 1.2C45.5 55 50 52 50 46c0-8-8-16-18-16Z" />
    </svg>
  );
}
