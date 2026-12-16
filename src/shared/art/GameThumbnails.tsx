import React from 'react';
import type { GameId } from '../types';

export const GameThumbnail: React.FC<{ gameId: GameId; title: string }> = ({ gameId, title }) => {
  switch (gameId) {
    case 'animal-dash':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <defs>
            <linearGradient id="dashSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill="url(#dashSky)" />
          <circle cx="268" cy="44" r="24" fill="#FDE047" stroke="#2B1E1A" strokeWidth="3" />
          <path d="M0 148 Q80 120 160 146 T320 138 L320 200 L0 200 Z" fill="#86EFAC" stroke="#2B1E1A" strokeWidth="3" />
          <rect x="0" y="158" width="320" height="42" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3" />
          <ellipse cx="96" cy="145" rx="34" ry="8" fill="rgba(43,30,26,0.18)" />
          {/* Pip Dino leaping */}
          <g transform="translate(96, 118)">
            <ellipse cx="-20" cy="4" rx="14" ry="8" transform="rotate(-20 -20 4)" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3.5" />
            <ellipse cx="0" cy="0" rx="22" ry="18" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3.5" />
            <ellipse cx="4" cy="3" rx="13" ry="11" fill="#DCFCE7" />
            <circle cx="-18" cy="-28" r="7" fill="#16A34A" stroke="#2B1E1A" strokeWidth="3" />
            <circle cx="-22" cy="-14" r="6" fill="#16A34A" stroke="#2B1E1A" strokeWidth="3" />
            <ellipse cx="2" cy="-30" rx="25" ry="22" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="-4" cy="-33" r="6.5" fill="#FFFFFF" />
            <circle cx="-3" cy="-33" r="4" fill="#2B1E1A" />
            <circle cx="-1.5" cy="-35" r="1.8" fill="#FFFFFF" />
            <circle cx="13" cy="-33" r="6.5" fill="#FFFFFF" />
            <circle cx="14" cy="-33" r="4" fill="#2B1E1A" />
            <circle cx="15.5" cy="-35" r="1.8" fill="#FFFFFF" />
            <ellipse cx="18" cy="-24" rx="5" ry="3" fill="#FCA5A5" />
          </g>
          {/* Cute Turtle Obstacle */}
          <g transform="translate(226, 148)">
            <path d="M-24 10 A24 22 0 0 1 24 10 Z" fill="#10B981" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="-26" cy="2" r="9" fill="#86EFAC" stroke="#2B1E1A" strokeWidth="3" />
            <path d="M-29 1 L-24 1" stroke="#2B1E1A" strokeWidth="2.5" strokeLinecap="round" />
          </g>
          {/* Floating Star */}
          <polygon points="184,56 190,69 204,71 194,81 196,95 184,88 172,95 174,81 164,71 178,69" fill="#FACC15" stroke="#2B1E1A" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      );

    case 'wing-hop':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#BAE6FD" />
          <ellipse cx="75" cy="48" rx="34" ry="18" fill="#FFFFFF" stroke="#2B1E1A" strokeWidth="3" />
          <ellipse cx="255" cy="40" rx="28" ry="14" fill="#FFFFFF" stroke="#2B1E1A" strokeWidth="3" />
          {/* Bamboo Gates */}
          <g stroke="#2B1E1A" strokeWidth="3.5">
            <rect x="205" y="-6" width="36" height="72" rx="8" fill="#22C55E" />
            <rect x="200" y="54" width="46" height="16" rx="6" fill="#4ADE80" />
            <rect x="205" y="136" width="36" height="72" rx="8" fill="#22C55E" />
            <rect x="200" y="130" width="46" height="16" rx="6" fill="#4ADE80" />
          </g>
          {/* Hoot the Owl */}
          <g transform="translate(116, 102)">
            <ellipse cx="-18" cy="4" rx="16" ry="10" transform="rotate(-24 -18 4)" fill="#8B5CF6" stroke="#2B1E1A" strokeWidth="3.5" />
            <ellipse cx="0" cy="0" rx="25" ry="23" fill="#A78BFA" stroke="#2B1E1A" strokeWidth="3.5" />
            <ellipse cx="4" cy="7" rx="15" ry="13" fill="#EDE9FE" />
            <circle cx="-7" cy="-6" r="8" fill="#FFFFFF" stroke="#2B1E1A" strokeWidth="2.5" />
            <circle cx="11" cy="-6" r="8" fill="#FFFFFF" stroke="#2B1E1A" strokeWidth="2.5" />
            <circle cx="-5" cy="-6" r="4" fill="#2B1E1A" />
            <circle cx="13" cy="-6" r="4" fill="#2B1E1A" />
            <polygon points="0,-2 8,2 0,6" fill="#F59E0B" stroke="#2B1E1A" strokeWidth="2.5" />
          </g>
        </svg>
      );

    case 'moto-hills':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#FED7AA" />
          <circle cx="255" cy="48" r="22" fill="#FACC15" stroke="#2B1E1A" strokeWidth="3" />
          <path d="M0 155 Q72 108 145 148 T320 124 L320 200 L0 200 Z" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3.5" />
          {/* Fuel Can */}
          <g transform="translate(245, 98)">
            <rect x="-12" y="-14" width="24" height="28" rx="5" fill="#EF4444" stroke="#2B1E1A" strokeWidth="3" />
            <rect x="-6" y="-20" width="12" height="6" rx="2" fill="#FACC15" stroke="#2B1E1A" strokeWidth="2.5" />
          </g>
          {/* Cartoon Motorbike + Rusty Fox */}
          <g transform="translate(132, 114) rotate(-14)">
            <circle cx="-26" cy="22" r="15" fill="#334155" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="-26" cy="22" r="6" fill="#E2E8F0" />
            <circle cx="28" cy="22" r="15" fill="#334155" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="28" cy="22" r="6" fill="#E2E8F0" />
            <path d="M-24 20 L-4 2 L24 4 L28 20 Z" fill="#F97316" stroke="#2B1E1A" strokeWidth="3.5" strokeLinejoin="round" />
            {/* Fox Rider */}
            <circle cx="-2" cy="-16" r="15" fill="#FB923C" stroke="#2B1E1A" strokeWidth="3.5" />
            <polygon points="-14,-24 -18,-38 -4,-29" fill="#FB923C" stroke="#2B1E1A" strokeWidth="3" />
            <polygon points="4,-29 15,-38 12,-24" fill="#FB923C" stroke="#2B1E1A" strokeWidth="3" />
            <circle cx="4" cy="-17" r="4" fill="#2B1E1A" />
          </g>
        </svg>
      );

    case 'jetpack-squad':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <defs>
            <linearGradient id="jetSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A5B4FC" />
              <stop offset="100%" stopColor="#E0E7FF" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill="url(#jetSky)" />
          {/* Arena Platforms */}
          <rect x="26" y="136" width="96" height="16" rx="7" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3" />
          <rect x="192" y="114" width="102" height="16" rx="7" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3" />
          {/* Jetpack Flames */}
          <ellipse cx="80" cy="112" rx="9" ry="18" fill="#F97316" stroke="#2B1E1A" strokeWidth="2.5" />
          <ellipse cx="80" cy="108" rx="4" ry="10" fill="#FDE047" />
          {/* Flying Dino Hero */}
          <g transform="translate(94, 82)">
            <rect x="-22" y="-12" width="12" height="24" rx="5" fill="#64748B" stroke="#2B1E1A" strokeWidth="3" />
            <ellipse cx="0" cy="0" rx="18" ry="16" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="2" cy="-22" r="18" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="7" cy="-24" r="5" fill="#FFFFFF" />
            <circle cx="8.5" cy="-24" r="3" fill="#2B1E1A" />
            <rect x="12" y="-6" width="24" height="10" rx="4" fill="#38BDF8" stroke="#2B1E1A" strokeWidth="3" />
          </g>
          {/* Bubble Blasts */}
          <circle cx="152" cy="76" r="8" fill="#38BDF8" stroke="#2B1E1A" strokeWidth="2.5" />
          <circle cx="182" cy="70" r="10" fill="#38BDF8" stroke="#2B1E1A" strokeWidth="2.5" />
          {/* Rival Bot */}
          <g transform="translate(244, 86)">
            <ellipse cx="0" cy="0" rx="18" ry="16" fill="#FB923C" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="-2" cy="-20" r="16" fill="#FB923C" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="-7" cy="-22" r="4" fill="#2B1E1A" />
          </g>
        </svg>
      );

    case 'cloud-jumper':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <defs>
            <linearGradient id="cloudSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill="url(#cloudSky)" />
          {/* Fluffy & Spring Clouds */}
          <g stroke="#2B1E1A" strokeWidth="3.5">
            <rect x="44" y="142" width="106" height="24" rx="12" fill="#FFFFFF" />
            <rect x="182" y="96" width="98" height="24" rx="12" fill="#FBCFE8" />
            <rect x="74" y="50" width="90" height="22" rx="11" fill="#FDE047" />
          </g>
          {/* Rainbow Balloon */}
          <circle cx="232" cy="46" r="15" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3" />
          <line x1="232" y1="61" x2="232" y2="78" stroke="#2B1E1A" strokeWidth="2.5" />
          {/* Jumping Clover Bunny */}
          <g transform="translate(104, 102)">
            <ellipse cx="-8" cy="-42" rx="6" ry="15" transform="rotate(-12 -8 -42)" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="3" />
            <ellipse cx="8" cy="-42" rx="6" ry="15" transform="rotate(12 8 -42)" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="3" />
            <ellipse cx="0" cy="-18" rx="20" ry="17" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="3.5" />
            <ellipse cx="0" cy="4" rx="16" ry="14" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="3.5" />
            <circle cx="-6" cy="-20" r="4" fill="#2B1E1A" />
            <circle cx="7" cy="-20" r="4" fill="#2B1E1A" />
            <ellipse cx="-11" cy="-14" rx="3.5" ry="2" fill="#FDBA74" />
            <ellipse cx="11" cy="-14" rx="3.5" ry="2" fill="#FDBA74" />
          </g>
        </svg>
      );

    case 'noodle-snake':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#DCFCE7" />
          <path d="M54 140 C54 88, 126 88, 126 124 C126 160, 198 160, 198 108 C198 76, 224 72, 238 82" fill="none" stroke="#2B1E1A" strokeWidth="34" strokeLinecap="round" />
          <path d="M54 140 C54 88, 126 88, 126 124 C126 160, 198 160, 198 108 C198 76, 224 72, 238 82" fill="none" stroke="#4ADE80" strokeWidth="26" strokeLinecap="round" />
          <circle cx="242" cy="84" r="18" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3.5" />
          <circle cx="248" cy="78" r="4" fill="#2B1E1A" />
          <circle cx="278" cy="136" r="14" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3" />
        </svg>
      );

    case 'bubble-bricks':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <defs>
            <linearGradient id="reefBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FCE7F3" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill="url(#reefBg)" />
          <circle cx="48" cy="112" r="7" fill="rgba(255,255,255,0.55)" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="272" cy="96" r="11" fill="#C084FC" stroke="#2B1E1A" strokeWidth="2.8" />
          <g stroke="#2B1E1A" strokeWidth="3">
            <rect x="28" y="24" width="60" height="22" rx="8" fill="#FB7185" />
            <rect x="96" y="24" width="60" height="22" rx="8" fill="#FACC15" />
            <rect x="164" y="24" width="60" height="22" rx="8" fill="#38BDF8" />
            <rect x="232" y="24" width="60" height="22" rx="8" fill="#4ADE80" />
            <rect x="62" y="54" width="60" height="22" rx="8" fill="#C084FC" />
            <rect x="130" y="54" width="60" height="22" rx="8" fill="#FB923C" />
            <rect x="198" y="54" width="60" height="22" rx="8" fill="#F472B6" />
          </g>
          {/* Critter Captain peeking over Seashell Paddle */}
          <g transform="translate(160, 148)">
            <circle cx="0" cy="-2" r="15" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="3" />
            <circle cx="-5" cy="-4" r="3" fill="#2B1E1A" />
            <circle cx="5" cy="-4" r="3" fill="#2B1E1A" />
          </g>
          <circle cx="192" cy="108" r="11" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="3.2" />
          <rect x="104" y="156" width="112" height="19" rx="9.5" fill="#EC4899" stroke="#2B1E1A" strokeWidth="3.5" />
        </svg>
      );

    case 'fruit-catch':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <defs>
            <linearGradient id="orchardSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE4E6" />
              <stop offset="100%" stopColor="#FEF9C3" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill="url(#orchardSky)" />
          <path d="M0 154 Q90 128 175 152 T320 144 L320 200 L0 200 Z" fill="#86EFAC" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="84" cy="52" r="15" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3" />
          <ellipse cx="86" cy="36" rx="6" ry="3" fill="#22C55E" stroke="#2B1E1A" strokeWidth="2.5" />
          <circle cx="228" cy="62" r="15" fill="#FB923C" stroke="#2B1E1A" strokeWidth="3" />
          <polygon points="160,26 165,38 178,40 168,48 171,61 160,55 149,61 152,48 142,40 155,38" fill="#FACC15" stroke="#2B1E1A" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Mochi Panda + Woven Basket */}
          <circle cx="160" cy="112" r="22" fill="#FFFFFF" stroke="#2B1E1A" strokeWidth="3.5" />
          <circle cx="143" cy="94" r="7" fill="#334155" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="177" cy="94" r="7" fill="#334155" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="152" cy="111" r="4" fill="#2B1E1A" />
          <circle cx="168" cy="111" r="4" fill="#2B1E1A" />
          <path d="M108 134 L212 134 L196 174 L124 174 Z" fill="#D97706" stroke="#2B1E1A" strokeWidth="3.5" strokeLinejoin="round" />
          <rect x="103" y="128" width="114" height="11" rx="5.5" fill="#FBBF24" stroke="#2B1E1A" strokeWidth="3" />
        </svg>
      );

    case 'fruit-slice':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <defs>
            <linearGradient id="sliceBoard" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill="url(#sliceBoard)" />
          <line x1="0" y1="68" x2="320" y2="68" stroke="rgba(146,64,14,0.16)" strokeWidth="2.5" />
          <line x1="0" y1="136" x2="320" y2="136" stroke="rgba(146,64,14,0.16)" strokeWidth="2.5" />
          {/* Juice splats */}
          <circle cx="116" cy="88" r="24" fill="rgba(251,146,60,0.28)" />
          <circle cx="212" cy="110" r="28" fill="rgba(251,113,133,0.28)" />
          {/* Glowing Blade Trail */}
          <path d="M36 156 Q152 94 286 44" stroke="#38BDF8" strokeWidth="14" strokeLinecap="round" fill="none" opacity="0.55" />
          <path d="M36 156 Q152 94 286 44" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" fill="none" />
          {/* Orange Halves */}
          <path d="M84 82 A24 24 0 0 1 130 62 Z" fill="#FB923C" stroke="#2B1E1A" strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M98 110 A24 24 0 0 0 144 90 Z" fill="#FDBA74" stroke="#2B1E1A" strokeWidth="3.2" strokeLinejoin="round" />
          {/* Watermelon Halves */}
          <path d="M180 96 A30 30 0 0 1 234 74 Z" fill="#22C55E" stroke="#2B1E1A" strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M196 130 A30 30 0 0 0 250 108 Z" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3.2" strokeLinejoin="round" />
          {/* Starfruit Accent */}
          <polygon points="262,130 267,140 278,142 270,150 272,161 262,155 252,161 254,150 246,142 257,140" fill="#FACC15" stroke="#2B1E1A" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );

    case 'merge-critters':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#FFEDD5" />
          <rect x="64" y="24" width="192" height="152" rx="18" fill="#D97706" stroke="#2B1E1A" strokeWidth="3.5" />
          {/* Chick tile */}
          <rect x="78" y="38" width="76" height="58" rx="10" fill="#FEF9C3" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="116" cy="64" r="15" fill="#FDE047" stroke="#2B1E1A" strokeWidth="2.8" />
          <circle cx="111" cy="62" r="2.2" fill="#2B1E1A" />
          <circle cx="121" cy="62" r="2.2" fill="#2B1E1A" />
          <polygon points="113,67 119,67 116,72" fill="#F97316" />
          {/* Bunny tile */}
          <rect x="166" y="38" width="76" height="58" rx="10" fill="#FFE4E6" stroke="#2B1E1A" strokeWidth="3" />
          <ellipse cx="198" cy="53" rx="4" ry="9" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="2.4" />
          <ellipse cx="210" cy="53" rx="4" ry="9" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="2.4" />
          <circle cx="204" cy="69" r="13" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="2.8" />
          <circle cx="199" cy="68" r="2.2" fill="#2B1E1A" />
          <circle cx="209" cy="68" r="2.2" fill="#2B1E1A" />
          {/* Fox tile */}
          <rect x="78" y="106" width="76" height="58" rx="10" fill="#FDBA74" stroke="#2B1E1A" strokeWidth="3" />
          <polygon points="101,132 104,117 113,126" fill="#FB923C" stroke="#2B1E1A" strokeWidth="2.4" />
          <polygon points="131,132 128,117 119,126" fill="#FB923C" stroke="#2B1E1A" strokeWidth="2.4" />
          <circle cx="116" cy="136" r="14" fill="#FB923C" stroke="#2B1E1A" strokeWidth="2.8" />
          <circle cx="111" cy="134" r="2.2" fill="#2B1E1A" />
          <circle cx="121" cy="134" r="2.2" fill="#2B1E1A" />
          {/* Crowned Sleepy Bear tile */}
          <rect x="166" y="106" width="76" height="58" rx="10" fill="#FDE047" stroke="#2B1E1A" strokeWidth="3" />
          <polygon points="195,123 199,115 204,120 209,115 213,123" fill="#FACC15" stroke="#2B1E1A" strokeWidth="2.2" />
          <circle cx="204" cy="137" r="15" fill="#F59E0B" stroke="#2B1E1A" strokeWidth="2.8" />
          <path d="M196 135 Q199 138 202 135" fill="none" stroke="#2B1E1A" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M206 135 Q209 138 212 135" fill="none" stroke="#2B1E1A" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'memory-zoo':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#CCFBF1" />
          {/* Left Matched Card - Chick */}
          <rect x="44" y="42" width="68" height="92" rx="14" fill="#FEF9C3" stroke="#2B1E1A" strokeWidth="3.5" />
          <circle cx="78" cy="82" r="18" fill="#FDE047" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="72" cy="80" r="2.6" fill="#2B1E1A" />
          <circle cx="84" cy="80" r="2.6" fill="#2B1E1A" />
          <polygon points="75,86 81,86 78,91" fill="#F97316" />
          {/* Middle Face-Down Teal Card */}
          <rect x="126" y="34" width="68" height="92" rx="14" fill="#14B8A6" stroke="#2B1E1A" strokeWidth="3.5" />
          <rect x="135" y="43" width="50" height="74" rx="9" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="5 4" opacity="0.7" />
          <circle cx="160" cy="82" r="9" fill="#FFFFFF" opacity="0.85" />
          <circle cx="151" cy="70" r="4" fill="#FFFFFF" opacity="0.85" />
          <circle cx="160" cy="66" r="4" fill="#FFFFFF" opacity="0.85" />
          <circle cx="169" cy="70" r="4" fill="#FFFFFF" opacity="0.85" />
          {/* Right Matched Card - Chick */}
          <rect x="208" y="42" width="68" height="92" rx="14" fill="#FEF9C3" stroke="#2B1E1A" strokeWidth="3.5" />
          <circle cx="242" cy="82" r="18" fill="#FDE047" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="236" cy="80" r="2.6" fill="#2B1E1A" />
          <circle cx="248" cy="80" r="2.6" fill="#2B1E1A" />
          <polygon points="239,86 245,86 242,91" fill="#F97316" />
          {/* Sparkle Pair Glow */}
          <circle cx="160" cy="156" r="10" fill="#10B981" stroke="#2B1E1A" strokeWidth="2.8" />
          <path d="M155 156 L159 160 L166 152" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'block-stack':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#EDE9FE" />
          {/* Dark Well Board */}
          <rect x="92" y="16" width="136" height="172" rx="12" fill="#1E1B4B" stroke="#2B1E1A" strokeWidth="3.5" />
          {/* Ghost Piece */}
          <rect x="134" y="108" width="24" height="24" rx="4" fill="none" stroke="#DDD6FE" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="158" y="108" width="24" height="24" rx="4" fill="none" stroke="#DDD6FE" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="158" y="84" width="24" height="24" rx="4" fill="none" stroke="#DDD6FE" strokeWidth="2" strokeDasharray="4 3" />
          {/* Falling T-Piece */}
          <g stroke="#2B1E1A" strokeWidth="2.5">
            <rect x="134" y="40" width="24" height="24" rx="5" fill="#A78BFA" />
            <rect x="158" y="40" width="24" height="24" rx="5" fill="#A78BFA" />
            <rect x="182" y="40" width="24" height="24" rx="5" fill="#A78BFA" />
            <rect x="158" y="64" width="24" height="24" rx="5" fill="#A78BFA" />
            {/* Stacked Bottom Blocks */}
            <rect x="102" y="154" width="24" height="24" rx="5" fill="#FACC15" />
            <rect x="126" y="154" width="24" height="24" rx="5" fill="#FACC15" />
            <rect x="150" y="154" width="24" height="24" rx="5" fill="#38BDF8" />
            <rect x="174" y="154" width="24" height="24" rx="5" fill="#4ADE80" />
            <rect x="198" y="154" width="24" height="24" rx="5" fill="#FB7185" />
            <rect x="102" y="130" width="24" height="24" rx="5" fill="#FB923C" />
            <rect x="198" y="130" width="24" height="24" rx="5" fill="#60A5FA" />
          </g>
          {/* Next Preview Mini Card */}
          <rect x="242" y="24" width="54" height="62" rx="10" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="3" />
          <rect x="255" y="44" width="14" height="14" rx="3" fill="#38BDF8" stroke="#2B1E1A" strokeWidth="2" />
          <rect x="269" y="44" width="14" height="14" rx="3" fill="#38BDF8" stroke="#2B1E1A" strokeWidth="2" />
          <rect x="255" y="58" width="14" height="14" rx="3" fill="#FACC15" stroke="#2B1E1A" strokeWidth="2" />
        </svg>
      );

    case 'jelly-match':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#FFE4E6" />
          {/* Board tray */}
          <rect x="44" y="18" width="232" height="164" rx="18" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="3.5" />
          {/* Row 1 */}
          <rect x="64" y="34" width="52" height="52" rx="14" fill="#38BDF8" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="84" cy="58" r="2.6" fill="#2B1E1A" />
          <circle cx="96" cy="58" r="2.6" fill="#2B1E1A" />
          <path d="M85 65 Q90 70 95 65" fill="none" stroke="#2B1E1A" strokeWidth="2.4" strokeLinecap="round" />

          {/* Rainbow Star Center */}
          <circle cx="160" cy="60" r="26" fill="#FACC15" stroke="#2B1E1A" strokeWidth="3" />
          <polygon points="160,41 165,53 178,54 168,63 171,76 160,69 149,76 152,63 142,54 155,53" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="2.4" strokeLinejoin="round" />

          <rect x="204" y="34" width="52" height="52" rx="14" fill="#34D399" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="224" cy="58" r="2.6" fill="#2B1E1A" />
          <circle cx="236" cy="58" r="2.6" fill="#2B1E1A" />
          <path d="M225 65 Q230 70 235 65" fill="none" stroke="#2B1E1A" strokeWidth="2.4" strokeLinecap="round" />

          {/* Row 2: Berry Match-3 with Striped Center */}
          <rect x="64" y="106" width="52" height="52" rx="15" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="84" cy="130" r="2.6" fill="#2B1E1A" />
          <circle cx="96" cy="130" r="2.6" fill="#2B1E1A" />
          <path d="M85 137 Q90 142 95 137" fill="none" stroke="#2B1E1A" strokeWidth="2.4" strokeLinecap="round" />

          <rect x="134" y="106" width="52" height="52" rx="15" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3" />
          <rect x="136" y="116" width="48" height="5" fill="#FFFFFF" opacity="0.65" />
          <rect x="136" y="128" width="48" height="5" fill="#FFFFFF" opacity="0.65" />
          <rect x="136" y="140" width="48" height="5" fill="#FFFFFF" opacity="0.65" />
          <rect x="134" y="106" width="52" height="52" rx="15" fill="none" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="154" cy="130" r="2.6" fill="#2B1E1A" />
          <circle cx="166" cy="130" r="2.6" fill="#2B1E1A" />

          <rect x="204" y="106" width="52" height="52" rx="15" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3" />
          <circle cx="224" cy="130" r="2.6" fill="#2B1E1A" />
          <circle cx="236" cy="130" r="2.6" fill="#2B1E1A" />
          <path d="M225 137 Q230 142 235 137" fill="none" stroke="#2B1E1A" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'frog-crossing':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#86EFAC" />
          {/* River lane with log & lily pad */}
          <rect x="0" y="24" width="320" height="48" fill="#38BDF8" stroke="#2B1E1A" strokeWidth="2.5" />
          <rect x="36" y="34" width="112" height="28" rx="12" fill="#B45309" stroke="#2B1E1A" strokeWidth="2.8" />
          <circle cx="222" cy="48" r="18" fill="#4ADE80" stroke="#2B1E1A" strokeWidth="2.8" />
          <circle cx="218" cy="44" r="5" fill="#FB7185" stroke="#2B1E1A" strokeWidth="2" />

          {/* Road lane with toy cars */}
          <rect x="0" y="84" width="320" height="54" fill="#475569" stroke="#2B1E1A" strokeWidth="2.5" />
          <line x1="16" y1="111" x2="54" y2="111" stroke="#FACC15" strokeWidth="4" strokeDasharray="16 14" />
          <line x1="88" y1="111" x2="300" y2="111" stroke="#FACC15" strokeWidth="4" strokeDasharray="16 14" />
          <rect x="46" y="94" width="66" height="32" rx="10" fill="#FB7185" stroke="#2B1E1A" strokeWidth="3" />
          <rect x="60" y="99" width="36" height="22" rx="5" fill="#E0F2FE" stroke="#2B1E1A" strokeWidth="2" />
          <rect x="208" y="94" width="76" height="32" rx="10" fill="#FACC15" stroke="#2B1E1A" strokeWidth="3" />
          <rect x="222" y="99" width="44" height="22" rx="5" fill="#E0F2FE" stroke="#2B1E1A" strokeWidth="2" />

          {/* Sprout the Frog waiting to hop! */}
          <circle cx="160" cy="166" r="20" fill="#84CC16" stroke="#2B1E1A" strokeWidth="3.2" />
          <circle cx="151" cy="149" r="7" fill="#84CC16" stroke="#2B1E1A" strokeWidth="2.8" />
          <circle cx="169" cy="149" r="7" fill="#84CC16" stroke="#2B1E1A" strokeWidth="2.8" />
          <circle cx="151" cy="149" r="2.5" fill="#2B1E1A" />
          <circle cx="169" cy="149" r="2.5" fill="#2B1E1A" />
          <path d="M152 169 Q160 175 168 169" fill="none" stroke="#2B1E1A" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'star-defender':
      return (
        <svg viewBox="0 0 320 200" className="w-full h-full" role="img" aria-label={`${title} artwork`}>
          <rect width="320" height="200" fill="#1E293B" />
          {/* Stars */}
          <circle cx="38" cy="30" r="2" fill="#FFFFFF" opacity="0.7" />
          <circle cx="282" cy="40" r="2.5" fill="#FACC15" opacity="0.8" />
          <circle cx="62" cy="148" r="2" fill="#FFFFFF" opacity="0.6" />
          <circle cx="270" cy="138" r="2" fill="#FFFFFF" opacity="0.7" />

          {/* Space Jellies */}
          <circle cx="82" cy="60" r="18" fill="#FB7185" stroke="#FFFFFF" strokeWidth="2.8" />
          <circle cx="76" cy="58" r="2.5" fill="#1E293B" />
          <circle cx="88" cy="58" r="2.5" fill="#1E293B" />

          {/* Crowned Boss Jelly */}
          <polygon points="146,28 152,16 160,24 168,16 174,28" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="160" cy="48" r="23" fill="#A855F7" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="152" cy="46" r="3" fill="#FFFFFF" />
          <circle cx="168" cy="46" r="3" fill="#FFFFFF" />
          <path d="M153 55 Q160 61 167 55" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />

          <circle cx="238" cy="60" r="18" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2.8" />
          <circle cx="232" cy="58" r="2.5" fill="#1E293B" />
          <circle cx="244" cy="58" r="2.5" fill="#1E293B" />

          {/* Laser Star-Beams */}
          <rect x="156" y="88" width="8" height="22" rx="4" fill="#FACC15" stroke="#FFFFFF" strokeWidth="1.5" />

          {/* Starfighter */}
          <polygon points="160,124 194,166 174,172 146,172 126,166" fill="#2563EB" stroke="#FFFFFF" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="160" cy="150" rx="14" ry="18" fill="#FFFDF7" stroke="#2B1E1A" strokeWidth="2.5" />
          <circle cx="160" cy="148" r="9" fill="#BAE6FD" stroke="#2B1E1A" strokeWidth="2" />
        </svg>
      );
  }
};
