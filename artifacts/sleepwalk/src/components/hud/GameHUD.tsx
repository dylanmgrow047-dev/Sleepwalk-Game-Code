import { useEffect, useState } from 'react';
import { useGameStore } from '@/game/store';
import type { EntityType, ItemId } from '@/game/types';
import { EggIcon, MouthIcon } from './shared';

function JumpscareVisage({ entity }: { entity: EntityType }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#090306]/85 animate-terror">
      {entity === 'eye_spider' && (
        <svg viewBox="0 0 320 220" className="w-[75vw] max-w-[680px] drop-shadow-[0_0_55px_rgba(220,20,36,0.9)]">
          <ellipse cx="160" cy="110" rx="135" ry="78" fill="#f0e4d8" stroke="#4a0910" strokeWidth="6" />
          <circle cx="160" cy="110" r="54" fill="#a81420" />
          <circle cx="160" cy="110" r="26" fill="#070408" />
          <circle cx="146" cy="96" r="8" fill="#fff5eb" opacity="0.85" />
          <path d="M25 110 Q90 35 160 32 Q230 35 295 110" fill="none" stroke="#1b060a" strokeWidth="7" />
          <path d="M25 110 Q90 185 160 188 Q230 185 295 110" fill="none" stroke="#1b060a" strokeWidth="7" />
        </svg>
      )}
      {entity === 'stone_statue' && (
        <svg viewBox="0 0 240 280" className="w-[55vw] max-w-[460px] drop-shadow-[0_0_45px_rgba(230,220,205,0.65)]">
          <ellipse cx="120" cy="135" rx="88" ry="118" fill="#b8b2a6" stroke="#36322d" strokeWidth="5" />
          <path d="M85 45 L110 95 L98 135 M155 55 L138 110 L165 155" stroke="#24201c" strokeWidth="4" fill="none" />
          <ellipse cx="86" cy="110" rx="20" ry="12" fill="#0a080c" />
          <ellipse cx="154" cy="110" rx="20" ry="12" fill="#0a080c" />
          <circle cx="86" cy="110" r="4" fill="#fff4e0" />
          <circle cx="154" cy="110" r="4" fill="#fff4e0" />
          <ellipse cx="120" cy="190" rx="34" ry="44" fill="#080509" />
        </svg>
      )}
      {entity === 'black_slug' && (
        <svg viewBox="0 0 280 240" className="w-[65vw] max-w-[540px] drop-shadow-[0_0_50px_rgba(120,10,45,0.9)]">
          <ellipse cx="140" cy="120" rx="115" ry="95" fill="#0d0912" stroke="#4f1229" strokeWidth="6" />
          <ellipse cx="140" cy="128" rx="68" ry="52" fill="#030205" />
          <path d="M84 102 L98 132 L112 96 L128 134 L142 94 L158 134 L172 96 L186 132 L198 102" fill="none" stroke="#d8c8be" strokeWidth="5" />
        </svg>
      )}
      {(entity === 'cloud_man' || entity === 'hollow_monk') && (
        <svg viewBox="0 0 240 280" className="w-[55vw] max-w-[460px] drop-shadow-[0_0_55px_rgba(220,230,245,0.45)]">
          <path d="M40 270 Q35 60 120 25 Q205 60 200 270 Z" fill={entity === 'cloud_man' ? '#cfd8e6' : '#141016'} opacity="0.92" />
          <ellipse cx="90" cy="125" rx="16" ry="22" fill="#050408" />
          <ellipse cx="150" cy="125" rx="16" ry="22" fill="#050408" />
          <ellipse cx="120" cy="195" rx="22" ry="34" fill="#050408" />
        </svg>
      )}
    </div>
  );
}

