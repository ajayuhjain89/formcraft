/**
 * Formcraft's quiet motif: an origami crane — folded paper for a product about
 * crafting forms. Abstract, geometric, monochrome (inherits `currentColor`), so
 * it sits gently inside empty states, completion moments and the 404. Used
 * sparingly — never a mascot cast, just one recurring grace note.
 */
export function Crane({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      style={style}
      role="img"
      aria-hidden="true"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {/* far wing */}
      <path
        d="M24 26 L5 12 L23 22 Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {/* body + tail */}
      <path
        d="M23 22 L25 22 L31 40 L20 40 Z"
        fill="currentColor"
        fillOpacity="0.08"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {/* near wing */}
      <path
        d="M24 26 L43 12 L25 22 Z"
        fill="currentColor"
        fillOpacity="0.26"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {/* neck + head + beak */}
      <path d="M24.5 23 L37 6 L32.5 11.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
