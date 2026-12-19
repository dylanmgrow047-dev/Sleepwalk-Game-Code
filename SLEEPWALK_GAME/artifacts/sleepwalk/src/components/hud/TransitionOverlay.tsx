import { useGameStore } from '@/game/store';
import { generateDream2 } from '@/game/proceduralGenerator';
import { formatTime } from './shared';

export function TransitionOverlay() {
  const phase = useGameStore((s) => s.phase);
  const text = useGameStore((s) => s.transitionText);
  const save = useGameStore((s) => s.save);
  const lastCompletedDream = useGameStore((s) => s.lastCompletedDream);
  const setPhase = useGameStore((s) => s.setPhase);
  const enterDream2 = useGameStore((s) => s.enterDream2);

  if (phase === 'transitioning') {
    return (
      <div className="absolute inset-0 z-50 bg-[#08070b] grain flex flex-col items-center justify-center text-[#e9e1cf]">
        <div className="w-px h-16 bg-gradient-to-b from-transparent to-[#d8b86a]/60 animate-fadeup" />
        <p className="font-dream italic text-[#e9e1cf]/50 mt-6 animate-fadeup" style={{ animationDelay: '.2s' }}>falling asleep</p>
        <h2 className="font-display text-2xl md:text-4xl tracking-[.3em] text-center mt-3 px-6 shimmer-gold animate-fadeup" style={{ animationDelay: '.5s' }} data-testid="text-transition">
          {text}
        </h2>
      </div>
    );
  }

  if (phase === 'waking_up') {
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center animate-terror" style={{ background: 'radial-gradient(ellipse at center, #5a040d 0%, #1a0205 85%)' }}>
        <div className="text-center">
          <div className="font-hud text-xs tracking-[.5em] text-[#ffb3b8]/70">TERROR 100%</div>
          <h2 className="font-display text-5xl md:text-7xl tracking-[.25em] text-[#f1d6d0] mt-4" data-testid="text-waking">WAKING UP...</h2>
        </div>
      </div>
    );
  }

  if (phase === 'dream_complete') {
    const isDream2 = lastCompletedDream === 2;
    return (
      <div className="absolute inset-0 z-50 bg-[#0b0a0e]/92 grain flex items-center justify-center p-6 text-[#e9e1cf]">
        <div className="max-w-xl w-full animate-fadeup">
          <p className="font-dream italic text-xl text-[#d8b86a]/80">
            {isDream2
              ? 'you stepped through the final wooden door — the nightmare breaks'
              : 'the wooden door closes behind you — deeper sleep beckons'}
          </p>
          <h2 className="font-display text-4xl md:text-5xl tracking-[.2em] mt-2">
            {isDream2 ? 'SLEEPWALK RUN COMPLETE' : 'DREAM I ESCAPED'}
          </h2>
          <div className="grid grid-cols-3 gap-6 mt-10 border-y border-[#e9e1cf]/12 py-6 font-hud">
            {[
              ['Best Time', formatTime(save.bestTimeSec)],
              ['Mouths Fed', '3 / 3'],
              ['Dreams Escaped', String(save.dreamsCompleted)],
            ].map(([l, v]) => (
              <div key={l}>
                <div className="text-[9px] tracking-[.3em] uppercase text-[#e9e1cf]/40">{l}</div>
                <div className="text-2xl mt-1">{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2 font-hud text-[11px] text-[#e9e1cf]/60">
            <div>Lifetime eggs fed — {save.totalEggsFed}</div>
            {save.unlockedCrownOfEyes && <div className="shimmer-gold">Crown of Eyes bound to you — Level {save.crownLevel}</div>}
            <div>The apartment has changed — check the Empty Room & Bedroom for unlocked items. (Stage {save.apartmentStage})</div>
          </div>
          <div className="mt-10 flex flex-wrap gap-4">
            {!isDream2 && (
              <button
                data-testid="button-enter-dream2"
                className="sw-btn"
                onClick={() => enterDream2(generateDream2(), true)}
              >
                Continue to Dream II (Keep Items)
              </button>
            )}
            <button data-testid="button-wake" className="sw-btn" onClick={() => setPhase('playing')}>
              Wake in Apartment
            </button>
          </div>
        </div>
      </div>
    );
  }
  return null;
}
