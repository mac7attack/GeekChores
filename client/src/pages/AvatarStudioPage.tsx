import { useState } from 'react';
import { Palette, Save, Sparkles, Swords } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from '../components/AvatarSvg';
import {
  BLADE_COLORS,
  type AvatarConfig,
  type BladeColorId,
  type UserPublic,
} from '../../../shared/types';

const SKIN_TONES = [
  '#fde2c8',
  '#f2c29b',
  '#e0a378',
  '#b8764c',
  '#7a4928',
  '#4e2e19',
  '#5eead4',
  '#86efac',
  '#93c5fd',
  '#d8b4fe',
];

const HAIR_COLORS = [
  '#1e1b18',
  '#3b2820',
  '#854d0e',
  '#eab308',
  '#dc2626',
  '#e2e8f0',
  '#38bdf8',
  '#a855f7',
  '#22c55e',
];

const EYE_COLORS = ['#38bdf8', '#22c55e', '#a855f7', '#f59e0b', '#3b2820', '#ef4444'];

const BG_STYLES: { id: AvatarConfig['bgStyle']; label: string }[] = [
  { id: 'nebula', label: 'Deep Nebula' },
  { id: 'starfield', label: 'Midnight Stars' },
  { id: 'sunset', label: 'Twin Suns' },
  { id: 'emerald', label: 'Forest Moon' },
  { id: 'crimson', label: 'Volcanic Rim' },
];

