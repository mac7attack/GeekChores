import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Gift,
  Lock,
  Rocket,
  Shirt,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from '../components/AvatarSvg';
import type { NavTab } from '../components/Navbar';
import type {
  AvatarConfig,
  GearCategory,
  GearItemDTO,
  RealRewardDTO,
  RewardRedemptionDTO,
  UserPublic,
} from '../../../shared/types';

interface ShopPageProps {
  onNavigate: (tab: NavTab) => void;
}

const RARITY_STYLES: Record<GearItemDTO['rarity'], string> = {
  common: 'border-slate-600/60 text-slate-300',
  rare: 'border-sky-400/50 text-sky-300',
  epic: 'border-purple-400/60 text-purple-300',
  legendary: 'border-amber-400/70 text-amber-300',
};

export function ShopPage({ onNavigate }: ShopPageProps) {
  const { user, theme, setUser, refreshPendingCount } = useAuth();
  const [gear, setGear] = useState<GearItemDTO[]>([]);
  const [realRewards, setRealRewards] = useState<RealRewardDTO[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemptionDTO[]>([]);
  const [section, setSection] = useState<'gear' | 'parts' | 'rewards'>('gear');
  const [gearFilter, setGearFilter] = useState<'all' | Exclude<GearCategory, 'sword_part'>>('all');
  const [previewItem, setPreviewItem] = useState<GearItemDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  };

  const loadShop = useCallback(async () => {
    const res = await apiFetch<{
      gear: GearItemDTO[];
      realRewards: RealRewardDTO[];
      redemptions: RewardRedemptionDTO[];
    }>('/api/shop');
    setGear(res.gear);
    setRealRewards(res.realRewards.filter((r) => r.active));
    setRedemptions(res.redemptions);
  }, []);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  if (!user) return null;

  const previewAvatar: AvatarConfig = { ...user.avatar };
  if (previewItem) {
    if (previewItem.category === 'hat') previewAvatar.equippedHat = previewItem.id;
    else if (previewItem.category === 'shirt') previewAvatar.equippedShirt = previewItem.id;
    else if (previewItem.category === 'pants') previewAvatar.equippedPants = previewItem.id;
    else if (previewItem.category === 'ship') previewAvatar.equippedShip = previewItem.id;
  }

  const handleBuyGear = async (item: GearItemDTO) => {
    setBusyId(item.id);
    try {
      const res = await apiFetch<{ user: UserPublic }>(`/api/shop/gear/${item.id}/buy`, {
        method: 'POST',
      });
      setUser(res.user);
      setPreviewItem(null);
      showToast(`Purchased ${item.name}!`);
      await loadShop();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEquipGear = async (item: GearItemDTO) => {
    setBusyId(item.id);
    try {
      const res = await apiFetch<{ user: UserPublic }>(`/api/shop/gear/${item.id}/equip`, {
        method: 'POST',
      });
      setUser(res.user);
      await loadShop();
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeem = async (reward: RealRewardDTO) => {
    setBusyId(`rw-${reward.id}`);
    try {
      const res = await apiFetch<{ user: UserPublic }>(
        `/api/shop/rewards/${reward.id}/redeem`,
        { method: 'POST' }
      );
      setUser(res.user);
      showToast(`Redeemed "${reward.name}"! Command has been notified.`);
      await Promise.all([loadShop(), refreshPendingCount()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not redeem reward.');
    } finally {
      setBusyId(null);
    }
  };

  const wearableGear = gear.filter(
    (g) => g.category !== 'sword_part' && (gearFilter === 'all' || g.category === gearFilter)
  );
  const swordParts = gear.filter((g) => g.category === 'sword_part');
  const ownedPartsCount = swordParts.filter((p) => p.owned).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 rounded-2xl border border-amber-400/50 bg-space-900/95 px-4 py-3 text-sm font-semibold text-amber-100 shadow-gold">
          {toast}
        </div>
      )}

      {/* Header + Credits */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
            <ShoppingBag className="h-6 w-6 text-amber-400" />
            {theme.terminology.shopName}
          </h1>
          <p className="text-sm text-slate-400">
            Spend hard-earned {theme.terminology.currency} on Avatar Gear, {theme.terminology.forgePartLabel}, or Real-Life Rewards!
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5">
          <Coins className="h-5 w-5 text-amber-400" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
              Your Balance
            </div>
            <div className="text-lg font-extrabold leading-none text-amber-300">
              {user.credits} {theme.terminology.currency}
            </div>
          </div>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSection('gear')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            section === 'gear'
              ? 'bg-sky-500 text-white shadow-neon'
              : 'hud-btn-ghost'
          }`}
        >
          <Shirt className="h-4 w-4" />
          Gear &amp; {theme.terminology.companionLabel}
        </button>
        <button
          onClick={() => setSection('parts')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            section === 'parts'
              ? 'bg-purple-500 text-white'
              : 'hud-btn-ghost'
          }`}
        >
          <Swords className="h-4 w-4" />
          {theme.terminology.forgePartLabel} ({ownedPartsCount}/{swordParts.length})
        </button>
        <button
          onClick={() => setSection('rewards')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            section === 'rewards'
              ? 'bg-amber-400 text-slate-950 shadow-gold'
              : 'hud-btn-ghost'
          }`}
        >
          <Gift className="h-4 w-4" />
          Real-Life Rewards
        </button>
      </div>

      {/* === AVATAR GEAR TAB === */}
      {section === 'gear' && (
        <div className="grid gap-6 lg:grid-cols-4">
          {/* Live Try-On Card */}
          <div className="hud-card flex flex-col items-center p-5 text-center lg:sticky lg:top-32 lg:self-start">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
              {previewItem ? `Previewing: ${previewItem.name}` : 'Live Avatar Preview'}
            </div>
            <AvatarSvg
              avatar={previewAvatar}
              size={180}
              className="mt-3 ring-2 ring-sky-400/40"
            />
            {previewItem && (
              <button
                onClick={() => setPreviewItem(null)}
                className="mt-3 text-xs font-semibold text-slate-400 hover:text-white"
              >
                Reset Preview
              </button>
            )}
            <p className="mt-3 text-xs text-slate-400">
              Tap any item&apos;s Preview button to see it on your character before buying!
            </p>
          </div>

          <div className="space-y-4 lg:col-span-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'All Gear'],
                  ['hat', theme.terminology.hatLabel],
                  ['shirt', theme.terminology.shirtLabel],
                  ['pants', theme.terminology.pantsLabel],
                  ['ship', theme.terminology.companionLabel],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  onClick={() => setGearFilter(cat)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    gearFilter === cat
                      ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60'
                      : 'bg-slate-800/70 text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {wearableGear.map((item) => {
                const locked = user.level < item.minLevel;
                const canAfford = user.credits >= item.price;
                return (
                  <div
                    key={item.id}
                    className={`hud-card flex flex-col justify-between border p-4 ${RARITY_STYLES[item.rarity]}`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">
                          {item.rarity} · {item.category}
                        </span>
                        {item.minLevel > 1 && (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            Lvl {item.minLevel}+
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-base font-bold text-white">{item.name}</h3>
                      <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="hud-btn-ghost px-2.5 py-2 text-xs"
                      >
                        Try On
                      </button>

                      {item.owned ? (
                        <button
                          disabled={busyId === item.id}
                          onClick={() => void handleEquipGear(item)}
                          className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                            item.equipped
                              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                              : 'bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                          }`}
                        >
                          {item.equipped ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="h-3.5 w-3.5" /> Equipped
                            </span>
                          ) : (
                            'Equip'
                          )}
                        </button>
                      ) : locked ? (
                        <div className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-800/80 py-2 text-xs font-semibold text-slate-400">
                          <Lock className="h-3.5 w-3.5" /> Lvl {item.minLevel}
                        </div>
                      ) : (
                        <button
                          disabled={!canAfford || busyId === item.id}
                          onClick={() => void handleBuyGear(item)}
                          className="hud-btn-gold flex-1 py-2 text-xs"
                        >
                          <Coins className="h-3.5 w-3.5" />
                          {item.price} {theme.terminology.currencyShort}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === LASER SWORD PARTS TAB === */}
      {section === 'parts' && (
        <div className="space-y-4">
          <div className="hud-card flex flex-wrap items-center justify-between gap-4 border-purple-400/35 bg-purple-950/20 p-5">
            <div>
              <h2 className="text-lg font-bold text-white">
                Collect All 5 {theme.terminology.forgePartLabel} + Reach Level 5 to Unlock {theme.terminology.forgeName}!
              </h2>
              <p className="mt-1 text-sm text-purple-200/80">
                Current Progress: <strong>{ownedPartsCount}/5 Parts</strong> ·{' '}
                <strong>Level {user.level}/5</strong>
              </p>
            </div>
            <button onClick={() => onNavigate('forge')} className="hud-btn-primary">
              <Swords className="h-4 w-4" />
              Open {theme.terminology.forgeName}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {swordParts.map((part) => {
              const locked = user.level < part.minLevel;
              const canAfford = user.credits >= part.price;
              return (
                <div
                  key={part.id}
                  className={`hud-card flex flex-col justify-between p-5 ${
                    part.owned ? 'border-emerald-400/50 bg-emerald-950/15' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-purple-500/20 px-2.5 py-0.5 text-[11px] font-bold text-purple-200">
                        Forge Component
                      </span>
                      <span className="text-xs font-semibold text-slate-400">
                        Lvl {part.minLevel}+
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-white">{part.name}</h3>
                    <p className="mt-1 text-xs text-slate-400">{part.description}</p>
                  </div>

                  <div className="mt-4">
                    {part.owned ? (
                      <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 py-2.5 text-sm font-bold text-emerald-300">
                        <Check className="h-4 w-4" /> Collected!
                      </div>
                    ) : locked ? (
                      <div className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-slate-400">
                        <Lock className="h-4 w-4" /> Unlocks at Level {part.minLevel}
                      </div>
                    ) : (
                      <button
                        disabled={!canAfford || busyId === part.id}
                        onClick={() => void handleBuyGear(part)}
                        className="hud-btn-gold w-full py-2.5 text-sm"
                      >
                        <Sparkles className="h-4 w-4" />
                        Buy Part · {part.price} {theme.terminology.currency}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === REAL-LIFE REWARDS TAB === */}
      {section === 'rewards' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            {realRewards.map((reward) => {
              const canAfford = user.credits >= reward.price;
              return (
                <div key={reward.id} className="hud-card flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                        <Gift className="h-5 w-5" />
                      </span>
                      <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-300">
                        {reward.price} {theme.terminology.currency}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-white">{reward.name}</h3>
                    <p className="mt-1 text-xs text-slate-400">{reward.description}</p>
                  </div>

                  <button
                    disabled={!canAfford || busyId === `rw-${reward.id}`}
                    onClick={() => void handleRedeem(reward)}
                    className="hud-btn-gold mt-4 w-full py-2.5 text-sm"
                  >
                    <Rocket className="h-4 w-4" />
                    {canAfford
                      ? 'Redeem Reward'
                      : `Need ${reward.price - user.credits} more ${theme.terminology.currencyShort}`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* My Redemption History */}
          <div className="hud-card p-5">
            <h3 className="text-base font-bold text-white">Recent Redemptions</h3>
            <div className="mt-3 space-y-2.5">
              {redemptions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No rewards redeemed yet. Earn Credits by finishing missions!
                </p>
              ) : (
                redemptions.slice(0, 12).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl bg-space-950/70 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{r.rewardName}</div>
                      <div className="text-slate-400">
                        {r.userDisplayName} · {r.cost} Cr
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        r.status === 'fulfilled'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : r.status === 'cancelled'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
