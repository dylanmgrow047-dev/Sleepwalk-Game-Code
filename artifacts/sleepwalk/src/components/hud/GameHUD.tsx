import { useEffect, useState } from 'react';
import { BOON_CATALOG, CURSE_CATALOG, useGameStore } from '@/game/store';
import { CastleMinimap } from './CastleMinimap';
import type { ItemId } from '@/game/types';
import { EggIcon, MouthIcon } from './shared';

const QUICK_ITEMS: ItemId[] = [
  'black_skull',
  'legged_fish',
  'golden_arrow',
  'glass_eye',
  'rusted_compass',
  'distraction_bell',
  'crown_of_eyes',
];

function useNow(active: boolean) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function terrorWord(t: number) {
  if (t >= 100) return 'Waking';
  if (t >= 75) return 'Nightmare';
  if (t >= 50) return 'Disturbed';
  if (t >= 25) return 'Uneasy';
  return 'Calm';
}

export function TerrorOverlays() {
  const terror = useGameStore((s) => s.terror);
  const flash = useGameStore((s) => s.jumpscareFlash);
  const fallFade = useGameStore((s) => s.fallFade);
  const invisibleUntil = useGameStore((s) => s.invisibleUntil);
  const now = useNow(invisibleUntil > 0);
  const invisible = now < invisibleUntil;
  const t = terror / 100;
  const vignette = 0.25 + t * 0.55;
  const crimson = Math.max(0, (t - 0.15) / 0.85);

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute inset-0" style={{ background: `radial-gradient(ellipse at center, transparent ${55 - t * 25}%, rgba(6,4,8,${vignette}) 100%)` }} />
      <div className={`absolute inset-0 ${terror >= 50 ? 'animate-terror' : ''}`} style={{
        opacity: crimson,
        transition: 'opacity .6s',
        background: `radial-gradient(ellipse at center, transparent ${60 - t * 30}%, rgba(140,8,20,${0.35 + t * 0.45}) 100%)`,
        boxShadow: `inset 0 0 ${80 + t * 140}px rgba(120,0,14,${t * 0.8})`,
      }} />
      {terror >= 100 && <div className="absolute inset-0 bg-[#7a0712]/60 mix-blend-multiply animate-terror" />}
      <div className="absolute inset-0 transition-opacity duration-700" style={{
        opacity: invisible ? 1 : 0,
        background: 'radial-gradient(ellipse at center, transparent 50%, rgba(160,130,200,.18) 80%, rgba(216,184,106,.35) 100%)',
        boxShadow: 'inset 0 0 0 2px rgba(216,184,106,.4), inset 0 0 120px rgba(150,120,200,.35)',
      }} />
      {invisible && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 font-hud text-[10px] tracking-[.4em] shimmer-gold">
          UNSEEN — {Math.ceil((invisibleUntil - now) / 1000)}s
        </div>
      )}
      <div className="absolute inset-0 bg-[#f3e6d8]" style={{ opacity: flash * 0.45 }} />
      <div className="absolute inset-0 bg-[#c0101c] mix-blend-multiply" style={{ opacity: flash * 0.55 }} />
      <div className="absolute inset-0 bg-[#050407]" style={{ opacity: fallFade }} />
    </div>
  );
}

