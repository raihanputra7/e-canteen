"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

export interface PromoAd {
  id: string;
  tenant_id: string;
  title: string;
}

type CardTone = "p1" | "p2" | "p3";
type FoodArt = "mie" | "bakso";

const TONES: CardTone[] = ["p1", "p2", "p3"];
const ARTS: FoodArt[] = ["mie", "bakso"];
const ROTATIONS = [-6, 6, -4];

function FoodIllustration({
  art,
  rotation,
}: {
  art: FoodArt;
  rotation: number;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="h-auto w-[42px] shrink-0"
      style={{
        transform: `rotate(${rotation}deg)`,
        filter: "drop-shadow(0 3px 4px rgba(0, 0, 0, 0.25))",
      }}
    >
      {art === "mie" ? (
        <>
          <g
            fill="none"
            stroke="#fff"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.85"
          >
            <path d="M24 14q-4-4 0-8" />
            <path d="M32 13q-4-5 0-10" />
            <path d="M40 14q-4-4 0-8" />
          </g>
          <path d="M8 32h48c0 14-10 24-24 24S8 46 8 32z" fill="#fff8e6" />
          <path
            d="M8 32h48c0 4-1 8-3 11H11c-2-3-3-7-3-11z"
            fill="#c8372d"
            opacity="0.9"
          />
          <path
            d="M11 30q7-10 14 0t14 0 14 0"
            fill="none"
            stroke="#f6dc8b"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M13 25q7-9 13 0t13 0 11 0"
            fill="none"
            stroke="#e8c765"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <g fill="#7a4a2b">
            <circle cx="24" cy="24" r="4" />
            <circle cx="33" cy="22" r="4" />
          </g>
          <g fill="#22a06b">
            <circle cx="28" cy="20" r="2" />
            <circle cx="38" cy="24" r="2" />
            <circle cx="20" cy="26" r="2" />
          </g>
          <rect x="22" y="55" width="20" height="5" rx="2.5" fill="#fff8e6" />
        </>
      ) : (
        <>
          <g
            fill="none"
            stroke="#fff"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.85"
          >
            <path d="M24 14q-4-4 0-8" />
            <path d="M32 13q-4-5 0-10" />
            <path d="M40 14q-4-4 0-8" />
          </g>
          <path
            d="M8 32h48c0 14-10 24-24 24S8 46 8 32z"
            fill="#fff8e6"
            stroke="#eadbb8"
            strokeWidth="1.5"
          />
          <ellipse cx="32" cy="32" rx="24" ry="5" fill="#e9a84c" />
          <circle cx="23" cy="28" r="8" fill="#e7d4b5" />
          <circle cx="37" cy="27" r="9" fill="#e7d4b5" />
          <circle cx="31" cy="23" r="7" fill="#efe0c4" />
          <g fill="#fff" fillOpacity="0.6">
            <circle cx="20" cy="25" r="2.2" />
            <circle cx="34" cy="24" r="2.4" />
          </g>
          <g fill="#22a06b">
            <circle cx="45" cy="29" r="2" />
            <circle cx="15" cy="30" r="2" />
          </g>
          <rect x="22" y="55" width="20" height="5" rx="2.5" fill="#fff8e6" />
        </>
      )}
    </svg>
  );
}

function PromoCard({
  ad,
  tone,
  art,
  rotation,
  isDuplicate = false,
  isExtra = false,
}: {
  ad: PromoAd;
  tone: CardTone;
  art: FoodArt;
  rotation: number;
  isDuplicate?: boolean;
  isExtra?: boolean;
}) {
  const hiddenFromScreenReader = isDuplicate || isExtra;
  return (
    <Link
      href={`/stan/${ad.tenant_id}`}
      tabIndex={hiddenFromScreenReader ? -1 : undefined}
      aria-hidden={isExtra ? true : undefined}
      className={`promo-marquee__card promo-marquee__card--${tone}${
        isExtra ? " promo-marquee__extra" : ""
      }`}
    >
      <FoodIllustration art={art} rotation={rotation} />
      <div className="min-w-0">
        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-[0.07em] opacity-85">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-3 w-3 shrink-0"
          >
            <path d="m3 11 14-6v14L3 13z" />
            <path d="M7 14v4a2 2 0 0 0 4 0v-2" />
          </svg>
          PROMOSI STAN
        </span>
        <h3 className="mt-0.5 line-clamp-2 text-[14px] leading-[1.15] font-extrabold">
          {ad.title}
        </h3>
      </div>
    </Link>
  );
}

