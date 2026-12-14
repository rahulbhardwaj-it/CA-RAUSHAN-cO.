interface CaEmblemProps {
  className?: string;
}

/**
 * Geometric Indian Chartered Accountant style monogram emblem rendered as crisp vector SVG
 * so the mark remains razor-sharp and never breaks offline.
 */
export function CaEmblem({ className = 'w-8 h-8' }: CaEmblemProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="36" height="36" rx="7" fill="#0B192C" />
      <rect
        x="2.75"
        y="2.75"
        width="34.5"
        height="34.5"
        rx="6.25"
        stroke="#C59B27"
        strokeWidth="1.5"
      />
      <path d="M8 10.5H32" stroke="#138808" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 8.2H32" stroke="#FF9933" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M17.2 15.8C16.2 14.9 14.9 14.5 13.6 14.5C10.8 14.5 8.8 16.7 8.8 20.1C8.8 23.5 10.8 25.7 13.6 25.7C15 25.7 16.3 25.2 17.3 24.3"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M20.2 25.6L24.5 14.6L28.8 25.6"
        stroke="#D9B44A"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21.6 22.3H27.4"
        stroke="#D9B44A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M9 30.5H31" stroke="#C59B27" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
