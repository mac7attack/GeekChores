import { useEffect, useRef } from 'react';
import {
  CheckSquare,
  Coins,
  Cpu,
  Flag,
  Flame,
  Gamepad2,
  LogOut,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Swords,
  UserCircle2,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from './AvatarSvg';

export type NavTab = 'missions' | 'quests' | 'allowance' | 'arcade' | 'approvals' | 'shop' | 'avatar' | 'forge' | 'command';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export function Navbar({ activeTab, onSelectTab }: NavbarProps) {
  const { user, householdName, theme, pendingCount, logout } = useAuth();
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [activeTab]);
  if (!user) return null;

  const isManager = user.role === 'admin' || user.role === 'adult';
  const xpRange = Math.max(1, user.nextLevelXp - user.currentLevelXp);
  const xpProgress = Math.min(100, Math.round(((user.xp - user.currentLevelXp) / xpRange) * 100));

  const BrandIcon =
    theme.badgeIcon === 'shield'
      ? Shield
      : theme.badgeIcon === 'flame'
      ? Flame
      : theme.badgeIcon === 'cpu'
      ? Cpu
      : Sparkles;

  const tabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: number; highlight?: boolean }[] = [
    { id: 'missions', label: theme.terminology.missions, icon: <CheckSquare className="h-4 w-4" /> },
    ...(isManager
      ? [
          {
            id: 'approvals' as NavTab,
            label: 'Approvals',
            icon: <ShieldCheck className="h-4 w-4" />,
            badge: pendingCount > 0 ? pendingCount : undefined,
          },
        ]
      : []),
    { id: 'quests', label: 'Quests', icon: <Flag className="h-4 w-4" /> },
    { id: 'arcade', label: 'Arcade', icon: <Gamepad2 className="h-4 w-4" /> },
    { id: 'allowance', label: 'Allowance', icon: <Wallet className="h-4 w-4" /> },
    { id: 'shop', label: 'Shop', icon: <ShoppingBag className="h-4 w-4" /> },
    { id: 'avatar', label: 'Avatar', icon: <UserCircle2 className="h-4 w-4" /> },
    {
      id: 'forge',
      label: 'Forge',
      icon: <Swords className="h-4 w-4" />,
      highlight: user.level >= 5 && !user.avatar.laserSwordForged,
    },
    ...(isManager
      ? [{ id: 'command' as NavTab, label: theme.terminology.commandCenter, icon: <Wrench className="h-4 w-4" /> }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-sky-400/20 bg-space-950/90 backdrop-blur-lg">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Brand */}
        <button
          onClick={() => onSelectTab('missions')}
          className="flex items-center gap-2.5 text-left"
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl shadow-neon"
            style={{
              backgroundImage: `linear-gradient(135deg, ${theme.palette.accentPrimary}, ${theme.palette.accentSecondary})`,
            }}
          >
            <BrandIcon className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-wide text-white">
              {theme.terminology.appTitle}
            </div>
            <div className="text-xs text-sky-300/80">{householdName}</div>
          </div>
        </button>

        {/* User Mini HUD */}
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-3 rounded-xl border border-slate-700/70 bg-space-900/90 px-3 py-1.5 sm:flex">
            <AvatarSvg avatar={user.avatar} size={36} />
            <div className="min-w-[115px]">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                <span className="truncate">{user.displayName}</span>
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-xs text-sky-300">
                  LVL {user.level}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all"
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
            </div>
          </div>

          <div
            title={theme.terminology.currency}
            className="flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-sm font-bold text-amber-300"
          >
            <Coins className="h-4 w-4 text-amber-400" />
            <span>{user.credits}</span>
          </div>

          <button
            onClick={() => void logout()}
            title="Switch Explorer / Sign Out"
            aria-label="Switch Explorer / Sign Out"
            className="hud-btn-ghost min-h-[44px] px-3 py-2 text-sm"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden md:inline">Switch</span>
          </button>
        </div>
      </div>

      {/* Nav tabs. Tablets stack the icon over the word, so every tab fits without
          scrolling; phones scroll, and the open tab is brought into view. */}
      <nav className="slim-scroll mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-4 pb-2.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={active ? activeRef : undefined}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition sm:min-w-0 sm:flex-1 sm:flex-col sm:justify-center sm:gap-1 sm:px-1 sm:text-xs lg:flex-initial lg:flex-row lg:gap-2 lg:px-3.5 lg:text-sm ${
                active
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/60'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-xs sm:absolute sm:right-1 sm:top-0.5 lg:static font-bold leading-none text-white">
                  {tab.badge}
                </span>
              )}
              {tab.highlight && (
                <Flame className="h-3.5 w-3.5 animate-pulse text-amber-400 sm:absolute sm:right-1 sm:top-1 lg:static" />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
