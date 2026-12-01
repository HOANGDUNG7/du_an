import React from 'react';
import { normalizeText } from '../../lib/format.js';

export function resolveCategoryStudioKind({ title = '', slug = '', artKind = '' } = {}) {
  const raw = normalizeText(`${title} ${slug.replace(/-/g, ' ')} ${artKind}`);
  if (/\b(balo|backpack)\b/.test(raw)) return 'backpack';
  if (/\b(tui chong soc|tui|sleeve|bao da|cap laptop)\b/.test(raw)) return 'sleeve';
  if (/\b(lot chuot|ban di|desk mat|pad|ke tay|mat|wrist)\b/.test(raw)) return 'mat';
  if (/\b(tai nghe|headphone|earbud|airpod|loa|audio)\b/.test(raw)) return 'headphone';
  if (/\b(man hinh|monitor|display)\b/.test(raw)) return 'monitor';
  if (/\b(ban phim|keyboard)\b/.test(raw)) return 'keyboard';
  if (/\b(chuot|mouse)\b/.test(raw)) return 'mouse';
  if (/\b(dien thoai|iphone|smartphone|di dong)\b/.test(raw)) return 'phone';
  if (/\b(may tinh bang|ipad|tablet)\b/.test(raw)) return 'tablet';
  if (/\b(dong ho|watch)\b/.test(raw)) return 'watch';
  if (/\b(laptop|lap top|macbook|notebook|mac)\b/.test(raw)) return 'laptop';
  return 'accessories';
}