export function AvatarStudioPage() {
  const { user, setUser, theme } = useAuth();
  const [draft, setDraft] = useState<AvatarConfig | null>(user ? { ...user.avatar } : null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (!user || !draft) return null;

  const ownedSet = new Set(user.ownedGearIds);
  const ownedByCategory = (cat: 'hat' | 'shirt' | 'pants' | 'ship') =>
    theme.gearCatalog.filter((g) => g.category === cat && ownedSet.has(g.id));

  const saveAvatar = async () => {
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await apiFetch<{ user: UserPublic }>('/api/users/me/avatar', {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      setUser(res.user);
      setDraft({ ...res.user.avatar });
      setSavedMsg('Avatar updated in the Starfarer registry!');
      setTimeout(() => setSavedMsg(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
            <Palette className="h-6 w-6 text-sky-400" />
            {theme.terminology.outfitterName}
          </h1>
          <p className="text-sm text-slate-400">
            Customize your {theme.terminology.memberSingular.toLowerCase()}, swap equipped gear, and show off your forged {theme.terminology.signatureWeapon}!
          </p>
        </div>

        <button onClick={() => void saveAvatar()} disabled={saving} className="hud-btn-primary">
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Avatar'}
        </button>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200">
          {savedMsg}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-5">
        {/* Live Portrait */}
        <div className="hud-card flex flex-col items-center justify-center p-6 text-center md:col-span-2 md:sticky md:top-32 md:self-start">
          <AvatarSvg avatar={draft} size={230} className="ring-2 ring-sky-400/50 shadow-neon" />
          <div className="mt-4 text-xl font-extrabold text-white">{user.displayName}</div>
          <div className="text-sm text-sky-300">
            Level {user.level} · {user.rankTitle}
          </div>
          {draft.laserSwordForged && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-purple-500/20 px-3 py-1 text-xs font-bold text-purple-200">
              <Swords className="h-3.5 w-3.5" />
              {(theme.bladeColors?.[draft.laserSwordColor] || BLADE_COLORS[draft.laserSwordColor]).name}{' '}
              {theme.terminology.signatureWeapon}
            </div>
          )}
        </div>

        {/* Customization Controls */}
        <div className="space-y-5 md:col-span-3">
          {/* Appearance */}
          <div className="hud-card space-y-4 p-5">
            <h2 className="text-base font-bold text-white">Appearance</h2>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase text-slate-400">
                Skin / Alien Species Tone
              </div>
              <div className="flex flex-wrap gap-2">
                {SKIN_TONES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setDraft({ ...draft, skinColor: c })}
                    className={`h-11 w-11 rounded-full border-2 transition ${
                      draft.skinColor === c ? 'scale-110 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase text-slate-400">Hair Style</div>
              <div className="flex flex-wrap gap-2">
                {(['spiky', 'short', 'long', 'bun', 'curly', 'bald'] as const).map((style) => (
                  <button
                    key={style}
                    onClick={() => setDraft({ ...draft, hairStyle: style })}
                    className={`min-h-[44px] rounded-xl px-3.5 py-1.5 text-sm font-bold capitalize transition ${
                      draft.hairStyle === style
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase text-slate-400">Hair Color</div>
              <div className="flex flex-wrap gap-2">
                {HAIR_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setDraft({ ...draft, hairColor: c })}
                    className={`h-11 w-11 rounded-full border-2 transition ${
                      draft.hairColor === c ? 'scale-110 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase text-slate-400">Eye Color</div>
              <div className="flex flex-wrap gap-2">
                {EYE_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setDraft({ ...draft, eyeColor: c })}
                    className={`h-11 w-11 rounded-full border-2 transition ${
                      draft.eyeColor === c ? 'scale-110 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase text-slate-400">
                Portrait Backdrop
              </div>
              <div className="flex flex-wrap gap-2">
                {BG_STYLES.map((bg) => (
                  <button
                    key={bg.id}
                    onClick={() => setDraft({ ...draft, bgStyle: bg.id })}
                    className={`min-h-[44px] rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                      draft.bgStyle === bg.id
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Equipment Locker */}
          <div className="hud-card space-y-4 p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Sparkles className="h-4 w-4 text-amber-400" />
              Equipment Locker
            </h2>

            {(
              [
                ['hat', theme.terminology.hatLabel, 'equippedHat', true],
                ['shirt', theme.terminology.shirtLabel, 'equippedShirt', false],
                ['pants', theme.terminology.pantsLabel, 'equippedPants', false],
                ['ship', theme.terminology.companionSingular, 'equippedShip', true],
              ] as const
            ).map(([cat, label, field, allowNone]) => {
              const items = ownedByCategory(cat);
              return (
                <div key={cat}>
                  <div className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
                    {label}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {allowNone && (
                      <button
                        onClick={() => setDraft({ ...draft, [field]: null })}
                        className={`min-h-[44px] rounded-xl px-3.5 py-1.5 text-sm font-semibold ${
                          draft[field] === null
                            ? 'bg-sky-500 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        None
                      </button>
                    )}
                    {items.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setDraft({ ...draft, [field]: item.id })}
                        className={`min-h-[44px] rounded-xl px-3.5 py-1.5 text-sm font-semibold ${
                          draft[field] === item.id
                            ? 'bg-sky-500 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {item.name}
                      </button>
                    ))}
                    {items.length === 0 && (
                      <span className="text-xs text-slate-500">
                        Buy gear in the Starport Exchange!
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Forged Laser Sword Customization */}
          {draft.laserSwordForged && (
            <div className="hud-card space-y-4 border-purple-400/40 p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-white">
                  <Swords className="h-4 w-4 text-purple-400" />
                  Forged {theme.terminology.signatureWeapon}
                </h2>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-sky-300">
                  <input
                    type="checkbox"
                    checked={draft.equippedLaserSword}
                    onChange={(e) =>
                      setDraft({ ...draft, equippedLaserSword: e.target.checked })
                    }
                    className="h-4 w-4 accent-purple-500"
                  />
                  Wield in Portrait
                </label>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-slate-400">
                  Plasma Crystal Color
                </div>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(BLADE_COLORS) as BladeColorId[]).map((cid) => {
                    const col = theme.bladeColors?.[cid] || BLADE_COLORS[cid];
                    return (
                      <button
                        key={cid}
                        onClick={() => setDraft({ ...draft, laserSwordColor: cid })}
                        className={`inline-flex items-center gap-1.5 min-h-[44px] rounded-xl px-3.5 py-1.5 text-sm font-bold ${
                          draft.laserSwordColor === cid
                            ? 'bg-slate-700 text-white ring-2 ring-white'
                            : 'bg-slate-800/80 text-slate-300'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: col.glow }}
                        />
                        {col.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-slate-400">
                  Hilt Design
                </div>
                <div className="flex gap-2">
                  {(['classic', 'guardian', 'sleek'] as const).map((h) => (
                    <button
                      key={h}
                      onClick={() => setDraft({ ...draft, laserSwordHilt: h })}
                      className={`min-h-[44px] rounded-xl px-3.5 py-1.5 text-sm font-bold capitalize ${
                        draft.laserSwordHilt === h
                          ? 'bg-purple-500 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
