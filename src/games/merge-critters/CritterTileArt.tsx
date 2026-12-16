import React from 'react';

const INK = '#2B1E1A';

export const CritterTileArt: React.FC<{ tier: number; className?: string }> = ({
  tier,
  className = 'w-12 h-12',
}) => {
  switch (tier) {
    case 1: // Chick
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M29 10 Q32 3 36 9 Q39 5 40 12" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="32" cy="34" r="20" fill="#FDE047" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="31" r="3.2" fill={INK} />
          <circle cx="40" cy="31" r="3.2" fill={INK} />
          <ellipse cx="19" cy="37" rx="3.8" ry="2.2" fill="#FDA4AF" />
          <ellipse cx="45" cy="37" rx="3.8" ry="2.2" fill="#FDA4AF" />
          <polygon points="27,36 37,36 32,43" fill="#F97316" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 2: // Duckling
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="14" cy="38" rx="7" ry="11" transform="rotate(-18 14 38)" fill="#FACC15" stroke={INK} strokeWidth="3" />
          <ellipse cx="50" cy="38" rx="7" ry="11" transform="rotate(18 50 38)" fill="#FACC15" stroke={INK} strokeWidth="3" />
          <circle cx="32" cy="33" r="20" fill="#FDE047" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="29" r="3.2" fill={INK} />
          <circle cx="40" cy="29" r="3.2" fill={INK} />
          <ellipse cx="32" cy="39" rx="10" ry="5.5" fill="#FB923C" stroke={INK} strokeWidth="2.6" />
        </svg>
      );
    case 3: // Hamster
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="16" cy="18" r="7" fill="#FDBA74" stroke={INK} strokeWidth="3" />
          <circle cx="48" cy="18" r="7" fill="#FDBA74" stroke={INK} strokeWidth="3" />
          <ellipse cx="32" cy="35" rx="22" ry="19" fill="#FED7AA" stroke={INK} strokeWidth="3.2" />
          <ellipse cx="32" cy="42" rx="13" ry="10" fill="#FFF7ED" />
          <circle cx="24" cy="31" r="3.2" fill={INK} />
          <circle cx="40" cy="31" r="3.2" fill={INK} />
          <circle cx="17" cy="39" r="4.5" fill="#FB7185" opacity="0.6" />
          <circle cx="47" cy="39" r="4.5" fill="#FB7185" opacity="0.6" />
          <polygon points="29,37 35,37 32,41" fill="#F43F5E" />
        </svg>
      );
    case 4: // Bunny
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="22" cy="16" rx="5.5" ry="13" transform="rotate(-8 22 16)" fill="#FFFDF7" stroke={INK} strokeWidth="3" />
          <ellipse cx="42" cy="16" rx="5.5" ry="13" transform="rotate(8 42 16)" fill="#FFFDF7" stroke={INK} strokeWidth="3" />
          <ellipse cx="22" cy="16" rx="2.5" ry="8" transform="rotate(-8 22 16)" fill="#FDA4AF" />
          <ellipse cx="42" cy="16" rx="2.5" ry="8" transform="rotate(8 42 16)" fill="#FDA4AF" />
          <ellipse cx="32" cy="38" rx="20" ry="17" fill="#FFFDF7" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="35" r="3.2" fill={INK} />
          <circle cx="40" cy="35" r="3.2" fill={INK} />
          <ellipse cx="18" cy="41" rx="3.8" ry="2.2" fill="#FDA4AF" />
          <ellipse cx="46" cy="41" rx="3.8" ry="2.2" fill="#FDA4AF" />
          <polygon points="29,40 35,40 32,44" fill="#FB7185" />
        </svg>
      );
    case 5: // Kitten
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon points="14,28 16,10 28,20" fill="#FDA4AF" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <polygon points="50,28 48,10 36,20" fill="#FDA4AF" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="32" cy="36" r="19" fill="#FFE4E6" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="34" r="3.2" fill={INK} />
          <circle cx="40" cy="34" r="3.2" fill={INK} />
          <polygon points="29,39 35,39 32,43" fill="#F43F5E" />
          <path d="M10 37 L18 38 M10 42 L18 41 M54 37 L46 38 M54 42 L46 41" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 6: // Puppy
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="13" cy="33" rx="6.5" ry="13" transform="rotate(14 13 33)" fill="#B45309" stroke={INK} strokeWidth="3" />
          <ellipse cx="51" cy="33" rx="6.5" ry="13" transform="rotate(-14 51 33)" fill="#B45309" stroke={INK} strokeWidth="3" />
          <circle cx="32" cy="34" r="19" fill="#FDE68A" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="31" r="6" fill="#D97706" opacity="0.55" />
          <circle cx="24" cy="31" r="3.2" fill={INK} />
          <circle cx="40" cy="31" r="3.2" fill={INK} />
          <ellipse cx="32" cy="38" rx="4.5" ry="3.2" fill={INK} />
          <path d="M29 44 Q32 48 35 44" fill="#FB7185" stroke={INK} strokeWidth="2.2" />
        </svg>
      );
    case 7: // Fox
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon points="13,26 14,9 28,19" fill="#FB923C" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <polygon points="51,26 50,9 36,19" fill="#FB923C" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="32" cy="35" rx="20" ry="18" fill="#FB923C" stroke={INK} strokeWidth="3.2" />
          <path d="M14 38 Q32 32 50 38 Q44 52 32 52 Q20 52 14 38 Z" fill="#FFF7ED" />
          <circle cx="24" cy="31" r="3.2" fill={INK} />
          <circle cx="40" cy="31" r="3.2" fill={INK} />
          <circle cx="32" cy="40" r="3.8" fill={INK} />
        </svg>
      );
    case 8: // Owl
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon points="15,20 13,10 24,16" fill="#8B5CF6" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
          <polygon points="49,20 51,10 40,16" fill="#8B5CF6" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
          <circle cx="32" cy="35" r="20" fill="#A78BFA" stroke={INK} strokeWidth="3.2" />
          <circle cx="23" cy="32" r="7.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
          <circle cx="41" cy="32" r="7.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
          <circle cx="24" cy="32" r="3.5" fill={INK} />
          <circle cx="40" cy="32" r="3.5" fill={INK} />
          <polygon points="28,37 36,37 32,44" fill="#F59E0B" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case 9: // Penguin
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="34" r="20" fill="#38BDF8" stroke={INK} strokeWidth="3.2" />
          <ellipse cx="32" cy="39" rx="14" ry="13" fill="#FFFFFF" />
          <circle cx="24" cy="30" r="3.2" fill={INK} />
          <circle cx="40" cy="30" r="3.2" fill={INK} />
          <polygon points="27,35 37,35 32,42" fill="#F97316" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
      );
    case 10: // Panda
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="16" cy="17" r="7.5" fill="#334155" stroke={INK} strokeWidth="3" />
          <circle cx="48" cy="17" r="7.5" fill="#334155" stroke={INK} strokeWidth="3" />
          <circle cx="32" cy="35" r="20" fill="#FFFFFF" stroke={INK} strokeWidth="3.2" />
          <ellipse cx="23" cy="32" rx="6" ry="7" transform="rotate(-14 23 32)" fill="#334155" />
          <ellipse cx="41" cy="32" rx="6" ry="7" transform="rotate(14 41 32)" fill="#334155" />
          <circle cx="23" cy="31" r="2.5" fill="#FFFFFF" />
          <circle cx="41" cy="31" r="2.5" fill="#FFFFFF" />
          <ellipse cx="32" cy="40" rx="4" ry="2.8" fill={INK} />
        </svg>
      );
    case 11: // Sleepy Bear (Crown!)
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="16" cy="20" r="7" fill="#D97706" stroke={INK} strokeWidth="3" />
          <circle cx="48" cy="20" r="7" fill="#D97706" stroke={INK} strokeWidth="3" />
          <polygon points="22,16 26,6 32,12 38,6 42,16" fill="#FACC15" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx="32" cy="37" r="19" fill="#F59E0B" stroke={INK} strokeWidth="3.2" />
          <ellipse cx="32" cy="43" rx="9" ry="7" fill="#FEF3C7" />
          <path d="M20 33 Q24 36 28 33" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M36 33 Q40 36 44 33" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="32" cy="41" rx="3.8" ry="2.6" fill={INK} />
        </svg>
      );
    default: // Cosmic Dino (4096+)
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon points="21,15 26,4 32,11 38,4 43,15" fill="#FDE047" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx="32" cy="36" r="20" fill="#4ADE80" stroke={INK} strokeWidth="3.2" />
          <circle cx="24" cy="32" r="4.5" fill="#FFFFFF" />
          <circle cx="25" cy="32" r="2.6" fill={INK} />
          <circle cx="40" cy="32" r="4.5" fill="#FFFFFF" />
          <circle cx="41" cy="32" r="2.6" fill={INK} />
          <ellipse cx="18" cy="39" rx="3.8" ry="2.2" fill="#FCA5A5" />
          <ellipse cx="46" cy="39" rx="3.8" ry="2.2" fill="#FCA5A5" />
          <path d="M26 43 Q32 48 38 43" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
  }
};
