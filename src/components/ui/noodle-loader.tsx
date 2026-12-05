"use client";

interface NoodleLoaderProps {
  overlay?: boolean;
  compact?: boolean;
  text?: string;
  subtext?: string;
}

export function NoodleLoader({
  overlay = false,
  compact = false,
  text = "Menyiapkan halaman",
  subtext = "Sebentar ya, mienya lagi diseduh",
}: NoodleLoaderProps) {
  const content = (
    <div
      className={`noodle-loader ${compact ? "noodle-loader--compact" : ""} ${
        overlay ? "noodle-loader__card" : ""
      }`}
      role="status"
      aria-live="polite"
    >
      <svg viewBox="0 0 200 190" aria-hidden="true">
        <defs>
          <clipPath id="nl-soup">
            <ellipse cx="100" cy="100" rx="66" ry="12" />
          </clipPath>
        </defs>

        {/* Steam */}
        <g className="nl-steam">
          <path d="M75 70 q-8 -12 0 -22 q8 -10 0 -20" />
          <path d="M100 66 q-8 -12 0 -22 q8 -10 0 -20" />
          <path d="M125 70 q-8 -12 0 -22 q8 -10 0 -20" />
        </g>

        <g className="nl-bowl">
          {/* Back rim & broth */}
          <ellipse cx="100" cy="100" rx="70" ry="14" fill="var(--nl-bowl-dark)" />
          <ellipse cx="100" cy="100" rx="66" ry="12" fill="var(--nl-broth)" />

          {/* Noodles */}
          <g clipPath="url(#nl-soup)">
            <g className="nl-noodles">
              <path d="M45 98 q14 -10 28 0 t28 0 t28 0 t28 0" />
              <path d="M45 103 q14 -10 28 0 t28 0 t28 0 t28 0" />
              <path d="M45 94 q14 -8 28 0 t28 0 t28 0 t28 0" />
              <path d="M45 107 q14 -8 28 0 t28 0 t28 0 t28 0" />
            </g>
          </g>

          {/* Toppings: egg, naruto, nori, scallions */}
          <ellipse cx="80" cy="97" rx="14" ry="7" fill="#fff8ec" />
          <ellipse cx="80" cy="97" rx="6" ry="3.6" fill="#f2a413" />
          <circle
            cx="122"
            cy="99"
            r="7"
            fill="#fff1ee"
            stroke="#e98a8a"
            strokeWidth="2"
          />
          <circle cx="122" cy="99" r="2.4" fill="#e98a8a" />
          <rect
            x="52"
            y="90"
            width="9"
            height="14"
            rx="1.5"
            fill="#26352b"
            transform="rotate(-18 56 97)"
          />
          <g fill="#6fb04b">
            <circle cx="98" cy="96" r="2.2" />
            <circle cx="104" cy="102" r="2.2" />
            <circle cx="93" cy="104" r="2" />
            <circle cx="108" cy="95" r="2" />
          </g>

          {/* Front bowl */}
          <path
            d="M30 100 H170 C170 148 140 176 100 176 C60 176 30 148 30 100 Z"
            fill="var(--nl-bowl)"
          />
          <path
            d="M30 100 q70 22 140 0"
            fill="none"
            stroke="#fff6e8"
            strokeWidth="5"
          />
          <path
            d="M52 128 q20 8 48 8"
            fill="none"
            stroke="#fff6e8"
            strokeWidth="3"
            opacity="0.5"
            strokeLinecap="round"
          />
          <ellipse cx="100" cy="178" rx="30" ry="5" fill="var(--nl-bowl-dark)" />
        </g>

        {/* Chopsticks + lifted noodles */}
        <g className="nl-chopsticks">
          <g className="nl-strand">
            <path
              d="M143 76 q-4 10 0 20 t0 20"
              fill="none"
              stroke="var(--nl-noodle)"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M149 78 q4 10 0 20 t0 18"
              fill="none"
              stroke="var(--nl-noodle-edge)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
          <line
            x1="142"
            y1="76"
            x2="178"
            y2="-2"
            stroke="var(--nl-wood)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="150"
            y1="77"
            x2="190"
            y2="6"
            stroke="#9b6a3a"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      </svg>

      <p className="noodle-loader__text">
        {text}
        <span>.</span>
        <span>.</span>
        <span>.</span>
      </p>
      {subtext && <p className="noodle-loader__sub">{subtext}</p>}
    </div>
  );

  if (overlay) {
    return <div className="noodle-loader--overlay">{content}</div>;
  }

  return content;
}
