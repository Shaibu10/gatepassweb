import React from 'react';

interface InstitutionCrestSvgProps {
  className?: string;
}

export const InstitutionCrestSvg: React.FC<InstitutionCrestSvgProps> = ({ className = 'w-full h-full' }) => {
  const rays = [];
  for (let deg = 190; deg <= 350; deg += 16) {
    const rad = (deg * Math.PI) / 180;
    const x1 = 50 + Math.cos(rad) * 13;
    const y1 = 41 + Math.sin(rad) * 13;
    const x2 = 50 + Math.cos(rad) * 26;
    const y2 = 41 + Math.sin(rad) * 26;
    rays.push(
      <line
        key={deg}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#F5C42E"
        strokeWidth="2.1"
        strokeLinecap="round"
      />,
    );
  }

  const gearTeeth = [];
  for (let deg = 0; deg < 360; deg += 45) {
    const rad = (deg * Math.PI) / 180;
    const x1 = 68 + Math.cos(rad) * 5.6;
    const y1 = 65 + Math.sin(rad) * 5.6;
    const x2 = 68 + Math.cos(rad) * 9.8;
    const y2 = 65 + Math.sin(rad) * 9.8;
    gearTeeth.push(
      <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFFFFF" strokeWidth="2.4" />,
    );
  }

  return (
    <svg viewBox="0 0 100 108" className={className} role="img" aria-label="Default institution shield crest">
      <defs>
        <clipPath id="crest-inner-clip">
          <path d="M13 8 H87 V53 C87 74 63 85 50 89 C37 85 13 74 13 53 Z" />
        </clipPath>
      </defs>

      {/* Outer Shield */}
      <path
        d="M8 3 H92 V52 C92 76 66 89 50 94 C34 89 8 76 8 52 Z"
        fill="#FFFFFF"
        stroke="#222825"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Inner Clipped Field */}
      <g clipPath="url(#crest-inner-clip)">
        <rect x="13" y="8" width="74" height="39" fill="#FFFFFF" />
        <rect x="13" y="47" width="74" height="43" fill="#2A6D3C" />

        {/* Rising Sun */}
        {rays}
        <circle cx="50" cy="41" r="10.5" fill="#F5C42E" />

        {/* Open Book */}
        <path
          d="M50 38 Q39 33 28 37 L26 48 Q39 46 50 49 Z"
          fill="#FFFFFF"
          stroke="#222825"
          strokeWidth="1.6"
        />
        <path
          d="M50 38 Q61 33 72 37 L74 48 Q61 46 50 49 Z"
          fill="#FFFFFF"
          stroke="#222825"
          strokeWidth="1.6"
        />

        {/* Center divider stem */}
        <line x1="50" y1="50" x2="50" y2="86" stroke="#FFFFFF" strokeWidth="1.5" />

        {/* Crossed hammers emblem */}
        <line x1="24" y1="58" x2="40" y2="72" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="40" y1="58" x2="24" y2="72" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />

        {/* Gear wheel emblem */}
        {gearTeeth}
        <circle cx="68" cy="65" r="5.6" fill="#FFFFFF" />
        <circle cx="68" cy="65" r="2.5" fill="#2A6D3C" />
      </g>

      {/* Inner Shield Outline */}
      <path
        d="M13 8 H87 V53 C87 74 63 85 50 89 C37 85 13 74 13 53 Z"
        fill="none"
        stroke="#222825"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Curved Motto Ribbon */}
      <path
        d="M4 82 Q50 93 96 82 L93 98 Q50 107 7 98 Z"
        fill="#EAD04F"
        stroke="#222825"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <text
        x="50"
        y="94.5"
        textAnchor="middle"
        fill="#222825"
        fontSize="6.4"
        fontWeight="bold"
        fontFamily="sans-serif"
      >
        TRUTH &amp; EXCELLENCE
      </text>
    </svg>
  );
};