export function PromoMarquee({ ads }: { ads: PromoAd[] }) {
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const firstSetRef = useRef<HTMLDivElement>(null);

  const displayAds = useMemo(() => {
    if (ads.length === 0) return [];
    const list: Array<{ ad: PromoAd; key: string; isExtra: boolean }> = [];
    const minCards = Math.max(3, ads.length);
    for (let i = 0; i < minCards; i += 1) {
      const ad = ads[i % ads.length];
      if (!ad) continue;
      list.push({
        ad,
        key: `${ad.id}-${i}`,
        isExtra: i >= ads.length,
      });
    }
    return list;
  }, [ads]);

  useEffect(() => {
    const track = trackRef.current;
    const firstSet = firstSetRef.current;
    if (!track || !firstSet || displayAds.length === 0) return;

    const updateDuration = () => {
      const width = firstSet.offsetWidth;
      if (width > 0) {
        const seconds = Math.max(4, width / 38).toFixed(1);
        track.style.setProperty("--promo-dur", `${seconds}s`);
      }
    };

    const rafId = requestAnimationFrame(updateDuration);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateDuration);
      observer.observe(firstSet);
    }

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [displayAds]);

  if (ads.length === 0) return null;

  return (
    <section aria-label="Promo stan" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0F172A]">
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="h-[30px] w-[30px] shrink-0"
          >
            <g
              fill="none"
              stroke="#f59e0b"
              strokeWidth="3.5"
              strokeLinecap="round"
            >
              <path d="M24 15q-4-4 0-8" />
              <path d="M32 14q-4-5 0-10" />
              <path d="M40 15q-4-4 0-8" />
            </g>
            <path d="M6 30h52c0 15-11 26-26 26S6 45 6 30z" fill="#c8372d" />
            <path d="M6 30h52" stroke="#fff8e6" strokeWidth="3" />
            <path
              d="M10 29q7-11 14 0t14 0 14 0"
              fill="none"
              stroke="#f6dc8b"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              d="M14 23q6-8 12 0t12 0 10 0"
              fill="none"
              stroke="#e8c765"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <rect x="20" y="18" width="10" height="8" rx="3" fill="#a8602f" />
            <rect x="33" y="16" width="10" height="8" rx="3" fill="#8b4a22" />
            <g fill="#22a06b">
              <circle cx="28" cy="15" r="2.2" />
              <circle cx="46" cy="22" r="2.2" />
              <circle cx="17" cy="22" r="2.2" />
            </g>
            <rect x="22" y="56" width="20" height="5" rx="2.5" fill="#c8372d" />
          </svg>
          <span>Promo Hari Ini</span>
        </h2>

        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-pressed={paused}
          aria-label={paused ? "Putar promo" : "Jeda promo"}
          className="promo-marquee__pause grid h-[34px] w-[34px] cursor-pointer place-items-center rounded-full border border-slate-300 bg-white text-[#2c3e5a] transition hover:border-[#002F63] hover:text-[#002F63]"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-3.5 w-3.5 fill-current"
          >
            {paused ? (
              <path d="M7 4.5v15l12-7.5z" />
            ) : (
              <>
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </>
            )}
          </svg>
        </button>
      </div>

      <div
        className={`promo-marquee__wrap${
          paused ? " promo-marquee__wrap--paused" : ""
        }`}
      >
        <div ref={trackRef} className="promo-marquee__track">
          <div ref={firstSetRef} className="promo-marquee__set">
            {displayAds.map((item, idx) => (
              <PromoCard
                key={item.key}
                ad={item.ad}
                tone={TONES[idx % TONES.length] ?? "p1"}
                art={ARTS[idx % ARTS.length] ?? "mie"}
                rotation={ROTATIONS[idx % ROTATIONS.length] ?? 0}
                isExtra={item.isExtra}
              />
            ))}
          </div>
          <div className="promo-marquee__set" aria-hidden="true">
            {displayAds.map((item, idx) => (
              <PromoCard
                key={`dup-${item.key}`}
                ad={item.ad}
                tone={TONES[idx % TONES.length] ?? "p1"}
                art={ARTS[idx % ARTS.length] ?? "mie"}
                rotation={ROTATIONS[idx % ROTATIONS.length] ?? 0}
                isDuplicate
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
