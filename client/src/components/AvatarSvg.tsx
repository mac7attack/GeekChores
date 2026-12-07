import { useId } from 'react';
import { BLADE_COLORS, DEFAULT_AVATAR_CONFIG, type AvatarConfig } from '../../../shared/types';

interface AvatarSvgProps {
  avatar?: Partial<AvatarConfig> | null;
  size?: number;
  className?: string;
}

const BG_GRADIENTS: Record<AvatarConfig['bgStyle'], [string, string, string]> = {
  nebula: ['#0f172a', '#1e1b4b', '#0c4a6e'],
  starfield: ['#020617', '#0f172a', '#1e293b'],
  sunset: ['#1c1917', '#7c2d12', '#c2410c'],
  emerald: ['#052e16', '#064e3b', '#0f766e'],
  crimson: ['#1f0a17', '#4c0519', '#881337'],
};

export function AvatarSvg({ avatar, size = 140, className = '' }: AvatarSvgProps) {
  const uid = useId().replace(/:/g, '');
  const cfg: AvatarConfig = { ...DEFAULT_AVATAR_CONFIG, ...(avatar || {}) };
  const [bg1, bg2, bg3] = BG_GRADIENTS[cfg.bgStyle] || BG_GRADIENTS.nebula;
  const blade = BLADE_COLORS[cfg.laserSwordColor] || BLADE_COLORS.cobalt;

  const skin = cfg.skinColor || '#f2c29b';
  const hair = cfg.hairColor || '#3b2820';
  const eyes = cfg.eyeColor || '#38bdf8';

  const shirt = cfg.equippedShirt || 'shirt_cadet_tunic';
  const pants = cfg.equippedPants || 'pants_explorer_trousers';
  const hat = cfg.equippedHat;
  const ship = cfg.equippedShip;
  const showSword = cfg.laserSwordForged && cfg.equippedLaserSword;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className={`select-none rounded-2xl ${className}`}
      role="img"
      aria-label="Starfarer Avatar"
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={bg1} />
          <stop offset="55%" stopColor={bg2} />
          <stop offset="100%" stopColor={bg3} />
        </linearGradient>
        <filter id={`glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <clipPath id={`frame-${uid}`}>
          <rect x="0" y="0" width="200" height="200" rx="22" />
        </clipPath>
      </defs>

      <g clipPath={`url(#frame-${uid})`}>
        {/* Cosmic Backdrop */}
        <rect x="0" y="0" width="200" height="200" fill={`url(#bg-${uid})`} />
        <circle cx="28" cy="30" r="1.4" fill="#fff" opacity="0.85" />
        <circle cx="172" cy="26" r="1.8" fill="#bae6fd" opacity="0.9" />
        <circle cx="48" cy="64" r="1.1" fill="#e9d5ff" opacity="0.7" />
        <circle cx="155" cy="70" r="1.3" fill="#fff" opacity="0.75" />
        <circle cx="22" cy="112" r="1.2" fill="#fde68a" opacity="0.65" />
        <circle cx="182" cy="118" r="1.5" fill="#fff" opacity="0.7" />
        <circle cx="164" cy="44" r="22" fill="#38bdf8" opacity="0.09" />
        {/* Deck Floor */}
        <ellipse cx="100" cy="186" rx="74" ry="16" fill="#020617" opacity="0.55" />

        {/* === STARSHIP LAYER (Background Hangar) === */}
        {ship === 'ship_dart_interceptor' && (
          <g transform="translate(126, 20) rotate(-14)">
            <polygon points="28,0 44,24 28,20 12,24" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.5" />
            <polygon points="28,4 34,17 22,17" fill="#38bdf8" />
            <circle cx="20" cy="24" r="3" fill="#f97316" filter={`url(#glow-${uid})`} />
            <circle cx="36" cy="24" r="3" fill="#f97316" filter={`url(#glow-${uid})`} />
          </g>
        )}
        {ship === 'ship_quad_wing' && (
          <g transform="translate(116, 16) rotate(-10)">
            <line x1="6" y1="8" x2="54" y2="28" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
            <line x1="6" y1="28" x2="54" y2="8" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
            <polygon points="30,2 37,32 23,32" fill="#f8fafc" stroke="#ef4444" strokeWidth="1.5" />
            <rect x="27" y="13" width="6" height="8" rx="2" fill="#38bdf8" />
            <circle cx="10" cy="10" r="2.2" fill="#ef4444" />
            <circle cx="50" cy="10" r="2.2" fill="#ef4444" />
          </g>
        )}
        {ship === 'ship_cargo_saucer' && (
          <g transform="translate(112, 18) rotate(-8)">
            <ellipse cx="32" cy="20" rx="26" ry="15" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="1.5" />
            <polygon points="52,13 64,16 64,24 52,27" fill="#cbd5e1" />
            <rect x="46" y="18" width="16" height="4" fill="#0f172a" />
            <circle cx="30" cy="20" r="6" fill="#475569" stroke="#38bdf8" strokeWidth="1.2" />
            <path d="M8,16 Q4,20 8,24" stroke="#38bdf8" strokeWidth="3.5" fill="none" filter={`url(#glow-${uid})`} />
          </g>
        )}
        {ship === 'ship_solar_cruiser' && (
          <g transform="translate(106, 14) rotate(-8)">
            <ellipse cx="38" cy="20" rx="30" ry="9" fill="#facc15" opacity="0.22" />
            <polygon points="66,18 22,6 10,18 22,30" fill="#e2e8f0" stroke="#facc15" strokeWidth="1.6" />
            <rect x="24" y="15" width="22" height="6" rx="3" fill="#38bdf8" />
            <circle cx="12" cy="18" r="4" fill="#38bdf8" filter={`url(#glow-${uid})`} />
          </g>
        )}

        {/* Royal Cape behind torso */}
        {shirt === 'shirt_royal_cape' && (
          <path d="M62,108 L44,178 L156,178 L138,108 Z" fill="#581c87" stroke="#facc15" strokeWidth="2" />
        )}

        {/* === PANTS & BOOTS LAYER === */}
        {pants === 'pants_explorer_trousers' && (
          <g>
            <rect x="76" y="146" width="20" height="30" rx="6" fill="#334155" />
            <rect x="104" y="146" width="20" height="30" rx="6" fill="#334155" />
            <rect x="74" y="170" width="24" height="14" rx="5" fill="#1e293b" />
            <rect x="102" y="170" width="24" height="14" rx="5" fill="#1e293b" />
          </g>
        )}
        {pants === 'pants_flight_boots' && (
          <g>
            <rect x="76" y="146" width="20" height="30" rx="6" fill="#ea580c" />
            <rect x="104" y="146" width="20" height="30" rx="6" fill="#ea580c" />
            <rect x="74" y="168" width="24" height="16" rx="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="102" y="168" width="24" height="16" rx="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
          </g>
        )}
        {pants === 'pants_stealth_greaves' && (
          <g>
            <rect x="76" y="146" width="20" height="30" rx="6" fill="#0f172a" stroke="#6366f1" strokeWidth="1.2" />
            <rect x="104" y="146" width="20" height="30" rx="6" fill="#0f172a" stroke="#6366f1" strokeWidth="1.2" />
            <rect x="80" y="156" width="12" height="5" rx="2" fill="#38bdf8" />
            <rect x="108" y="156" width="12" height="5" rx="2" fill="#38bdf8" />
            <rect x="74" y="170" width="24" height="14" rx="5" fill="#1e1b4b" />
            <rect x="102" y="170" width="24" height="14" rx="5" fill="#1e1b4b" />
          </g>
        )}
        {pants === 'pants_hover_boots' && (
          <g>
            <rect x="76" y="146" width="20" height="28" rx="6" fill="#1e3a8a" />
            <rect x="104" y="146" width="20" height="28" rx="6" fill="#1e3a8a" />
            <rect x="73" y="166" width="25" height="15" rx="5" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.5" />
            <rect x="102" y="166" width="25" height="15" rx="5" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.5" />
            <ellipse cx="85" cy="184" rx="9" ry="3.5" fill="#38bdf8" filter={`url(#glow-${uid})`} />
            <ellipse cx="115" cy="184" rx="9" ry="3.5" fill="#38bdf8" filter={`url(#glow-${uid})`} />
          </g>
        )}

        {/* === SHIRT / TUNIC LAYER === */}
        {/* Left & Right Arms */}
        <rect x="52" y="106" width="18" height="38" rx="9" fill={
          shirt === 'shirt_flight_suit' ? '#f97316' :
          shirt === 'shirt_guardian_robe' ? '#e7e5e4' :
          shirt === 'shirt_cyber_jacket' ? '#1e293b' :
          shirt === 'shirt_alloy_armor' ? '#94a3b8' :
          shirt === 'shirt_royal_cape' ? '#7e22ce' : '#3b82f6'
        } />
        <rect x="130" y="106" width="18" height="38" rx="9" fill={
          shirt === 'shirt_flight_suit' ? '#f97316' :
          shirt === 'shirt_guardian_robe' ? '#e7e5e4' :
          shirt === 'shirt_cyber_jacket' ? '#1e293b' :
          shirt === 'shirt_alloy_armor' ? '#94a3b8' :
          shirt === 'shirt_royal_cape' ? '#7e22ce' : '#3b82f6'
        } />
        {/* Hands */}
        <circle cx="61" cy="144" r="8" fill={skin} />
        <circle cx="139" cy="144" r="8" fill={skin} />

        {/* Torso */}
        {shirt === 'shirt_cadet_tunic' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill="#2563eb" />
            <path d="M84,102 L100,122 L116,102" fill="none" stroke="#93c5fd" strokeWidth="3" />
            <rect x="68" y="138" width="64" height="9" fill="#1e293b" />
            <rect x="94" y="137" width="12" height="11" rx="2" fill="#facc15" />
          </g>
        )}
        {shirt === 'shirt_flight_suit' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill="#ea580c" />
            <rect x="86" y="112" width="28" height="20" rx="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
            <rect x="91" y="117" width="8" height="4" fill="#ef4444" />
            <rect x="102" y="117" width="7" height="4" fill="#38bdf8" />
            <rect x="68" y="138" width="64" height="8" fill="#e2e8f0" />
          </g>
        )}
        {shirt === 'shirt_guardian_robe' && (
          <g>
            <rect x="68" y="102" width="64" height="52" rx="14" fill="#e7e5e4" />
            <path d="M74,102 L106,144 L126,102" fill="none" stroke="#a8a29e" strokeWidth="6" />
            <rect x="68" y="136" width="64" height="9" fill="#78350f" />
            <rect x="95" y="135" width="10" height="11" rx="2" fill="#d97706" />
          </g>
        )}
        {shirt === 'shirt_cyber_jacket' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.6" />
            <rect x="88" y="104" width="24" height="46" fill="#f8fafc" />
            <line x1="88" y1="104" x2="88" y2="150" stroke="#38bdf8" strokeWidth="2.5" />
            <line x1="112" y1="104" x2="112" y2="150" stroke="#38bdf8" strokeWidth="2.5" />
          </g>
        )}
        {shirt === 'shirt_alloy_armor' && (
          <g>
            <rect x="66" y="102" width="68" height="50" rx="14" fill="#64748b" stroke="#e2e8f0" strokeWidth="2" />
            <polygon points="74,108 126,108 118,134 82,134" fill="#cbd5e1" />
            <circle cx="100" cy="121" r="6" fill="#38bdf8" filter={`url(#glow-${uid})`} />
            <rect x="68" y="139" width="64" height="8" fill="#1e293b" />
          </g>
        )}
        {shirt === 'shirt_royal_cape' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill="#6b21a8" />
            <path d="M76,106 Q100,122 124,106" fill="none" stroke="#facc15" strokeWidth="3.5" />
            <circle cx="100" cy="116" r="5" fill="#facc15" />
            <rect x="68" y="138" width="64" height="8" fill="#facc15" />
          </g>
        )}

        {/* Neck */}
        <rect x="91" y="88" width="18" height="16" rx="6" fill={skin} />

        {/* === HEAD & FACE === */}
        {/* Long hair back layer */}
        {cfg.hairStyle === 'long' && (
          <rect x="62" y="42" width="76" height="68" rx="26" fill={hair} />
        )}

        {/* Ears */}
        <circle cx="64" cy="68" r="7" fill={skin} />
        <circle cx="136" cy="68" r="7" fill={skin} />
        {/* Head */}
        <rect x="68" y="34" width="64" height="62" rx="28" fill={skin} />

        {/* Eyes & Smile (hidden if full Titanium T-Visor Helm is worn) */}
        {hat !== 'hat_bounty_helm' && (
          <g>
            <circle cx="87" cy="66" r="5.5" fill="#fff" />
            <circle cx="113" cy="66" r="5.5" fill="#fff" />
            <circle cx="88" cy="66" r="3.3" fill={eyes} />
            <circle cx="114" cy="66" r="3.3" fill={eyes} />
            <circle cx="89" cy="64.5" r="1.2" fill="#fff" />
            <circle cx="115" cy="64.5" r="1.2" fill="#fff" />
            {/* Smile */}
            <path
              d="M90,79 Q100,87 110,79"
              fill="none"
              stroke="#7c2d12"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* === HAIR LAYER === */}
        {hat !== 'hat_bounty_helm' && hat !== 'hat_pilot_helmet' && (
          <g>
            {cfg.hairStyle === 'short' && (
              <path d="M67,56 C67,30 133,30 133,56 C122,46 78,46 67,56 Z" fill={hair} />
            )}
            {cfg.hairStyle === 'spiky' && (
              <path
                d="M66,56 L72,30 L85,40 L97,22 L108,38 L122,26 L134,56 C120,45 80,45 66,56 Z"
                fill={hair}
              />
            )}
            {cfg.hairStyle === 'long' && (
              <path d="M66,58 C66,28 134,28 134,58 C122,44 78,44 66,58 Z" fill={hair} />
            )}
            {cfg.hairStyle === 'bun' && (
              <g>
                <circle cx="100" cy="24" r="13" fill={hair} />
                <path d="M67,56 C67,30 133,30 133,56 C122,45 78,45 67,56 Z" fill={hair} />
              </g>
            )}
            {cfg.hairStyle === 'curly' && (
              <g fill={hair}>
                <circle cx="76" cy="40" r="11" />
                <circle cx="91" cy="34" r="12" />
                <circle cx="109" cy="34" r="12" />
                <circle cx="124" cy="40" r="11" />
                <circle cx="69" cy="52" r="9" />
                <circle cx="131" cy="52" r="9" />
              </g>
            )}
          </g>
        )}

        {/* === HAT / HELMET LAYER === */}
        {hat === 'hat_pilot_helmet' && (
          <g>
            <path d="M62,64 C62,24 138,24 138,64 L134,82 L124,78 L124,56 C112,48 88,48 76,56 L76,78 L66,82 Z" fill="#f8fafc" stroke="#f97316" strokeWidth="2.5" />
            <path d="M74,56 Q100,48 126,56 L124,69 Q100,64 76,69 Z" fill="#f59e0b" opacity="0.72" />
            <rect x="94" y="29" width="12" height="16" rx="3" fill="#ef4444" />
          </g>
        )}
        {hat === 'hat_scout_hood' && (
          <g>
            <path d="M58,86 C54,28 84,18 100,18 C116,18 146,28 142,86 L132,90 C134,50 120,38 100,38 C80,38 66,50 68,90 Z" fill="#312e81" stroke="#818cf8" strokeWidth="2" />
          </g>
        )}
        {hat === 'hat_astro_visor' && (
          <g>
            <rect x="68" y="57" width="64" height="16" rx="7" fill="#0ea5e9" opacity="0.78" stroke="#e0f2fe" strokeWidth="2" filter={`url(#glow-${uid})`} />
            <line x1="76" y1="65" x2="124" y2="65" stroke="#fff" strokeWidth="1.5" opacity="0.8" />
          </g>
        )}
        {hat === 'hat_bounty_helm' && (
          <g>
            <rect x="64" y="28" width="72" height="68" rx="28" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="2.2" />
            <path d="M72,56 L128,56 L128,66 L106,66 L106,90 L94,90 L94,66 L72,66 Z" fill="#0f172a" />
            <line x1="138" y1="22" x2="138" y2="54" stroke="#cbd5e1" strokeWidth="3" />
            <rect x="132" y="18" width="10" height="6" rx="2" fill="#38bdf8" />
          </g>
        )}
        {hat === 'hat_commander_cap' && (
          <g>
            <path d="M66,46 C72,22 128,22 134,46 Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.8" />
            <rect x="62" y="42" width="76" height="9" rx="4" fill="#0f172a" />
            <polygon points="100,29 103,35 109,35 104,39 106,45 100,41 94,45 96,39 91,35 97,35" fill="#facc15" />
          </g>
        )}
        {hat === 'hat_star_crown' && (
          <g>
            <polygon points="72,44 76,22 90,34 100,16 110,34 124,22 128,44" fill="#facc15" stroke="#fef08a" strokeWidth="1.8" />
            <circle cx="100" cy="34" r="4" fill="#38bdf8" />
          </g>
        )}

        {/* === FORGED LASER SWORD LAYER === */}
        {showSword && (
          <g transform="translate(136, 138) rotate(-28)">
            {/* Outer plasma glow */}
            <line
              x1="0"
              y1="-14"
              x2="0"
              y2="-104"
              stroke={blade.glow}
              strokeWidth="12"
              strokeLinecap="round"
              opacity="0.55"
              filter={`url(#glow-${uid})`}
              className="laser-blade-glow"
            />
            {/* Inner bright core */}
            <line
              x1="0"
              y1="-14"
              x2="0"
              y2="-102"
              stroke={blade.core}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Crossguard for guardian hilt */}
            {cfg.laserSwordHilt === 'guardian' && (
              <rect x="-12" y="-16" width="24" height="5" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
            )}
            {/* Hilt */}
            <rect
              x="-5"
              y="-14"
              width="10"
              height="28"
              rx="3"
              fill={cfg.laserSwordHilt === 'sleek' ? '#cbd5e1' : '#334155'}
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <rect x="-4" y="-6" width="8" height="4" fill="#0f172a" />
            <rect x="-4" y="2" width="8" height="4" fill="#0f172a" />
            <circle cx="0" cy="-9" r="2" fill={blade.glow} />
          </g>
        )}
      </g>
    </svg>
  );
}