function StudioLaptops({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-scrMain`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="38%" stopColor="#1d4ed8" />
          <stop offset="72%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
        <linearGradient id={`${uid}-scrLeft`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#78350f" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#fef3c7" />
        </linearGradient>
        <linearGradient id={`${uid}-scrRight`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#042f2e" />
          <stop offset="55%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
        <linearGradient id={`${uid}-alu`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#bfc3c9" />
          <stop offset="22%" stopColor="#eceef2" />
          <stop offset="50%" stopColor="#d5d8de" />
          <stop offset="82%" stopColor="#f3f4f6" />
          <stop offset="100%" stopColor="#9ca3af" />
        </linearGradient>
        <linearGradient id={`${uid}-darkAlu`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1f2937" />
          <stop offset="50%" stopColor="#4b5563" />
          <stop offset="100%" stopColor="#111827" />
        </linearGradient>
      </defs>

      <ellipse cx="120" cy="138" rx="98" ry="8" fill="#000" opacity="0.11" />

      {/* Center-back flagship 16" laptop */}
      <g>
        <rect x="64" y="22" width="112" height="74" rx="5" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
        <rect x="68" y="26" width="104" height="65" rx="2.5" fill={`url(#${uid}-scrMain)`} />
        <path d="M68 74 C98 46, 134 52, 172 34 L172 91 L68 91 Z" fill="#ffffff" opacity="0.16" />
        <rect x="113" y="25.5" width="14" height="2.8" rx="1" fill="#09090b" />
        <path d="M54 96 H186 L192 101.5 C192 103.5 189 104.5 185 104.5 H55 C51 104.5 48 103.5 48 101.5 Z" fill={`url(#${uid}-alu)`} />
        <rect x="108" y="96" width="24" height="2.2" rx="1" fill="#9ca3af" />
      </g>

      {/* Front-left compact silver ultrabook */}
      <g>
        <ellipse cx="70" cy="134" rx="46" ry="4.5" fill="#000" opacity="0.12" />
        <rect x="30" y="64" width="76" height="50" rx="4" fill="#1f2937" stroke="#6b7280" strokeWidth="0.8" />
        <rect x="33.5" y="67.5" width="69" height="42.5" rx="2" fill={`url(#${uid}-scrLeft)`} />
        <path d="M33.5 98 Q66 74 102.5 84 L102.5 110 L33.5 110 Z" fill="#fff7ed" opacity="0.28" />
        <path d="M22 114 H114 L119 118.5 C119 120 116.5 121 113 121 H23 C19.5 121 17 120 17 118.5 Z" fill={`url(#${uid}-alu)`} />
        <rect x="60" y="114" width="16" height="1.8" rx="0.9" fill="#9ca3af" />
      </g>

      {/* Front-right space-black performance laptop */}
      <g>
        <ellipse cx="168" cy="135" rx="48" ry="4.5" fill="#000" opacity="0.15" />
        <rect x="130" y="60" width="80" height="53" rx="4" fill="#09090b" stroke="#374151" strokeWidth="0.9" />
        <rect x="133.5" y="63.5" width="73" height="45.5" rx="2" fill={`url(#${uid}-scrRight)`} />
        <circle cx="170" cy="85" r="14" fill="none" stroke="#38bdf8" strokeWidth="2.2" opacity="0.85" />
        <path d="M133.5 63.5 L182 63.5 L154 109 L133.5 109 Z" fill="#ffffff" opacity="0.1" />
        <path d="M122 113 H218 L223 118 C223 119.8 220.5 121 216.5 121 H123.5 C119.5 121 117 119.8 117 118 Z" fill={`url(#${uid}-darkAlu)`} />
        <rect x="161" y="113" width="18" height="1.8" rx="0.9" fill="#6b7280" />
      </g>
    </>
  );
}

function StudioKeyboards({ uid }) {
  const keyRows = [0, 1, 2, 3];
  const keyCols = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-kbDark`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#374151" />
          <stop offset="100%" stopColor="#111827" />
        </linearGradient>
        <linearGradient id={`${uid}-kbLight`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>

      <ellipse cx="122" cy="136" rx="92" ry="8" fill="#000" opacity="0.12" />

      {/* Back dark mechanical 75% keyboard */}
      <g transform="translate(26, 30) rotate(-5)">
        <rect x="0" y="0" width="142" height="54" rx="7" fill={`url(#${uid}-kbDark)`} stroke="#4b5563" strokeWidth="1" />
        <rect x="5" y="5" width="132" height="44" rx="4" fill="#0f172a" />
        <rect x="8" y="8" width="11" height="7" rx="1.5" fill="#ff6900" />
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
            if (r === 0 && c === 0) return null;
            if (r === 3 && c >= 3 && c <= 6) {
              return c === 3 ? (
                <rect key={`b-${r}-${c}`} x={8 + c * 12.6} y={8 + r * 9.5} width="48" height="7" rx="1.5" fill="#334155" />
              ) : null;
            }
            return (
              <rect
                key={`b-${r}-${c}`}
                x={8 + c * 12.6}
                y={8 + r * 9.5}
                width="10.4"
                height="7"
                rx="1.5"
                fill={c === 9 && r === 2 ? '#ff6900' : '#1e293b'}
              />
            );
          })
        )}
      </g>

      {/* Front sleek aluminum studio wireless keyboard */}
      <g transform="translate(48, 66)">
        <rect x="0" y="4" width="164" height="60" rx="8" fill="#94a3b8" opacity="0.45" />
        <rect x="0" y="0" width="164" height="58" rx="8" fill={`url(#${uid}-kbLight)`} stroke="#cbd5e1" strokeWidth="1.2" />
        <rect x="6" y="6" width="152" height="46" rx="4.5" fill="#e2e8f0" />
        {keyRows.map((r) =>
          keyCols.map((c) => {
            if (r === 3 && c >= 3 && c <= 7) {
              return c === 3 ? (
                <rect
                  key={`f-${r}-${c}`}
                  x={9 + c * 12.2}
                  y={9 + r * 10.2}
                  width="58.5"
                  height="8"
                  rx="1.8"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="0.6"
                />
              ) : null;
            }
            const isAccent = (r === 0 && c === 0) || (r === 1 && c === 11);
            return (
              <rect
                key={`f-${r}-${c}`}
                x={9 + c * 12.2}
                y={9 + r * 10.2}
                width="10"
                height="8"
                rx="1.8"
                fill={isAccent ? '#1e293b' : '#ffffff'}
                stroke={isAccent ? '#0f172a' : '#cbd5e1'}
                strokeWidth="0.6"
              />
            );
          })
        )}
      </g>
    </>
  );
}

