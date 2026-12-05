import "./food-decor.css";
import type { CSSProperties, ReactElement } from "react";

/* ==========================================================
   FoodDecor — ilustrasi makanan & minuman (SVG inline, tanpa gambar)
   Export:
     <HeaderDecor />   -> BERGERAK, taruh di dalam kartu header biru
     <BackdropDecor /> -> STATIS, taruh di area kosong di tengah halaman
   ========================================================== */

type P = { className?: string; style?: CSSProperties };
const svg = { viewBox: "0 0 64 64", "aria-hidden": true, focusable: false } as const;
const GLASS = "#eadbb8"; // garis tipis untuk benda berwarna krem

/* ---------- Ilustrasi ---------- */

export function EsTeh(p: P) {
  return (
    <svg {...svg} {...p}>
      <path d="M17 20h30l-4 36H21z" fill="#fff" stroke={GLASS} strokeWidth="1.5" />
      <path d="M18 29h28l-3 27H21z" fill="#f59e0b" />
      <rect x="24" y="33" width="9" height="9" rx="2.5" fill="#fff" fillOpacity=".75" transform="rotate(-12 28 37)" />
      <rect x="33" y="42" width="8" height="8" rx="2.5" fill="#fff" fillOpacity=".6" transform="rotate(10 37 46)" />
      <circle className="fd-bubble" style={{ "--b": "0s" } as CSSProperties} cx="27" cy="53" r="1.8" fill="#fff" />
      <circle className="fd-bubble" style={{ "--b": ".9s" } as CSSProperties} cx="36" cy="52" r="1.5" fill="#fff" />
      <circle className="fd-bubble" style={{ "--b": "1.7s" } as CSSProperties} cx="40" cy="54" r="1.3" fill="#fff" />
      <path d="M37 30L44 6" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
      <circle cx="47" cy="21" r="7" fill="#fcd34d" />
      <circle cx="47" cy="21" r="4" fill="#fde68a" />
    </svg>
  );
}

export function Burger(p: P) {
  return (
    <svg {...svg} {...p}>
      <path d="M10 30C10 14 54 14 54 30z" fill="#f59e0b" />
      <g fill="#fff3d6">
        <ellipse cx="22" cy="23" rx="2" ry="1.2" transform="rotate(-20 22 23)" />
        <ellipse cx="32" cy="20" rx="2" ry="1.2" />
        <ellipse cx="42" cy="23" rx="2" ry="1.2" transform="rotate(20 42 23)" />
      </g>
      <rect x="10" y="35" width="44" height="9" rx="4.5" fill="#7a4a2b" />
      <path d="M12 33h40l-6 8-6-8z" fill="#fcd34d" />
      <path d="M8 33q6 6 12 0t12 0 12 0 12 0" fill="none" stroke="#22a06b" strokeWidth="5" strokeLinecap="round" />
      <path d="M10 46h44v4a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" fill="#f59e0b" />
    </svg>
  );
}

export function Kopi(p: P) {
  return (
    <svg {...svg} {...p}>
      <ellipse cx="30" cy="57" rx="22" ry="4" fill="#f59e0b" />
      <path d="M46 31h3a6 6 0 0 1 0 12h-4" fill="none" stroke="#f1e2bd" strokeWidth="4" strokeLinecap="round" />
      <path d="M14 28h32v12a16 16 0 0 1-32 0z" fill="#fff8e6" stroke={GLASS} strokeWidth="1.5" />
      <ellipse cx="30" cy="28" rx="16" ry="4" fill="#7a4a2b" />
      <g className="fd-steam" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round">
        <path d="M23 20q-4-4 0-8" />
        <path d="M31 19q-4-5 0-10" />
        <path d="M39 20q-4-4 0-8" />
      </g>
    </svg>
  );
}

export function Donat(p: P) {
  return (
    <svg {...svg} {...p}>
      <path fillRule="evenodd" d="M8 32a24 24 0 1 0 48 0a24 24 0 1 0-48 0zM25 32a7 7 0 1 0 14 0a7 7 0 1 0-14 0z" fill="#e0a458" />
      <path fillRule="evenodd" d="M10 32a22 22 0 1 0 44 0a22 22 0 1 0-44 0zM25 32a7 7 0 1 0 14 0a7 7 0 1 0-14 0z" fill="#f9a8d4" />
      <g strokeWidth="3" strokeLinecap="round">
        <path d="M18 24l3-2" stroke="#fff" />
        <path d="M40 16l3 2" stroke="#fcd34d" />
        <path d="M46 30l3 1" stroke="#38bdf8" />
        <path d="M22 44l2 3" stroke="#fcd34d" />
        <path d="M40 46l3-2" stroke="#fff" />
        <path d="M30 14l-1 3" stroke="#38bdf8" />
      </g>
    </svg>
  );
}