export function GameHUD() {
  const s = useGameStore();
  const now = useNow(s.phase === 'playing');
  if (s.phase !== 'playing') return null;

  const inDream = s.scene === 'dream1' || s.scene === 'dream2';
  const inMeadow = s.scene === 'meadow';
  const isDream2 = s.scene === 'dream2';
  const prompt = s.interactPrompt;
  const eggsCarried = s.inventory.find((i) => i.id === 'egg')?.count ?? 0;
  const showTerror = inDream || s.terror > 0;
  const quick = QUICK_ITEMS.filter((id) => id !== 'crown_of_eyes' && id !== 'black_skull' && id !== 'legged_fish' && s.inventory.some((i) => i.id === id));
  const hasCrown = s.save.unlockedCrownOfEyes;
  const hasSkullCharm = s.save.equippedCharms.includes('charm_black_skull');
  const skullCd = s.blackSkullCooldownUntil > now ? Math.ceil((s.blackSkullCooldownUntil - now) / 1000) : 0;
  const hasFishCharm = s.save.equippedCharms.includes('charm_legged_fish');
  const fishCd = s.leggedFishCooldownUntil > now ? Math.ceil((s.leggedFishCooldownUntil - now) / 1000) : 0;
  const meadowLeft = inMeadow && s.meadowExpiresAt > now ? Math.ceil((s.meadowExpiresAt - now) / 1000) : 0;
  const crownCd = s.invisibilityCooldownUntil > now && s.invisibleUntil <= now ? Math.ceil((s.invisibilityCooldownUntil - now) / 1000) : 0;
  const crownActive = s.invisibleUntil > now;
  const tPct = Math.round(s.terror);
  const barColor = s.terror >= 75 ? '#c4142a' : s.terror >= 50 ? '#a8323a' : s.terror >= 25 ? '#b88a5a' : '#d8b86a';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 text-[#e9e1cf] font-hud select-none">
      {/* crosshair */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="rounded-full transition-transform duration-200" style={{
          width: 4, height: 4, background: prompt ? '#d8b86a' : 'rgba(233,225,207,.7)',
          transform: prompt ? 'scale(2.2)' : 'scale(1)',
          boxShadow: prompt ? '0 0 0 3px rgba(216,184,106,.18)' : 'none',
        }} />
        {prompt && (
          <div className="absolute top-6 flex flex-col items-center whitespace-nowrap animate-fadeup" style={{ animationDuration: '.3s' }} data-testid="text-interact-prompt">
            <div className="flex items-center gap-2 text-xs tracking-[.2em] uppercase">
              <kbd className="sw-kbd border-[#d8b86a]/60 text-[#d8b86a]">{prompt.keyHint ?? 'E'}</kbd>
              <span>{prompt.label}</span>
            </div>
            {prompt.sublabel && <div className="font-dream italic text-sm text-[#e9e1cf]/60 mt-1">{prompt.sublabel}</div>}
          </div>
        )}
      </div>

      {!s.pointerLocked && (
        <div className="absolute top-5 left-1/2 -translate-x-1/2 text-[10px] tracking-[.25em] uppercase text-[#e9e1cf]/55 animate-breathe px-4 py-2 bg-[#0b0a0e]/40 border border-[#e9e1cf]/10" data-testid="text-lock-hint">
          Click anywhere to lock mouse look • ESC to pause
        </div>
      )}

      {/* top-left */}
      <div className="absolute top-5 left-5 md:top-7 md:left-7">
        {inDream ? (
          <div className="space-y-3">
            <div className="font-display text-[10px] tracking-[.4em] text-[#d8b86a]/70">
              {isDream2 ? 'DREAM II — SUNKEN ZEN GARDEN' : 'DREAM I — CLOUD MONASTERY'}
            </div>
            <div className="flex items-center gap-3" data-testid="status-eggs">
              <span className="text-[9px] tracking-[.3em] text-[#e9e1cf]/40 w-14">EGGS</span>
              {[0, 1, 2].map((i) => <EggIcon key={i} filled={i < s.eggsFed + eggsCarried} />)}
              <span className="text-[10px] text-[#e9e1cf]/50">{eggsCarried} held</span>
            </div>
            <div className="flex items-center gap-3" data-testid="status-mouths">
              <span className="text-[9px] tracking-[.3em] text-[#e9e1cf]/40 w-14">MOUTHS</span>
              {[0, 1, 2].map((i) => <MouthIcon key={i} fed={i < s.eggsFed} />)}
              <span className="text-[10px] text-[#e9e1cf]/50">{s.eggsFed}/3</span>
            </div>
            {s.exitUnlocked && (
              <div className="font-display text-xs tracking-[.35em] shimmer-gold pt-1" data-testid="status-exit">
                WOODEN EXIT UNLOCKED
              </div>
            )}
            {(s.activeBoons.length > 0 || s.activeCurses.length > 0) && (
              <div className="flex flex-wrap gap-1.5 pt-1.5 max-w-[260px]">
                {s.activeBoons.map((bid) => (
                  <span
                    key={bid}
                    className="px-1.5 py-0.5 text-[9px] tracking-[.15em] uppercase bg-[#2a2210]/85 border border-[#f5d47a]/50 text-[#f5d47a]"
                    title={BOON_CATALOG[bid].description}
                  >
                    ✦ {BOON_CATALOG[bid].name}
                  </span>
                ))}
                {s.activeCurses.map((cid) => (
                  <span
                    key={cid}
                    className="px-1.5 py-0.5 text-[9px] tracking-[.15em] uppercase bg-[#2a0c12]/85 border border-[#e05262]/60 text-[#ff8b96]"
                    title={CURSE_CATALOG[cid].description}
                  >
                    ☠ {CURSE_CATALOG[cid].name}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : inMeadow ? (
          <div className="space-y-1.5">
            <div className="font-display text-xs tracking-[.35em] text-[#f0d47d]">THE DREAM MEADOW</div>
            <div className="font-hud text-xs tracking-[.25em] text-[#e9e1cf]/85">
              BANKED DREAM EGGS: <span className="text-[#f5d47a]">{s.save.eggCurrency}</span>
            </div>
            <div className="font-dream italic text-sm text-[#e9e1cf]/70">
              {s.meadowNextScene === 'dream2'
                ? `Entering Dream II in ${meadowLeft}s — buy upgrades or step through the Archway.`
                : `Waking in ${meadowLeft}s — inspect paintings to buy permanent upgrades.`}
            </div>
          </div>
        ) : (
          <div>
            <div className="text-[10px] tracking-[.4em] text-[#e9e1cf]/55">APT 14B — NEW YORK</div>
            <div className="font-dream italic text-base text-[#e9e1cf]/55 mt-1">
              {s.save.ownedCharms.length > 0
                ? `Your closet is open (${s.save.equippedCharms.length}/3 charms equipped) · ${s.save.eggCurrency} Eggs banked.`
                : s.save.runsAttempted > 0
                  ? `You're still tired. (${s.save.eggCurrency} Dream Eggs banked)`
                  : "You're feeling tired... you should rest."}
            </div>
          </div>
        )}
      </div>

      {/* terror */}
      {showTerror && (
        <div className="absolute bottom-6 left-5 md:left-7 w-48" data-testid="status-terror">
          <div className="flex justify-between items-baseline mb-2">
            <span className="text-[9px] tracking-[.4em] text-[#e9e1cf]/45">TERROR</span>
            <span className="text-sm tabular-nums" style={{ color: barColor }}>{tPct}%</span>
          </div>
          <div className="h-[2px] bg-[#e9e1cf]/10 relative overflow-hidden">
            <div className={`absolute inset-y-0 left-0 origin-left w-full ${s.terror >= 50 ? 'animate-vein' : ''}`} style={{
              transform: `scaleX(${s.terror / 100})`, background: barColor, transition: 'transform .3s, background .6s',
            }} />
          </div>
          <div className="font-dream italic text-sm mt-1.5" style={{ color: barColor }}>{terrorWord(s.terror)}</div>
        </div>
      )}

      {/* quick bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-end gap-2">
        {quick.map((id, idx) => {
          const item = s.inventory.find((i) => i.id === id)!;
          return (
            <button key={id} data-testid={`button-quick-${id}`} onClick={() => s.useItem(id)}
              className="pointer-events-auto group flex flex-col items-center gap-1 px-3 py-2 bg-[#0b0a0e]/50 border border-[#e9e1cf]/12 hover:border-[#d8b86a]/60 transition-colors">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rotate-45" style={{ background: item.color }} />
                <span className="text-[10px] tracking-wider uppercase">{item.name}</span>
                {item.count > 1 && <span className="text-[10px] text-[#e9e1cf]/50">x{item.count}</span>}
              </div>
              <kbd className="sw-kbd text-[9px]">{idx + 1}</kbd>
            </button>
          );
        })}
        {hasCrown && inDream && (
          <button data-testid="button-crown" onClick={() => s.activateCrownOfEyes()}
            className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-2 bg-[#0b0a0e]/50 border transition-colors"
            style={{ borderColor: crownActive ? 'rgba(216,184,106,.8)' : 'rgba(233,225,207,.12)' }}>
            <span className={`text-[10px] tracking-wider uppercase ${crownActive ? 'shimmer-gold' : ''}`}>
              Crown Lv.{s.save.crownLevel} {crownActive ? '· active' : crownCd ? `· ${crownCd}s` : '· ready'}
            </span>
            <kbd className="sw-kbd text-[9px]">X</kbd>
          </button>
        )}
        {hasSkullCharm && inDream && (
          <button data-testid="button-skull-charm" onClick={() => s.activateBlackSkullCharm()}
            className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-2 bg-[#0b0a0e]/50 border border-[#e04f5f]/40 hover:border-[#e04f5f] transition-colors">
            <span className="text-[10px] tracking-wider uppercase text-[#f09ca5]">
              Black Skull {skullCd ? `· ${skullCd}s` : '· ready'}
            </span>
            <kbd className="sw-kbd text-[9px]">Q</kbd>
          </button>
        )}
        {hasFishCharm && inDream && (
          <button data-testid="button-fish-charm" onClick={() => s.activateLeggedFishCharm()}
            className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-2 bg-[#0b0a0e]/50 border border-[#7ae3f5]/40 hover:border-[#7ae3f5] transition-colors">
            <span className="text-[10px] tracking-wider uppercase text-[#9cecf8]">
              Legged Fish {fishCd ? `· ${fishCd}s` : '· ready'}
            </span>
            <kbd className="sw-kbd text-[9px]">F</kbd>
          </button>
        )}
        <button data-testid="button-open-inventory" onClick={() => s.setPhase('inventory')}
          className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-2 text-[#e9e1cf]/50 hover:text-[#e9e1cf] transition-colors">
          <span className="text-[10px] tracking-wider uppercase">Inventory</span>
          <kbd className="sw-kbd text-[9px]">Tab</kbd>
        </button>
      </div>

      {/* top-right: Multi-level Castle Mini-Map + Toasts */}
      <div className="absolute top-5 right-5 md:top-7 md:right-7 flex flex-col items-end gap-2.5 max-w-xs">
        {inDream && <CastleMinimap />}
        {s.toasts.map((t) => {
          const c = t.tone === 'danger' ? '#c4142a' : t.tone === 'warning' ? '#c58a4a' : t.tone === 'discovery' ? '#d8b86a' : 'rgba(233,225,207,.35)';
          return (
            <div key={t.id} className="animate-fadeup bg-[#0b0a0e]/65 px-4 py-2.5 border-r-2 font-dream text-[15px] leading-snug text-right" style={{ borderColor: c, animationDuration: '.4s' }} data-testid={`toast-${t.id}`}>
              {t.text}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { QUICK_ITEMS };