const QUICK_ITEMS: ItemId[] = ['black_skull', 'legged_fish', 'golden_arrow', 'crown_of_eyes'];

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
  const activeJumpscareEntity = useGameStore((s) => s.activeJumpscareEntity);
  const activeJumpscareUntil = useGameStore((s) => s.activeJumpscareUntil);
  const fallFade = useGameStore((s) => s.fallFade);
  const invisibleUntil = useGameStore((s) => s.invisibleUntil);
  const now = useNow(invisibleUntil > 0 || activeJumpscareUntil > 0);
  const invisible = now < invisibleUntil;
  const showJumpscare = !!activeJumpscareEntity && now < activeJumpscareUntil;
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
      {showJumpscare && activeJumpscareEntity && <JumpscareVisage entity={activeJumpscareEntity} />}
      <div className="absolute inset-0 bg-[#f3e6d8]" style={{ opacity: flash * 0.55 }} />
      <div className="absolute inset-0 bg-[#c0101c] mix-blend-multiply" style={{ opacity: flash * 0.5 }} />
      <div className="absolute inset-0 bg-[#050407]" style={{ opacity: fallFade }} />
    </div>
  );
}

export function GameHUD() {
  const s = useGameStore();
  const now = useNow(s.phase === 'playing');
  if (s.phase !== 'playing') return null;

  const inDream = s.scene === 'dream1';
  const prompt = s.interactPrompt;
  const eggsCarried = s.inventory.find((i) => i.id === 'egg')?.count ?? 0;
  const showTerror = inDream || s.terror > 0;
  const quick = QUICK_ITEMS.filter((id) => id !== 'crown_of_eyes' && s.inventory.some((i) => i.id === id));
  const hasCrown = s.inventory.some((i) => i.id === 'crown_of_eyes') || s.save.unlockedCrownOfEyes;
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
            <div className="font-display text-[10px] tracking-[.4em] text-[#d8b86a]/70">DREAM I — CLOUD MONASTERY</div>
            <div className="flex items-center gap-3" data-testid="status-eggs">
              <span className="text-[9px] tracking-[.3em] text-[#e9e1cf]/40 w-12">EGGS</span>
              {[0, 1, 2].map((i) => <EggIcon key={i} filled={i < s.eggsFed + eggsCarried} />)}
              <span className="text-[10px] text-[#e9e1cf]/50">{eggsCarried} held</span>
            </div>
            <div className="flex items-center gap-3" data-testid="status-mouths">
              <span className="text-[9px] tracking-[.3em] text-[#e9e1cf]/40 w-12">MOUTHS</span>
              {[0, 1, 2].map((i) => <MouthIcon key={i} fed={i < s.eggsFed} />)}
              <span className="text-[10px] text-[#e9e1cf]/50">{s.eggsFed}/3</span>
            </div>
            {s.exitUnlocked && <div className="font-display text-xs tracking-[.35em] shimmer-gold pt-1" data-testid="status-exit">WOODEN EXIT UNLOCKED</div>}
          </div>
        ) : (
          <div>
            <div className="text-[10px] tracking-[.4em] text-[#e9e1cf]/55">APT 14B — NEW YORK</div>
            <div className="font-dream italic text-base text-[#e9e1cf]/50 mt-1">Look around. When you are ready, lie down in the bed.</div>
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
        {hasCrown && (
          <button data-testid="button-crown" onClick={() => s.activateCrownOfEyes()}
            className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-2 bg-[#0b0a0e]/50 border transition-colors"
            style={{ borderColor: crownActive ? 'rgba(216,184,106,.8)' : 'rgba(233,225,207,.12)' }}>
            <span className={`text-[10px] tracking-wider uppercase ${crownActive ? 'shimmer-gold' : ''}`}>
              Crown of Eyes {crownActive ? '· active' : crownCd ? `· ${crownCd}s` : '· ready'}
            </span>
            <kbd className="sw-kbd text-[9px]">X</kbd>
          </button>
        )}
        <button data-testid="button-open-inventory" onClick={() => s.setPhase('inventory')}
          className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-2 text-[#e9e1cf]/50 hover:text-[#e9e1cf] transition-colors">
          <span className="text-[10px] tracking-wider uppercase">Inventory</span>
          <kbd className="sw-kbd text-[9px]">Tab</kbd>
        </button>
      </div>

      {/* toasts */}
      <div className="absolute top-5 right-5 md:top-7 md:right-7 flex flex-col items-end gap-2 max-w-xs">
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