export function Sate(p: P) {
  return (
    <svg {...svg} {...p}>
      <g transform="rotate(-40 32 32)">
        <path d="M3 32h58" stroke="#d6b27a" strokeWidth="3" strokeLinecap="round" />
        <rect x="11" y="23" width="13" height="18" rx="5" fill="#7a4a2b" />
        <rect x="25" y="23" width="13" height="18" rx="5" fill="#7a4a2b" />
        <rect x="39" y="23" width="13" height="18" rx="5" fill="#7a4a2b" />
        <rect x="13" y="25" width="4" height="6" rx="2" fill="#c2763a" />
        <rect x="27" y="25" width="4" height="6" rx="2" fill="#c2763a" />
        <rect x="41" y="25" width="4" height="6" rx="2" fill="#c2763a" />
      </g>
    </svg>
  );
}

export function Cabai(p: P) {
  return (
    <svg {...svg} {...p}>
      <path d="M22 16C44 14 56 32 48 54c-1 3-5 3-5-1 1-16-8-27-23-31z" fill="#ef4444" />
      <path d="M24 19C35 20 43 26 47 35" fill="none" stroke="#fca5a5" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M22 16l-8-6" stroke="#22a06b" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function Kilau(p: P) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden focusable={false} {...p}>
      <path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12z" fill="#fcd34d" />
    </svg>
  );
}

/* ---------- Penempatan ---------- */

type Spot = { Item: (p: P) => ReactElement; motion?: "float" | "sway" | "twinkle"; style: Record<string, string | number> };
const css = (s: Record<string, string | number>) => s as CSSProperties;

// Header: tepi kiri/kanan kartu agar teks di tengah tetap terbaca
const HEADER: Spot[] = [
  { Item: EsTeh,  motion: "float",   style: { left: "3%",  top: "9%",     width: 50, "--r": "-12deg", "--d": "0s" } },
  { Item: Burger, motion: "sway",    style: { right: "3%", top: "8%",     width: 54, "--r": "6deg",   "--d": ".6s" } },
  { Item: Kopi,   motion: "float",   style: { left: "2%",  top: "50%",    width: 46, "--r": "-6deg",  "--d": "1.2s" } },
  { Item: Donat,  motion: "float",   style: { right: "3%", top: "50%",    width: 46, "--r": "14deg",  "--d": "1.8s" } },
  { Item: Sate,   motion: "sway",    style: { left: "3%",  bottom: "5%",  width: 34, "--r": "0deg",   "--d": ".3s" } },
  { Item: Cabai,  motion: "float",   style: { right: "4%", bottom: "5%",  width: 32, "--r": "-10deg", "--d": "1s" } },
  { Item: Kilau,  motion: "twinkle", style: { left: "27%", top: "12%",    width: 14, "--d": "0s" } },
  { Item: Kilau,  motion: "twinkle", style: { right: "26%", top: "16%",   width: 18, "--d": "1s" } },
  { Item: Kilau,  motion: "twinkle", style: { right: "20%", top: "44%",   width: 10, "--d": "1.8s" } },
  { Item: Kilau,  motion: "twinkle", style: { left: "20%", top: "40%",    width: 12, "--d": ".7s" } },
];

// Area kosong di tengah halaman (statis), dalam persen tinggi halaman
const BACKDROP: Spot[] = [
  { Item: EsTeh,  style: { left: "6%",  top: "40%", width: 62, "--r": "10deg" } },
  { Item: Burger, style: { right: "8%", top: "43%", width: 66, "--r": "-8deg" } },
  { Item: Donat,  style: { left: "27%", top: "53%", width: 54, "--r": "20deg" } },
  { Item: Kopi,   style: { right: "27%", top: "56%", width: 56, "--r": "6deg" } },
  { Item: Sate,   style: { left: "7%",  top: "63%", width: 60, "--r": "-6deg" } },
  { Item: Cabai,  style: { right: "8%", top: "65%", width: 50, "--r": "-16deg" } },
];

const DOTS = [
  { left: "20%", top: "46%", s: 8 }, { right: "22%", top: "50%", s: 10 },
  { left: "44%", top: "42%", s: 6 }, { left: "50%", top: "60%", s: 9 },
  { left: "16%", top: "60%", s: 6 }, { right: "14%", top: "60%", s: 7 },
];

/* ---------- Komponen ---------- */

/** BERGERAK. Parent harus `position: relative` (mis. className="relative"). */
export function HeaderDecor() {
  return (
    <div className="fd-layer fd-header" aria-hidden="true">
      <span className="fd-blob fd-blob--a" />
      <span className="fd-blob fd-blob--b" />
      {HEADER.map(({ Item, motion = "float", style }, i) => (
        <Item key={i} className={`fd-item fd-${motion}`} style={css(style)} />
      ))}
    </div>
  );
}

/** STATIS. Parent harus `position: relative`, konten lain diberi `relative z-10`. */
export function BackdropDecor() {
  return (
    <div className="fd-layer fd-backdrop" aria-hidden="true">
      {DOTS.map(({ s, ...pos }, i) => (
        <span key={`d${i}`} className="fd-dot" style={{ ...pos, width: s, height: s }} />
      ))}
      {BACKDROP.map(({ Item, style }, i) => (
        <span key={i} className="fd-plate" style={css(style)}>
          <Item />
        </span>
      ))}
    </div>
  );
}
