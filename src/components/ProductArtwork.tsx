import { useId, useState } from 'react';
import type { ProductArtworkId } from '../types';

interface ProductArtworkProps {
  artwork: ProductArtworkId;
  accentColor: string;
  imageUrl?: string;
  name: string;
}

export function ProductArtwork({
  artwork,
  accentColor,
  imageUrl,
  name,
}: ProductArtworkProps) {
  const [imgError, setImgError] = useState(false);
  const uid = useId().replace(/:/g, '');
  const bgId = `bg-${artwork}-${uid}`;
  const glowId = `glow-${artwork}-${uid}`;
  const grainId = `grain-${artwork}-${uid}`;
  const neonGlowId = `neonglow-${artwork}-${uid}`;

  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className="product-media-img"
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 240 160"
      className="product-media-svg"
      role="img"
      aria-label={name}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#05070B" />
          <stop offset="55%" stopColor="#0B0F19" />
          <stop offset="100%" stopColor="#060911" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="56%" r="54%">
          <stop offset="0%" stopColor="#00A8FF" stopOpacity="0.34" />
          <stop offset="48%" stopColor="#0055FF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#05070B" stopOpacity="0" />
        </radialGradient>
        <filter id={grainId} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="3"
            seed="7"
            result="noise"
          />
          <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
          <feComponentTransfer in="mono" result="faint">
            <feFuncA type="linear" slope="0.09" />
          </feComponentTransfer>
          <feBlend in="SourceGraphic" in2="faint" mode="screen" />
        </filter>
        <filter id={neonGlowId} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.8" result="blur1" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="6.5" result="blur2" />
          <feMerge>
            <feMergeNode in="blur2" />
            <feMergeNode in="blur1" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="240" height="160" rx="14" fill={`url(#${bgId})`} filter={`url(#${grainId})`} />
      <rect width="240" height="160" rx="14" fill={`url(#${glowId})`} />
      <circle cx="195" cy="34" r="40" fill="#0094FF" opacity="0.12" />
      <circle cx="44" cy="134" r="32" fill={accentColor} opacity="0.2" />
      <path
        d="M16 144 H224"
        stroke="#48D8FF"
        strokeOpacity="0.45"
        strokeWidth="1.4"
        strokeDasharray="4 6"
        filter={`url(#${neonGlowId})`}
      />

      {artwork === 'sneaker-runner' && (
        <g transform="translate(28, 36)">
          <ellipse cx="92" cy="88" rx="72" ry="9" fill="#008CFF" opacity="0.34" />
          <path
            d="M18 66 C14 52, 22 40, 38 40 L62 24 C74 16, 84 18, 94 28 L124 44 C146 48, 166 56, 168 68 L168 76 L18 76 Z"
            fill="#141A29"
            stroke="#DCEEFF"
            strokeWidth="2.1"
          />
          <path
            d="M15 74 L170 72 C174 79, 168 85, 154 85 L22 85 C12 85, 10 78, 15 74 Z"
            fill="#EAF6FF"
            stroke="#00B2FF"
            strokeWidth="2.4"
            filter={`url(#${neonGlowId})`}
          />
          <path
            d="M74 36 L112 52 M84 31 L118 46"
            stroke="#7CE6FF"
            strokeWidth="3.2"
            strokeLinecap="round"
            filter={`url(#${neonGlowId})`}
          />
          <path
            d="M32 62 L145 62"
            stroke="#42D2FF"
            strokeOpacity="0.85"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
        </g>
      )}

      {artwork === 'sneaker-court' && (
        <g transform="translate(30, 38)">
          <ellipse cx="90" cy="86" rx="70" ry="8" fill="#008CFF" opacity="0.34" />
          <path
            d="M20 68 L22 36 C32 34, 42 40, 52 40 L74 22 L100 34 L148 52 C160 56, 164 62, 164 70 Z"
            fill="#131826"
            stroke="#E2F1FF"
            strokeWidth="2.4"
          />
          <path
            d="M18 69 L166 69 L164 81 L20 81 Z"
            fill="#DDEEFF"
            stroke="#00AEFF"
            strokeWidth="2.4"
            filter={`url(#${neonGlowId})`}
          />
          <path d="M22 40 L48 58 L22 66 Z" fill="#00A6FF" />
          <path
            d="M78 30 L94 38 M86 26 L102 34"
            stroke="#84EBFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            filter={`url(#${neonGlowId})`}
          />
        </g>
      )}

      {artwork === 'sneaker-trail' && (
        <g transform="translate(28, 34)">
          <ellipse cx="92" cy="90" rx="74" ry="8" fill="#008CFF" opacity="0.34" />
          <path
            d="M18 68 L24 34 L46 28 L72 16 L102 28 L138 46 C158 52, 168 60, 168 70 Z"
            fill="#121827"
            stroke="#DDEEFF"
            strokeWidth="2.1"
          />
          <path
            d="M14 70 L170 70 L166 84 L154 80 L142 85 L128 80 L114 85 L100 80 L86 85 L72 80 L58 85 L44 80 L30 85 L16 80 Z"
            fill="#0A0E17"
            stroke="#00B2FF"
            strokeWidth="2.2"
            filter={`url(#${neonGlowId})`}
          />
          <path
            d="M52 44 L86 30 L122 50"
            fill="none"
            stroke="#8AEBFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={`url(#${neonGlowId})`}
          />
        </g>
      )}

      {artwork === 'hoodie' && (
        <g transform="translate(54, 16)">
          <path
            d="M42 18 C46 6, 86 6, 90 18 L118 32 L128 84 L108 88 L100 54 L100 120 L32 120 L32 54 L24 88 L4 84 L14 32 Z"
            fill="#121725"
            stroke="#E5F3FF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M44 20 C54 34, 78 34, 88 20"
            fill="none"
            stroke="#42D4FF"
            strokeWidth="2.6"
            filter={`url(#${neonGlowId})`}
          />
          <path
            d="M58 32 L58 50 M74 32 L74 50"
            stroke="#94EEFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M44 84 L88 84 L92 108 L40 108 Z"
            fill="#00A6FF"
            fillOpacity="0.16"
            stroke="#3CD2FF"
            strokeWidth="1.8"
            filter={`url(#${neonGlowId})`}
          />
        </g>
      )}

      {artwork === 'tshirt' && (
        <g transform="translate(52, 20)">
          <path
            d="M44 16 C54 26, 82 26, 92 16 L124 30 L114 60 L96 54 L96 116 L40 116 L40 54 L22 60 L12 30 Z"
            fill="#131826"
            stroke="#E5F3FF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect
            x="50"
            y="46"
            width="36"
            height="14"
            rx="4"
            fill="#00B7FF"
            stroke="#C9F5FF"
            strokeWidth="1.2"
            filter={`url(#${neonGlowId})`}
          />
        </g>
      )}

      {artwork === 'cargo' && (
        <g transform="translate(64, 18)">
          <path
            d="M20 12 L92 12 L100 122 L66 122 L56 54 L46 122 L12 122 Z"
            fill="#131826"
            stroke="#E5F3FF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect
            x="10"
            y="52"
            width="20"
            height="28"
            rx="3"
            fill="#009DFF"
            fillOpacity="0.22"
            stroke="#4AD6FF"
            strokeWidth="1.8"
            filter={`url(#${neonGlowId})`}
          />
          <rect
            x="82"
            y="52"
            width="20"
            height="28"
            rx="3"
            fill="#009DFF"
            fillOpacity="0.22"
            stroke="#4AD6FF"
            strokeWidth="1.8"
            filter={`url(#${neonGlowId})`}
          />
        </g>
      )}

      {artwork === 'cap' && (
        <g transform="translate(46, 36)">
          <path
            d="M28 62 C28 24, 56 10, 86 10 C114 10, 134 28, 134 62 Z"
            fill="#141928"
            stroke="#E5F3FF"
            strokeWidth="2.2"
          />
          <path
            d="M26 62 C70 58, 128 60, 158 76 C142 84, 96 80, 26 70 Z"
            fill="#00A8FF"
            stroke="#BCEFFF"
            strokeWidth="1.2"
            filter={`url(#${neonGlowId})`}
          />
          <path
            d="M84 10 L84 60"
            stroke="#85EAFF"
            strokeOpacity="0.8"
            strokeWidth="2"
          />
          <circle cx="84" cy="10" r="4.5" fill="#46D6FF" filter={`url(#${neonGlowId})`} />
        </g>
      )}

      {artwork === 'bag' && (
        <g transform="translate(64, 22)">
          <path
            d="M36 22 C36 8, 76 8, 76 22"
            fill="none"
            stroke="#E5F3FF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect
            x="18"
            y="24"
            width="76"
            height="92"
            rx="16"
            fill="#131826"
            stroke="#E5F3FF"
            strokeWidth="2.2"
          />
          <rect
            x="28"
            y="54"
            width="56"
            height="44"
            rx="9"
            fill="#009EFF"
            fillOpacity="0.18"
            stroke="#44D4FF"
            strokeWidth="2"
            filter={`url(#${neonGlowId})`}
          />
          <rect
            x="46"
            y="40"
            width="20"
            height="8"
            rx="3"
            fill="#90ECFF"
            filter={`url(#${neonGlowId})`}
          />
        </g>
      )}

      {artwork === 'socks' && (
        <g transform="translate(60, 22)">
          <path
            d="M22 14 L50 14 L50 68 L74 84 C82 90, 78 106, 64 106 L28 96 C22 92, 22 84, 22 76 Z"
            fill="#141928"
            stroke="#E5F3FF"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M22 26 L50 26 M22 34 L50 34"
            stroke="#3CD2FF"
            strokeWidth="3.6"
            filter={`url(#${neonGlowId})`}
          />
          <path
            d="M66 22 L94 22 L94 74 L116 90 C124 96, 120 112, 106 112 L72 102 C66 98, 66 90, 66 82 Z"
            fill="#1B2336"
            stroke="#46D6FF"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M66 34 L94 34 M66 42 L94 42"
            stroke="#A8F2FF"
            strokeWidth="3.2"
          />
        </g>
      )}
    </svg>
  );
}
