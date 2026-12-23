/**
 * Hand-drawn SVG product illustrations. No stock photos, no gradients of
 * monograms — each catalog item gets its own scene. Unknown products fall
 * back to a category-keyed illustration, then a generic one.
 */
import type { CSSProperties } from "react";

type Scene = (props: { color: string }) => React.ReactNode;

const Shoe: Scene = () => (
  <g>
    <path d="M52 118c18-2 34-8 48-16 22-12 34-16 52-14 10 1 16 8 16 18v10H44c-6 0-9-3-9-8 0-5 6-9 17-10Z" fill="#e8e2d8" stroke="#1c1917" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M52 118c14-1 27-4 38-9 13-7 22-9 32-8-6 12-22 19-44 19H52" fill="#c96f4a" />
    <path d="M62 106c14-8 26-14 36-18" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" fill="none" />
    <path d="M84 88l-8 10M96 82l-7 11M108 78l-6 11" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M96 66c8 4 14 10 18 18" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" fill="none" />
    <circle cx="86" cy="106" r="3" fill="#1c1917" />
    <circle cx="100" cy="106" r="3" fill="#1c1917" />
  </g>
);

const Bottle: Scene = ({ color }) => (
  <g>
    <path d="M92 52h16l4 22c8 4 12 11 12 20v68a14 14 0 0 1-14 14H90a14 14 0 0 1-14-14v-68c0-9 4-16 12-20l4-22Z" fill={color} stroke="#1c1917" strokeWidth="2.4" strokeLinejoin="round" />
    <rect x="88" y="40" width="24" height="14" rx="3" fill="#1c1917" />
    <rect x="76" y="96" width="48" height="34" rx="4" fill="#f7f3ec" stroke="#1c1917" strokeWidth="2" />
    <path d="M84 106h32M84 114h22" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
    <path d="M86 74c4 4 8 4 12 0" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".55" />
  </g>
);

const Headphones: Scene = ({ color }) => (
  <g>
    <path d="M52 116V92a48 48 0 0 1 96 0v24" fill="none" stroke="#1c1917" strokeWidth="9" strokeLinecap="round" />
    <path d="M52 116V92a48 48 0 0 1 96 0v24" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
    <rect x="40" y="108" width="26" height="44" rx="12" fill={color} stroke="#1c1917" strokeWidth="2.4" />
    <rect x="134" y="108" width="26" height="44" rx="12" fill={color} stroke="#1c1917" strokeWidth="2.4" />
    <circle cx="53" cy="130" r="4" fill="#f7f3ec" />
    <circle cx="147" cy="130" r="4" fill="#f7f3ec" />
    <path d="M147 152c0 10-8 14-16 14" fill="none" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" />
  </g>
);

const Notebook: Scene = ({ color }) => (
  <g>
    <rect x="52" y="36" width="96" height="128" rx="6" fill={color} stroke="#1c1917" strokeWidth="2.4" />
    <rect x="62" y="46" width="76" height="108" rx="3" fill="#fbf8f1" stroke="#1c1917" strokeWidth="1.8" />
    <path d="M70 62h40M70 78h52M70 94h52M70 110h38M70 126h48" stroke="#b8ac97" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M100 62c6 0 12 4 14 10" stroke="#c96f4a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <circle cx="52" cy="52" r="3.5" fill="#f7f3ec" stroke="#1c1917" strokeWidth="2" />
    <circle cx="52" cy="72" r="3.5" fill="#f7f3ec" stroke="#1c1917" strokeWidth="2" />
    <circle cx="52" cy="92" r="3.5" fill="#f7f3ec" stroke="#1c1917" strokeWidth="2" />
    <rect x="140" y="128" width="34" height="46" rx="5" fill="#e8e2d8" stroke="#1c1917" strokeWidth="2" transform="rotate(8 157 151)" />
  </g>
);

const Generic: Scene = ({ color }) => (
  <g>
    <path d="M100 44 44 72v72l56 28 56-28V72l-56-28Z" fill={color} stroke="#1c1917" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M44 72l56 28 56-28M100 100v72" stroke="#1c1917" strokeWidth="2" fill="none" />
    <path d="M82 88l13 13 22-24" stroke="#f7f3ec" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

const CATEGORY_PALETTE: Record<string, string> = {
  Electronics: "#5b4f8c",
  Home: "#4d7c6f",
  Stationery: "#c98a2e",
  Gadgets: "#c96f4a",
};

function pick(title: string, category?: string): { scene: Scene; bg: string; fg: string } {
  if (title.includes("Shoe") || title.includes("Running")) return { scene: Shoe, bg: "#f2e8dc", fg: "#c96f4a" };
  if (title.includes("Bottle") || title.includes("Insulated")) return { scene: Bottle, bg: "#dce9e4", fg: "#4d7c6f" };
  if (title.includes("Headphone") || title.includes("Earbud") || title.includes("Speaker")) return { scene: Headphones, bg: "#e6e2ee", fg: "#5b4f8c" };
  if (title.includes("Notebook") || title.includes("Journal") || title.includes("Pen")) return { scene: Notebook, bg: "#f0e9d8", fg: "#c98a2e" };
  if (category && CATEGORY_PALETTE[category]) return { scene: Generic, bg: "#f0ece4", fg: CATEGORY_PALETTE[category] };
  return { scene: Generic, bg: "#f0ece4", fg: "#b45309" };
}

export function ProductArt({
  title,
  category,
  className = "",
  style,
}: {
  title: string;
  category?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { scene: Scene, bg, fg } = pick(title, category);
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      style={{ background: bg, ...style }}
      role="img"
      aria-label={title}
      preserveAspectRatio="xMidYMid slice"
    >
      <circle cx="100" cy="100" r="72" fill="#ffffff" opacity="0.38" />
      <circle cx="162" cy="38" r="26" fill="#ffffff" opacity="0.35" />
      <ellipse cx="100" cy="166" rx="56" ry="7" fill="#1c1917" opacity="0.10" />
      <Scene color={fg} />
    </svg>
  );
}

/** Small rounded store avatar — uses the store's first letter on a warm tile. */
export function StoreAvatar({ name, className = "" }: { name: string; className?: string }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-xl font-display font-semibold ${className}`}
      style={{ background: `hsl(${hue} 42% 84%)`, color: `hsl(${hue} 45% 28%)` }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