function StudioMice({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-mWhite`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id={`${uid}-mBlack`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#3f3f46" />
          <stop offset="45%" stopColor="#18181b" />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
        <linearGradient id={`${uid}-mSilver`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e4e4e7" />
          <stop offset="55%" stopColor="#a1a1aa" />
          <stop offset="100%" stopColor="#52525b" />
        </linearGradient>
      </defs>

      <ellipse cx="120" cy="136" rx="84" ry="8" fill="#000" opacity="0.11" />

      {/* Left sleek white Magic/Office wireless mouse */}
      <g transform="translate(42, 46) rotate(-8)">
        <ellipse cx="26" cy="84" rx="22" ry="5" fill="#000" opacity="0.1" />
        <rect x="4" y="6" width="44" height="76" rx="22" fill={`url(#${uid}-mWhite)`} stroke="#cbd5e1" strokeWidth="1.2" />
        <line x1="26" y1="8" x2="26" y2="34" stroke="#cbd5e1" strokeWidth="1" />
        <rect x="24" y="16" width="4" height="12" rx="2" fill="#94a3b8" />
      </g>

      {/* Right titanium ergonomic mouse */}
      <g transform="translate(144, 46) rotate(8)">
        <ellipse cx="26" cy="84" rx="22" ry="5" fill="#000" opacity="0.12" />
        <rect x="4" y="6" width="44" height="76" rx="22" fill={`url(#${uid}-mSilver)`} stroke="#71717a" strokeWidth="1" />
        <line x1="26" y1="7" x2="26" y2="35" stroke="#52525b" strokeWidth="1" />
        <rect x="23.8" y="16" width="4.4" height="12" rx="2.2" fill="#27272a" />
      </g>

      {/* Center-front pro wireless gaming mouse */}
      <g transform="translate(90, 28)">
        <ellipse cx="30" cy="106" rx="27" ry="6" fill="#000" opacity="0.18" />
        <path
          d="M30 4 C46 4, 54 18, 53 44 L55 76 C55 95, 44 104, 30 104 C16 104, 5 95, 5 76 L7 44 C6 18, 14 4, 30 4 Z"
          fill={`url(#${uid}-mBlack)`}
          stroke="#52525b"
          strokeWidth="1.1"
        />
        <path d="M9 42 Q30 36 51 42" fill="none" stroke="#3f3f46" strokeWidth="1.1" />
        <line x1="30" y1="5" x2="30" y2="39" stroke="#3f3f46" strokeWidth="1.2" />
        <rect x="27.2" y="15" width="5.6" height="15" rx="2.8" fill="#ff6900" />
        <path d="M23 78 L30 70 L37 78 L30 84 Z" fill="none" stroke="#38bdf8" strokeWidth="1.6" opacity="0.85" />
      </g>
    </>
  );
}

function StudioDeskMat({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-matDark`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="60%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={`${uid}-matSand`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#e7e5e4" />
          <stop offset="50%" stopColor="#d6d3d1" />
          <stop offset="100%" stopColor="#a8a29e" />
        </linearGradient>
      </defs>

      <ellipse cx="120" cy="134" rx="96" ry="8" fill="#000" opacity="0.11" />

      {/* Back warm felt/leather desk mat */}
      <g transform="translate(36, 30) rotate(-4)">
        <rect x="0" y="0" width="152" height="72" rx="10" fill={`url(#${uid}-matSand)`} stroke="#a8a29e" strokeWidth="1.2" />
        <rect x="5" y="5" width="142" height="62" rx="7" fill="none" stroke="#78716c" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.65" />
      </g>

      {/* Main angled charcoal studio desk mat */}
      <g>
        <path
          d="M42 64 L188 54 C194 53.6, 199 57.5, 201 63 L214 116 C215.5 122, 211 127, 204 127.5 L34 132 C27 132.2, 22 127, 24 120.5 L35 71 C36.2 66.8, 38.8 64.3, 42 64 Z"
          fill={`url(#${uid}-matDark)`}
          stroke="#475569"
          strokeWidth="1.2"
        />
        <path
          d="M45 69 L185 59.5 L207 121.5 L31 126 Z"
          fill="none"
          stroke="#64748b"
          strokeWidth="0.9"
          strokeDasharray="3.5 2.5"
          opacity="0.8"
        />
        {/* Minimalist leather brand tag + mouse silhouette on mat */}
        <rect x="172" y="60" width="14" height="6" rx="1.5" fill="#d97706" transform="rotate(-4 172 60)" />
        <ellipse cx="166" cy="98" rx="14" ry="20" transform="rotate(-12 166 98)" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
        <line x1="164" y1="80" x2="165.5" y2="91" stroke="#94a3b8" strokeWidth="1" />
      </g>
    </>
  );
}

function StudioBackpack({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-bpBody`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="50%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={`${uid}-bpFront`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#111827" />
        </linearGradient>
        <linearGradient id={`${uid}-bpLap`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
      </defs>

      <ellipse cx="122" cy="139" rx="74" ry="7.5" fill="#000" opacity="0.14" />

      {/* Slim silver laptop tucked cleanly behind-left to signify Laptop Backpack */}
      <g transform="translate(46, 36) rotate(-10)">
        <rect x="0" y="0" width="54" height="86" rx="5" fill={`url(#${uid}-bpLap)`} stroke="#64748b" strokeWidth="1" />
        <rect x="4" y="4" width="46" height="78" rx="3" fill="#e2e8f0" opacity="0.55" />
      </g>

      {/* Top carry handle */}
      <path d="M112 24 C112 14, 144 14, 144 24" fill="none" stroke="#1e293b" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M116 24 C116 17.5, 140 17.5, 140 24" fill="none" stroke="#64748b" strokeWidth="1.4" strokeLinecap="round" />

      {/* Structured hardshell tech backpack body */}
      <path
        d="M84 48 C84 28, 98 21, 128 21 C158 21, 172 28, 172 48 L176 120 C176 131, 168 137, 156 137 H100 C88 137, 80 131, 80 120 Z"
        fill={`url(#${uid}-bpBody)`}
        stroke="#475569"
        strokeWidth="1.2"
      />

      {/* Upper molded seam & waterproof zipper */}
      <path d="M86 58 Q128 50 170 58" fill="none" stroke="#0f172a" strokeWidth="2.4" />
      <path d="M86 56.5 Q128 48.5 170 56.5" fill="none" stroke="#64748b" strokeWidth="0.9" strokeDasharray="2.5 2" />

      {/* Front geometric tech pocket */}
      <path
        d="M90 74 C90 69, 95 66, 102 66 H154 C161 66, 166 69, 166 74 L168 122 C168 128, 163 131, 156 131 H100 C93 131, 88 128, 88 122 Z"
        fill={`url(#${uid}-bpFront)`}
        stroke="#475569"
        strokeWidth="1"
      />
      <line x1="96" y1="86" x2="160" y2="86" stroke="#09090b" strokeWidth="2.2" />
      <rect x="146" y="84" width="8" height="4" rx="1.5" fill="#ff6900" />
      {/* Subtle metallic badge */}
      <rect x="120" y="40" width="16" height="4.5" rx="1.5" fill="#cbd5e1" opacity="0.85" />
    </>
  );
}

function StudioSleeve({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-slvBody`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="55%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={`${uid}-slvLap`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
      </defs>

      <ellipse cx="122" cy="134" rx="92" ry="7.5" fill="#000" opacity="0.12" />

      {/* Sleek silver ultrabook sliding smoothly out of the right side of the sleeve */}
      <g transform="translate(116, 38) rotate(3)">
        <rect x="0" y="0" width="90" height="78" rx="6" fill={`url(#${uid}-slvLap)`} stroke="#94a3b8" strokeWidth="1.2" />
        <line x1="6" y1="39" x2="84" y2="39" stroke="#cbd5e1" strokeWidth="0.9" opacity="0.6" />
        <circle cx="56" cy="39" r="7" fill="#94a3b8" opacity="0.45" />
      </g>

      {/* Cushioned quilted laptop sleeve */}
      <g transform="translate(30, 34) rotate(-2)">
        <rect x="0" y="0" width="136" height="92" rx="11" fill={`url(#${uid}-slvBody)`} stroke="#475569" strokeWidth="1.3" />
        <rect x="5" y="5" width="126" height="82" rx="8" fill="none" stroke="#64748b" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.75" />
        {/* Soft quilted shockproof channels */}
        <line x1="12" y1="31" x2="124" y2="31" stroke="#0f172a" strokeWidth="1.6" opacity="0.55" />
        <line x1="12" y1="61" x2="124" y2="61" stroke="#0f172a" strokeWidth="1.6" opacity="0.55" />
        {/* Front accessory pocket + orange pull tab */}
        <path d="M12 46 H96 C100 46 103 49 103 53 V82 H12 Z" fill="#1e293b" opacity="0.7" />
        <line x1="14" y1="46" x2="98" y2="46" stroke="#09090b" strokeWidth="2" />
        <rect x="86" y="44" width="9" height="4" rx="1.5" fill="#ff6900" />
      </g>
    </>
  );
}

function StudioHeadphones({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-hpCup`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="137" rx="76" ry="7.5" fill="#000" opacity="0.12" />

      {/* Over-ear studio headphones */}
      <g transform="translate(46, 18)">
        <path d="M18 62 C18 20, 86 20, 86 62" fill="none" stroke="#334155" strokeWidth="9" strokeLinecap="round" />
        <path d="M22 58 C22 25, 82 25, 82 58" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="8" y="56" width="22" height="44" rx="11" fill={`url(#${uid}-hpCup)`} stroke="#64748b" strokeWidth="1.1" />
        <rect x="26" y="60" width="7" height="36" rx="3.5" fill="#1e293b" />
        <rect x="74" y="56" width="22" height="44" rx="11" fill={`url(#${uid}-hpCup)`} stroke="#64748b" strokeWidth="1.1" />
        <rect x="71" y="60" width="7" height="36" rx="3.5" fill="#1e293b" />
      </g>

      {/* Wireless earbuds charging case in front-right */}
      <g transform="translate(136, 70)">
        <rect x="0" y="14" width="56" height="46" rx="16" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.3" />
        <line x1="2" y1="28" x2="54" y2="28" stroke="#cbd5e1" strokeWidth="1.1" />
        <circle cx="28" cy="41" r="2.2" fill="#22c55e" />
        <circle cx="19" cy="12" r="8" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
        <circle cx="37" cy="12" r="8" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
      </g>
    </>
  );
}

function StudioMonitor({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-monScr`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="45%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="138" rx="64" ry="6.5" fill="#000" opacity="0.12" />
      <path d="M108 106 L104 132 H136 L132 106 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
      <rect x="92" y="131" width="56" height="4.5" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
      <rect x="44" y="20" width="152" height="90" rx="6" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />
      <rect x="49" y="25" width="142" height="78" rx="2.5" fill={`url(#${uid}-monScr)`} />
      <path d="M49 84 C92 52, 140 66, 191 36 L191 103 L49 103 Z" fill="#ffffff" opacity="0.18" />
    </>
  );
}

function StudioPhones({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-phMid`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4c1d95" />
          <stop offset="50%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="138" rx="68" ry="7" fill="#000" opacity="0.12" />
      <rect x="62" y="30" width="46" height="98" rx="9" fill="#e9d5ff" stroke="#c084fc" strokeWidth="1" />
      <rect x="132" y="32" width="46" height="96" rx="9" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
      <rect x="94" y="22" width="52" height="108" rx="10" fill="#18181b" stroke="#52525b" strokeWidth="1.2" />
      <rect x="97.5" y="25.5" width="45" height="101" rx="7.5" fill={`url(#${uid}-phMid)`} />
      <rect x="112" y="29" width="16" height="4.5" rx="2.2" fill="#09090b" />
    </>
  );
}

function StudioTablets({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-tabScr`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#e0f2fe" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="138" rx="72" ry="7" fill="#000" opacity="0.12" />
      <rect x="62" y="20" width="80" height="108" rx="8" fill="#18181b" stroke="#52525b" strokeWidth="1.2" />
      <rect x="67" y="25" width="70" height="98" rx="4" fill="#1e1b4b" />
      <circle cx="102" cy="74" r="24" fill="#7c3aed" opacity="0.55" />
      <rect x="106" y="34" width="72" height="96" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
      <rect x="111" y="39" width="62" height="86" rx="4" fill={`url(#${uid}-tabScr)`} />
      <path d="M111 102 Q142 66 173 82 L173 125 L111 125 Z" fill="#ffffff" opacity="0.3" />
    </>
  );
}

function StudioWatches() {
  return (
    <>
      <ellipse cx="120" cy="138" rx="74" ry="7" fill="#000" opacity="0.12" />
      {/* Left watch */}
      <g transform="translate(52, 34)">
        <rect x="12" y="0" width="22" height="92" rx="9" fill="#334155" />
        <rect x="2" y="20" width="42" height="50" rx="11" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
        <circle cx="23" cy="45" r="14" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
      </g>
      {/* Right watch */}
      <g transform="translate(142, 34)">
        <rect x="12" y="0" width="22" height="92" rx="9" fill="#e7e5e4" />
        <rect x="2" y="20" width="42" height="50" rx="11" fill="#18181b" stroke="#a8a29e" strokeWidth="1.2" />
        <circle cx="23" cy="45" r="14" fill="#09090b" stroke="#fb7185" strokeWidth="2" />
      </g>
      {/* Center watch */}
      <g transform="translate(94, 24)">
        <rect x="14" y="0" width="24" height="108" rx="10" fill="#d6d3d1" />
        <rect x="2" y="24" width="48" height="58" rx="13" fill="#09090b" stroke="#a8a29e" strokeWidth="2" />
        <circle cx="26" cy="53" r="16" fill="none" stroke="#22c55e" strokeWidth="2.5" />
        <circle cx="26" cy="53" r="11" fill="none" stroke="#ff6900" strokeWidth="2.5" />
      </g>
    </>
  );
}

function StudioAccessories({ uid }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-accHub`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="50%" stopColor="#334155" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>

      <ellipse cx="120" cy="137" rx="80" ry="7.5" fill="#000" opacity="0.11" />

      {/* USB-C Multiport Aluminum Hub */}
      <g transform="translate(48, 32)">
        <path d="M36 0 C36 -10, 62 -10, 62 12" fill="none" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="28" y="-6" width="14" height="8" rx="2" fill="#334155" />
        <rect x="0" y="12" width="54" height="88" rx="10" fill={`url(#${uid}-accHub)`} stroke="#64748b" strokeWidth="1.2" />
        <rect x="8" y="28" width="12" height="5" rx="1.5" fill="#0f172a" />
        <rect x="8" y="42" width="12" height="5" rx="1.5" fill="#0f172a" />
        <rect x="8" y="56" width="14" height="6" rx="1.5" fill="#0f172a" />
        <circle cx="42" cy="86" r="2.2" fill="#38bdf8" />
      </g>

      {/* GaN Fast Charger Adapter */}
      <g transform="translate(114, 54)">
        <rect x="16" y="-10" width="5" height="12" rx="1.5" fill="#94a3b8" />
        <rect x="35" y="-10" width="5" height="12" rx="1.5" fill="#94a3b8" />
        <rect x="0" y="0" width="56" height="64" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.3" />
        <rect x="21" y="24" width="14" height="5" rx="2.5" fill="#334155" />
        <rect x="21" y="36" width="14" height="5" rx="2.5" fill="#ff6900" />
      </g>

      {/* Sleek silver/white smart tag / wireless puck in front */}
      <g transform="translate(88, 92)">
        <circle cx="22" cy="22" r="20" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
        <circle cx="22" cy="22" r="12" fill="#cbd5e1" />
        <circle cx="20" cy="20" r="4" fill="#ffffff" opacity="0.65" />
      </g>
    </>
  );
}

const STUDIO_IMAGES = {
  laptop: '/images/categories/laptop.png',
  keyboard: '/images/categories/ban-phim.png',
  mouse: '/images/categories/chuot.png',
  mat: '/images/categories/lot-chuot.png',
  backpack: '/images/categories/balo-laptop.png',
  sleeve: '/images/categories/tui-chong-soc.png',
};

const STUDIO_RENDERERS = {
  laptop: StudioLaptops,
  keyboard: StudioKeyboards,
  mouse: StudioMice,
  mat: StudioDeskMat,
  backpack: StudioBackpack,
  sleeve: StudioSleeve,
  headphone: StudioHeadphones,
  monitor: StudioMonitor,
  phone: StudioPhones,
  tablet: StudioTablets,
  watch: StudioWatches,
  accessories: StudioAccessories,
};

export default function CategoryStudioArt({ kind, title = '', slug = '', artKind = '', className = '' }) {
  const reactId = React.useId ? React.useId() : 'cat';
  const uid = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const resolved = kind || resolveCategoryStudioKind({ title, slug, artKind });

  if (STUDIO_IMAGES[resolved]) {
    return (
      <img
        className={`cat-studio-photo ${className}`.trim()}
        src={STUDIO_IMAGES[resolved]}
        alt=""
        loading="lazy"
        decoding="async"
      />
    );
  }

  const Renderer = STUDIO_RENDERERS[resolved] || StudioAccessories;

  return (
    <svg
      className={`cat-studio-art ${className}`.trim()}
      viewBox="0 0 240 156"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <Renderer uid={uid} />
    </svg>
  );
}
