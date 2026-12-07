import { useId } from 'react';
import {
  BLADE_COLORS,
  DEFAULT_AVATAR_CONFIG,
  type AvatarConfig,
  type AvatarThemeStyle,
} from '../../../shared/types';
import { useAuth } from '../context/AuthContext';

interface AvatarSvgProps {
  avatar?: Partial<AvatarConfig> | null;
  size?: number;
  className?: string;
  themeStyle?: AvatarThemeStyle;
}

const BG_GRADIENTS: Record<AvatarConfig['bgStyle'], [string, string, string]> = {
  nebula: ['#0f172a', '#1e1b4b', '#0c4a6e'],
  starfield: ['#020617', '#0f172a', '#1e293b'],
  sunset: ['#1c1917', '#7c2d12', '#c2410c'],
  emerald: ['#052e16', '#064e3b', '#0f766e'],
  crimson: ['#1f0a17', '#4c0519', '#881337'],
};

export function AvatarSvg({
  avatar,
  size = 140,
  className = '',
  themeStyle,
}: AvatarSvgProps) {
  const uid = useId().replace(/:/g, '');
  const { theme } = useAuth();
  const style: AvatarThemeStyle = themeStyle || theme.avatarStyle || 'scifi';

  const cfg: AvatarConfig = { ...DEFAULT_AVATAR_CONFIG, ...(avatar || {}) };
  const [bg1, bg2, bg3] = BG_GRADIENTS[cfg.bgStyle] || BG_GRADIENTS.nebula;
  const blade =
    theme.bladeColors?.[cfg.laserSwordColor] ||
    BLADE_COLORS[cfg.laserSwordColor] ||
    BLADE_COLORS.cobalt;

  const skin = cfg.skinColor || '#f2c29b';
  const hair = cfg.hairColor || '#3b2820';
  const eyes = cfg.eyeColor || '#38bdf8';

  const shirt = cfg.equippedShirt || 'shirt_cadet_tunic';
  const pants = cfg.equippedPants || 'pants_explorer_trousers';
  const hat = cfg.equippedHat;
  const ship = cfg.equippedShip;
  const showWeapon = cfg.laserSwordForged && cfg.equippedLaserSword;

  const isFullHelm =
    hat === 'hat_bounty_helm' || (hat === 'hat_pilot_helmet' && style === 'robot');
  const hideHair =
    hat === 'hat_bounty_helm' ||
    (hat === 'hat_pilot_helmet' && (style === 'scifi' || style === 'robot'));

  const armFill =
    shirt === 'shirt_flight_suit'
      ? style === 'hero' || style === 'fantasy'
        ? '#dc2626'
        : '#f97316'
      : shirt === 'shirt_guardian_robe'
      ? style === 'hero'
        ? '#2563eb'
        : style === 'fantasy'
        ? '#4338ca'
        : '#e7e5e4'
      : shirt === 'shirt_cyber_jacket'
      ? '#1e293b'
      : shirt === 'shirt_alloy_armor'
      ? '#94a3b8'
      : shirt === 'shirt_royal_cape'
      ? style === 'hero'
        ? '#dc2626'
        : style === 'robot'
        ? '#0f766e'
        : '#7e22ce'
      : style === 'hero'
      ? '#e11d48'
      : style === 'fantasy'
      ? '#059669'
      : style === 'robot'
      ? '#0d9488'
      : '#3b82f6';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className={`select-none rounded-2xl ${className}`}
      role="img"
      aria-label="Character Avatar"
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
        {/* Backdrop */}
        <rect x="0" y="0" width="200" height="200" fill={`url(#bg-${uid})`} />

        {/* Subtle theme backdrop accents */}
        {style === 'robot' && (
          <g stroke="#2dd4bf" strokeOpacity="0.14" strokeWidth="1.2" fill="none">
            <path d="M12,35 H42 L54,47 H75" />
            <path d="M188,132 H154 L142,120" />
            <circle cx="42" cy="35" r="2.5" fill="#2dd4bf" fillOpacity="0.25" />
            <circle cx="154" cy="132" r="2.5" fill="#f97316" fillOpacity="0.3" />
          </g>
        )}
        {style === 'hero' && (
          <g opacity="0.12" fill="#f43f5e">
            <polygon points="100,100 0,10 38,0" />
            <polygon points="100,100 200,25 170,0" />
            <polygon points="100,100 0,175 0,145" />
          </g>
        )}
        <circle cx="28" cy="30" r="1.4" fill="#fff" opacity="0.85" />
        <circle cx="172" cy="26" r="1.8" fill="#bae6fd" opacity="0.9" />
        <circle cx="48" cy="64" r="1.1" fill="#e9d5ff" opacity="0.7" />
        <circle cx="155" cy="70" r="1.3" fill="#fff" opacity="0.75" />
        <circle cx="22" cy="112" r="1.2" fill="#fde68a" opacity="0.65" />
        <circle cx="182" cy="118" r="1.5" fill="#fff" opacity="0.7" />

        {/* Floor shadow */}
        <ellipse cx="100" cy="186" rx="74" ry="16" fill="#020617" opacity="0.55" />

        {/* === COMPANION / VEHICLE / MOUNT / BOT LAYER === */}
        {ship && style === 'fantasy' && (
          <g transform="translate(116, 14)">
            {ship === 'ship_dart_interceptor' && (
              /* Ember Hatchling Dragon */
              <g>
                <path d="M22,26 Q8,12 18,6 Q28,12 32,20" fill="#f97316" stroke="#fde047" strokeWidth="1.2" />
                <ellipse cx="38" cy="24" rx="14" ry="10" fill="#dc2626" />
                <circle cx="50" cy="18" r="8" fill="#ef4444" />
                <circle cx="53" cy="16" r="2" fill="#fef08a" />
                <path d="M58,19 L66,16 L63,22 Z" fill="#fb923c" filter={`url(#glow-${uid})`} />
              </g>
            )}
            {ship === 'ship_quad_wing' && (
              /* Sunfire Phoenix */
              <g>
                <path d="M10,24 Q24,4 36,18 Q48,4 62,22 Q48,30 36,24 Q24,32 10,24 Z" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" filter={`url(#glow-${uid})`} />
                <circle cx="36" cy="18" r="7" fill="#ef4444" />
                <polygon points="36,16 44,18 36,21" fill="#fde047" />
              </g>
            )}
            {ship === 'ship_cargo_saucer' && (
              /* Cloudwing Griffin */
              <g>
                <path d="M10,20 Q24,4 38,16 Q52,6 64,20 L52,26 L22,26 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
                <ellipse cx="38" cy="26" rx="15" ry="9" fill="#d97706" />
                <circle cx="50" cy="20" r="7" fill="#f8fafc" />
                <polygon points="56,19 63,21 56,23" fill="#facc15" />
              </g>
            )}
            {ship === 'ship_solar_cruiser' && (
              /* Ancient Starlight Dragon */
              <g>
                <path d="M6,22 Q24,0 40,16 Q56,2 68,18 L54,28 L20,28 Z" fill="#6366f1" stroke="#38bdf8" strokeWidth="1.6" filter={`url(#glow-${uid})`} />
                <ellipse cx="38" cy="26" rx="18" ry="9" fill="#312e81" stroke="#facc15" strokeWidth="1.3" />
                <circle cx="54" cy="18" r="8" fill="#4f46e5" />
                <circle cx="57" cy="16" r="2.2" fill="#38bdf8" />
              </g>
            )}
          </g>
        )}

        {ship && style === 'robot' && (
          <g transform="translate(120, 14)">
            {ship === 'ship_dart_interceptor' && (
              /* Beep-Bot Hover Drone */
              <g>
                <line x1="32" y1="4" x2="32" y2="12" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="32" cy="4" r="3" fill="#2dd4bf" filter={`url(#glow-${uid})`} />
                <circle cx="32" cy="24" r="14" fill="#cbd5e1" stroke="#0d9488" strokeWidth="2" />
                <circle cx="32" cy="24" r="6" fill="#0f172a" />
                <circle cx="32" cy="24" r="3" fill="#2dd4bf" filter={`url(#glow-${uid})`} />
              </g>
            )}
            {ship === 'ship_quad_wing' && (
              /* Quad-Rotor Scanner Bot */
              <g>
                <line x1="10" y1="16" x2="54" y2="16" stroke="#94a3b8" strokeWidth="3" />
                <ellipse cx="12" cy="12" rx="9" ry="2.5" fill="#2dd4bf" opacity="0.8" />
                <ellipse cx="52" cy="12" rx="9" ry="2.5" fill="#2dd4bf" opacity="0.8" />
                <rect x="20" y="14" width="24" height="16" rx="6" fill="#e2e8f0" stroke="#f97316" strokeWidth="1.8" />
                <rect x="25" y="19" width="14" height="5" rx="2" fill="#0f172a" />
                <circle cx="29" cy="21.5" r="1.8" fill="#2dd4bf" />
                <circle cx="35" cy="21.5" r="1.8" fill="#2dd4bf" />
              </g>
            )}
            {ship === 'ship_cargo_saucer' && (
              /* Turbo-Bot Crawler */
              <g>
                <rect x="16" y="12" width="32" height="24" rx="6" fill="#475569" stroke="#2dd4bf" strokeWidth="1.8" />
                <rect x="22" y="18" width="20" height="8" rx="3" fill="#0f172a" />
                <circle cx="28" cy="22" r="2.5" fill="#facc15" />
                <circle cx="36" cy="22" r="2.5" fill="#facc15" />
                <line x1="32" y1="12" x2="32" y2="4" stroke="#cbd5e1" strokeWidth="2" />
                <circle cx="32" cy="4" r="2.5" fill="#f97316" />
              </g>
            )}
            {ship === 'ship_solar_cruiser' && (
              /* Orbital Mecha Guardian */
              <g>
                <ellipse cx="32" cy="22" rx="28" ry="10" fill="none" stroke="#2dd4bf" strokeWidth="2" opacity="0.65" filter={`url(#glow-${uid})`} />
                <polygon points="32,4 48,18 42,34 22,34 16,18" fill="#e2e8f0" stroke="#f97316" strokeWidth="2" />
                <rect x="24" y="16" width="16" height="6" rx="3" fill="#0f172a" />
                <line x1="27" y1="19" x2="37" y2="19" stroke="#2dd4bf" strokeWidth="2.5" filter={`url(#glow-${uid})`} />
              </g>
            )}
          </g>
        )}

        {ship && (style === 'scifi' || style === 'hero') && (
          <>
            {ship === 'ship_dart_interceptor' && (
              <g transform="translate(126, 20) rotate(-14)">
                <polygon points="28,0 44,24 28,20 12,24" fill={style === 'hero' ? '#f43f5e' : '#e2e8f0'} stroke={style === 'hero' ? '#facc15' : '#38bdf8'} strokeWidth="1.5" />
                <polygon points="28,4 34,17 22,17" fill="#38bdf8" />
                <circle cx="20" cy="24" r="3" fill="#f97316" filter={`url(#glow-${uid})`} />
                <circle cx="36" cy="24" r="3" fill="#f97316" filter={`url(#glow-${uid})`} />
              </g>
            )}
            {ship === 'ship_quad_wing' && (
              <g transform="translate(116, 16) rotate(-10)">
                <line x1="6" y1="8" x2="54" y2="28" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
                <line x1="6" y1="28" x2="54" y2="8" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
                <polygon points="30,2 37,32 23,32" fill={style === 'hero' ? '#e11d48' : '#f8fafc'} stroke={style === 'hero' ? '#facc15' : '#ef4444'} strokeWidth="1.5" />
                <rect x="27" y="13" width="6" height="8" rx="2" fill="#38bdf8" />
              </g>
            )}
            {ship === 'ship_cargo_saucer' && (
              <g transform="translate(112, 18) rotate(-8)">
                <ellipse cx="32" cy="20" rx="26" ry="15" fill={style === 'hero' ? '#1d4ed8' : '#94a3b8'} stroke="#e2e8f0" strokeWidth="1.5" />
                <polygon points="52,13 64,16 64,24 52,27" fill="#cbd5e1" />
                <circle cx="30" cy="20" r="6" fill="#475569" stroke="#38bdf8" strokeWidth="1.2" />
                <path d="M8,16 Q4,20 8,24" stroke="#38bdf8" strokeWidth="3.5" fill="none" filter={`url(#glow-${uid})`} />
              </g>
            )}
            {ship === 'ship_solar_cruiser' && (
              <g transform="translate(106, 14) rotate(-8)">
                <ellipse cx="38" cy="20" rx="30" ry="9" fill="#facc15" opacity="0.24" />
                <polygon points="66,18 22,6 10,18 22,30" fill={style === 'hero' ? '#3b82f6' : '#e2e8f0'} stroke="#facc15" strokeWidth="1.6" />
                <rect x="24" y="15" width="22" height="6" rx="3" fill="#38bdf8" />
                <circle cx="12" cy="18" r="4" fill="#38bdf8" filter={`url(#glow-${uid})`} />
              </g>
            )}
          </>
        )}

        {/* Cape behind torso (Royal Cape OR Hero suits with capes!) */}
        {(shirt === 'shirt_royal_cape' || (style === 'hero' && (shirt === 'shirt_flight_suit' || shirt === 'shirt_guardian_robe'))) && (
          <path
            d="M62,108 L44,178 L156,178 L138,108 Z"
            fill={
              style === 'hero'
                ? shirt === 'shirt_guardian_robe'
                  ? '#1d4ed8'
                  : '#b91c1c'
                : style === 'robot'
                ? '#0f766e'
                : '#581c87'
            }
            stroke="#facc15"
            strokeWidth="2"
          />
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
            <rect x="76" y="146" width="20" height="30" rx="6" fill={style === 'hero' || style === 'fantasy' ? '#dc2626' : '#ea580c'} />
            <rect x="104" y="146" width="20" height="30" rx="6" fill={style === 'hero' || style === 'fantasy' ? '#dc2626' : '#ea580c'} />
            <rect x="74" y="168" width="24" height="16" rx="5" fill={style === 'hero' ? '#facc15' : '#f8fafc'} stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="102" y="168" width="24" height="16" rx="5" fill={style === 'hero' ? '#facc15' : '#f8fafc'} stroke="#94a3b8" strokeWidth="1.2" />
          </g>
        )}
        {pants === 'pants_stealth_greaves' && (
          <g>
            <rect x="76" y="146" width="20" height="30" rx="6" fill="#0f172a" stroke="#6366f1" strokeWidth="1.2" />
            <rect x="104" y="146" width="20" height="30" rx="6" fill="#0f172a" stroke="#6366f1" strokeWidth="1.2" />
            <rect x="80" y="156" width="12" height="5" rx="2" fill={style === 'robot' ? '#2dd4bf' : '#38bdf8'} />
            <rect x="108" y="156" width="12" height="5" rx="2" fill={style === 'robot' ? '#2dd4bf' : '#38bdf8'} />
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
            <ellipse cx="85" cy="184" rx="9" ry="3.5" fill={style === 'robot' ? '#2dd4bf' : '#38bdf8'} filter={`url(#glow-${uid})`} />
            <ellipse cx="115" cy="184" rx="9" ry="3.5" fill={style === 'robot' ? '#2dd4bf' : '#38bdf8'} filter={`url(#glow-${uid})`} />
          </g>
        )}

        {/* === ARMS & HANDS === */}
        <rect x="52" y="106" width="18" height="38" rx="9" fill={armFill} />
        <rect x="130" y="106" width="18" height="38" rx="9" fill={armFill} />
        <circle cx="61" cy="144" r="8" fill={skin} />
        <circle cx="139" cy="144" r="8" fill={skin} />

        {/* === SHIRT / TUNIC / SUIT LAYER === */}
        {shirt === 'shirt_cadet_tunic' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill={armFill} />
            {style === 'hero' ? (
              <polygon points="100,110 92,124 100,124 96,136 109,120 101,120" fill="#facc15" />
            ) : style === 'fantasy' ? (
              <path d="M84,102 L100,122 L116,102" fill="none" stroke="#fde68a" strokeWidth="3" />
            ) : style === 'robot' ? (
              <rect x="86" y="112" width="28" height="16" rx="4" fill="#0f172a" stroke="#2dd4bf" strokeWidth="1.4" />
            ) : (
              <path d="M84,102 L100,122 L116,102" fill="none" stroke="#93c5fd" strokeWidth="3" />
            )}
            <rect x="68" y="138" width="64" height="9" fill="#1e293b" />
            <rect x="94" y="137" width="12" height="11" rx="2" fill="#facc15" />
          </g>
        )}
        {shirt === 'shirt_flight_suit' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill={armFill} />
            {style === 'hero' ? (
              <g>
                <circle cx="100" cy="122" r="11" fill="#facc15" />
                <polygon points="100,113 94,123 100,123 97,131 107,120 101,120" fill="#dc2626" />
              </g>
            ) : (
              <g>
                <rect x="86" y="112" width="28" height="20" rx="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                <rect x="91" y="117" width="8" height="4" fill="#ef4444" />
                <rect x="102" y="117" width="7" height="4" fill="#38bdf8" />
              </g>
            )}
            <rect x="68" y="138" width="64" height="8" fill="#facc15" />
          </g>
        )}
        {shirt === 'shirt_guardian_robe' && (
          <g>
            <rect x="68" y="102" width="64" height="52" rx="14" fill={armFill} />
            <path d="M74,102 L106,144 L126,102" fill="none" stroke={style === 'fantasy' ? '#fbbf24' : '#a8a29e'} strokeWidth="5" />
            <rect x="68" y="136" width="64" height="9" fill={style === 'fantasy' ? '#7c3aed' : '#78350f'} />
            <rect x="95" y="135" width="10" height="11" rx="2" fill="#facc15" />
          </g>
        )}
        {shirt === 'shirt_cyber_jacket' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill="#1e293b" stroke={style === 'robot' ? '#2dd4bf' : '#38bdf8'} strokeWidth="1.6" />
            <rect x="88" y="104" width="24" height="46" fill="#f8fafc" />
            <line x1="88" y1="104" x2="88" y2="150" stroke={style === 'robot' ? '#2dd4bf' : '#38bdf8'} strokeWidth="2.5" />
            <line x1="112" y1="104" x2="112" y2="150" stroke={style === 'robot' ? '#2dd4bf' : '#38bdf8'} strokeWidth="2.5" />
          </g>
        )}
        {shirt === 'shirt_alloy_armor' && (
          <g>
            <rect x="66" y="102" width="68" height="50" rx="14" fill="#64748b" stroke="#e2e8f0" strokeWidth="2" />
            <polygon points="74,108 126,108 118,134 82,134" fill="#cbd5e1" />
            <circle cx="100" cy="121" r="6" fill={style === 'hero' ? '#f43f5e' : style === 'robot' ? '#2dd4bf' : '#38bdf8'} filter={`url(#glow-${uid})`} />
            <rect x="68" y="139" width="64" height="8" fill="#1e293b" />
          </g>
        )}
        {shirt === 'shirt_royal_cape' && (
          <g>
            <rect x="68" y="102" width="64" height="50" rx="14" fill={armFill} />
            <path d="M76,106 Q100,122 124,106" fill="none" stroke="#facc15" strokeWidth="3.5" />
            <circle cx="100" cy="116" r="5" fill="#facc15" />
            <rect x="68" y="138" width="64" height="8" fill="#facc15" />
          </g>
        )}

        {/* Neck */}
        <rect x="91" y="88" width="18" height="16" rx="6" fill={skin} />

        {/* === HEAD & FACE === */}
        {cfg.hairStyle === 'long' && (
          <rect x="62" y="42" width="76" height="68" rx="26" fill={hair} />
        )}
        <circle cx="64" cy="68" r="7" fill={skin} />
        <circle cx="136" cy="68" r="7" fill={skin} />
        <rect x="68" y="34" width="64" height="62" rx="28" fill={skin} />

        {!isFullHelm && (
          <g>
            <circle cx="87" cy="66" r="5.5" fill="#fff" />
            <circle cx="113" cy="66" r="5.5" fill="#fff" />
            <circle cx="88" cy="66" r="3.3" fill={eyes} />
            <circle cx="114" cy="66" r="3.3" fill={eyes} />
            <circle cx="89" cy="64.5" r="1.2" fill="#fff" />
            <circle cx="115" cy="64.5" r="1.2" fill="#fff" />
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
        {!hideHair && (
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

        {/* === THEME-AWARE HAT / HELMET / MASK LAYER === */}
        {hat === 'hat_pilot_helmet' && style === 'fantasy' && (
          /* Pointed Starlight Wizard Hat */
          <g>
            <ellipse cx="100" cy="44" rx="46" ry="9" fill="#312e81" stroke="#facc15" strokeWidth="1.8" />
            <polygon points="68,43 102,4 132,43" fill="#4338ca" stroke="#facc15" strokeWidth="1.6" />
            <circle cx="95" cy="28" r="2.5" fill="#fde047" />
            <circle cx="108" cy="34" r="2" fill="#fde047" />
          </g>
        )}
        {hat === 'hat_pilot_helmet' && style === 'hero' && (
          /* Aero Hero Domino Mask */
          <g>
            <path d="M70,60 Q85,54 100,62 Q115,54 130,60 L127,73 Q114,76 100,70 Q86,76 73,73 Z" fill="#e11d48" stroke="#facc15" strokeWidth="1.5" />
            <ellipse cx="86" cy="66" rx="6" ry="4" fill="#fff" />
            <ellipse cx="114" cy="66" rx="6" ry="4" fill="#fff" />
          </g>
        )}
        {hat === 'hat_pilot_helmet' && style === 'robot' && (
          /* Signal Antenna Dome */
          <g>
            <line x1="82" y1="32" x2="74" y2="14" stroke="#cbd5e1" strokeWidth="2.5" />
            <circle cx="74" cy="14" r="4" fill="#2dd4bf" filter={`url(#glow-${uid})`} />
            <line x1="118" y1="32" x2="126" y2="14" stroke="#cbd5e1" strokeWidth="2.5" />
            <circle cx="126" cy="14" r="4" fill="#f97316" filter={`url(#glow-${uid})`} />
            <rect x="65" y="28" width="70" height="66" rx="24" fill="#cbd5e1" stroke="#0d9488" strokeWidth="2.2" />
            <rect x="74" y="54" width="52" height="18" rx="6" fill="#0f172a" />
            <circle cx="88" cy="63" r="4.5" fill="#2dd4bf" filter={`url(#glow-${uid})`} />
            <circle cx="112" cy="63" r="4.5" fill="#2dd4bf" filter={`url(#glow-${uid})`} />
          </g>
        )}
        {hat === 'hat_pilot_helmet' && style === 'scifi' && (
          <g>
            <path d="M62,64 C62,24 138,24 138,64 L134,82 L124,78 L124,56 C112,48 88,48 76,56 L76,78 L66,82 Z" fill="#f8fafc" stroke="#f97316" strokeWidth="2.5" />
            <path d="M74,56 Q100,48 126,56 L124,69 Q100,64 76,69 Z" fill="#f59e0b" opacity="0.72" />
            <rect x="94" y="29" width="12" height="16" rx="3" fill="#ef4444" />
          </g>
        )}

        {hat === 'hat_scout_hood' && (
          <path
            d="M58,86 C54,28 84,18 100,18 C116,18 146,28 142,86 L132,90 C134,50 120,38 100,38 C80,38 66,50 68,90 Z"
            fill={style === 'fantasy' ? '#065f46' : style === 'hero' ? '#0f172a' : style === 'robot' ? '#334155' : '#312e81'}
            stroke={style === 'fantasy' ? '#34d399' : style === 'robot' ? '#2dd4bf' : '#818cf8'}
            strokeWidth="2"
          />
        )}

        {hat === 'hat_astro_visor' && (
          <g>
            <rect
              x="68"
              y="57"
              width="64"
              height="16"
              rx="7"
              fill={style === 'hero' ? '#f43f5e' : style === 'fantasy' ? '#c084fc' : style === 'robot' ? '#14b8a6' : '#0ea5e9'}
              opacity="0.82"
              stroke="#e0f2fe"
              strokeWidth="2"
              filter={`url(#glow-${uid})`}
            />
            <line x1="76" y1="65" x2="124" y2="65" stroke="#fff" strokeWidth="1.5" opacity="0.85" />
          </g>
        )}

        {hat === 'hat_bounty_helm' && (
          <g>
            {style === 'fantasy' && (
              <path d="M96,28 Q106,6 124,18 Q112,26 106,30 Z" fill="#ef4444" />
            )}
            <rect
              x="64"
              y="28"
              width="72"
              height="68"
              rx={style === 'robot' ? '14' : '28'}
              fill={style === 'hero' ? '#dc2626' : '#94a3b8'}
              stroke={style === 'hero' ? '#facc15' : '#e2e8f0'}
              strokeWidth="2.2"
            />
            {style === 'robot' ? (
              <g>
                <rect x="74" y="54" width="52" height="14" rx="5" fill="#0f172a" />
                <line x1="82" y1="61" x2="118" y2="61" stroke="#2dd4bf" strokeWidth="4" strokeLinecap="round" filter={`url(#glow-${uid})`} />
              </g>
            ) : style === 'hero' ? (
              <g>
                <polygon points="78,60 94,64 80,68" fill="#38bdf8" filter={`url(#glow-${uid})`} />
                <polygon points="122,60 106,64 120,68" fill="#38bdf8" filter={`url(#glow-${uid})`} />
              </g>
            ) : (
              <path d="M72,56 L128,56 L128,66 L106,66 L106,90 L94,90 L94,66 L72,66 Z" fill="#0f172a" />
            )}
          </g>
        )}

        {hat === 'hat_commander_cap' && (
          <g>
            {style === 'robot' ? (
              /* Chief Engineer Goggles */
              <g>
                <rect x="66" y="40" width="68" height="10" rx="4" fill="#78350f" />
                <circle cx="86" cy="45" r="10" fill="#0f172a" stroke="#facc15" strokeWidth="2.5" />
                <circle cx="114" cy="45" r="10" fill="#0f172a" stroke="#facc15" strokeWidth="2.5" />
                <circle cx="86" cy="45" r="5" fill="#2dd4bf" opacity="0.85" />
                <circle cx="114" cy="45" r="5" fill="#2dd4bf" opacity="0.85" />
              </g>
            ) : style === 'hero' ? (
              /* Winged Speedster Crown */
              <g>
                <rect x="68" y="40" width="64" height="8" rx="4" fill="#facc15" />
                <polygon points="68,44 52,28 66,34" fill="#fde047" />
                <polygon points="132,44 148,28 134,34" fill="#fde047" />
              </g>
            ) : (
              <g>
                <path d="M66,46 C72,22 128,22 134,46 Z" fill={style === 'fantasy' ? '#581c87' : '#1e293b'} stroke="#94a3b8" strokeWidth="1.8" />
                <rect x="62" y="42" width="76" height="9" rx="4" fill="#0f172a" />
                <polygon points="100,29 103,35 109,35 104,39 106,45 100,41 94,45 96,39 91,35 97,35" fill="#facc15" />
              </g>
            )}
          </g>
        )}

        {hat === 'hat_star_crown' && (
          <g>
            <polygon points="72,44 76,22 90,34 100,16 110,34 124,22 128,44" fill="#facc15" stroke="#fef08a" strokeWidth="1.8" />
            <circle cx="100" cy="34" r="4" fill={style === 'hero' ? '#f43f5e' : style === 'robot' ? '#2dd4bf' : '#38bdf8'} />
          </g>
        )}

        {/* === LEVEL 5 FORGED SIGNATURE WEAPON LAYER === */}
        {showWeapon && style === 'fantasy' && (
          /* Enchanted Dragon Staff */
          <g transform="translate(142, 138) rotate(-20)">
            <rect x="-3.5" y="-88" width="7" height="106" rx="3" fill="#78350f" stroke="#d97706" strokeWidth="1.2" />
            {/* Golden Dragon Claw Cradle */}
            <path d="M-12,-84 Q-14,-98 -4,-102 M12,-84 Q14,-98 4,-102" fill="none" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
            {/* Glowing Crystal Orb */}
            <circle cx="0" cy="-96" r="12" fill={blade.glow} opacity="0.55" filter={`url(#glow-${uid})`} className="laser-blade-glow" />
            <circle cx="0" cy="-96" r="7.5" fill={blade.core} stroke={blade.glow} strokeWidth="2.5" />
          </g>
        )}

        {showWeapon && style !== 'fantasy' && (
          /* Sci-Fi Laser Sword / Hero Power Blade / Robot Ion Blade */
          <g transform="translate(136, 138) rotate(-28)">
            <line
              x1="0"
              y1="-14"
              x2="0"
              y2="-104"
              stroke={blade.glow}
              strokeWidth={style === 'hero' ? '15' : '12'}
              strokeLinecap="round"
              opacity="0.55"
              filter={`url(#glow-${uid})`}
              className="laser-blade-glow"
            />
            <line
              x1="0"
              y1="-14"
              x2="0"
              y2="-102"
              stroke={blade.core}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {(cfg.laserSwordHilt === 'guardian' || style === 'hero') && (
              <rect x="-13" y="-17" width="26" height="6" rx="2.5" fill="#facc15" stroke="#64748b" strokeWidth="1" />
            )}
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
            <circle cx="0" cy="-9" r="2.2" fill={blade.glow} />
          </g>
        )}
      </g>
    </svg>
  );
}
