// Inline icons (stroke-based, 24px grid) so the overlay needs no network.
const base = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

const make = (paths) =>
  function Icon({ size = 18, ...rest }) {
    return (
      <svg {...base} width={size} height={size} {...rest}>
        {paths}
      </svg>
    );
  };

export function Flame({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="btp-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff3d1f" />
          <stop offset="0.55" stopColor="#ff7a2f" />
          <stop offset="1" stopColor="#ffd36b" />
        </linearGradient>
      </defs>
      <path
        fill="url(#btp-flame)"
        d="M12 2.2c.6 2.7-.6 4.4-2 6-1.5 1.7-3.3 3.5-3.3 6.4A5.3 5.3 0 0 0 12 20c3 0 5.4-2.3 5.4-5.4 0-2.1-1-3.7-2-4.9-.2 1.3-.9 2.3-1.9 2.8.4-3.4-.4-7.6-1.5-10.3Z"
      />
      <path fill="#fff3c9" opacity=".85" d="M12 20c-1.6 0-2.8-1.2-2.8-2.8 0-1.4.9-2.3 1.7-3.2.6.9 1.5 1.2 2.3 1.1-.2-.9-.1-1.8.4-2.6 1 1 1.3 2.3 1.3 3.4 0 2.2-1.3 4.1-2.9 4.1Z" />
    </svg>
  );
}

export const Eye = make(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>);
export const Close = make(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>);
export const Refresh = make(<><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" /><path d="M3 21v-5h5" /></>);
export const Search = make(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>);
export const Lock = make(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>);
export const Alert = make(<><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></>);
export const Check = make(<path d="M20 6 9 17l-5-5" />);
export const Arrow = make(<><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>);
export const Chevron = make(<path d="m6 9 6 6 6-6" />);
export const Clock = make(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const Info = make(<><circle cx="12" cy="12" r="9" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>);
export const Sparkle = make(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />);
export const Tag = make(<><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.5" /></>);
export const Frown = make(<><circle cx="12" cy="12" r="9" /><path d="M16 16s-1.5-2-4-2-4 2-4 2" /><path d="M9 9h.01" /><path d="M15 9h.01" /></>);
export const Upload = make(<><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M5 21h14" /></>);
export const List = make(<><path d="M8 6h13" /><path d="M8 12h13" /><path d="M8 18h13" /><path d="M3 6h.01" /><path d="M3 12h.01" /><path d="M3 18h.01" /></>);
export const Target = make(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="M12 3v2" /><path d="M12 19v2" /><path d="M3 12h2" /><path d="M19 12h2" /></>);
