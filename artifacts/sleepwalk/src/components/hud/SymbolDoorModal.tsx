import { useEffect, useState } from 'react';
import { useGameStore } from '@/game/store';
import { Rune } from './shared';

export function SymbolDoorModal() {
  const phase = useGameStore((s) => s.phase);
  const dream = useGameStore((s) => s.dream);
  const doorId = useGameStore((s) => s.activeSymbolDoorId);
  const discovered = useGameStore((s) => s.discoveredSymbols);
  const setPhase = useGameStore((s) => s.setPhase);
  const unlockDoor = useGameStore((s) => s.unlockDoor);
  const pushToast = useGameStore((s) => s.pushToast);
  const [sel, setSel] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);

  useEffect(() => { setSel([]); setWrong(false); }, [doorId, phase]);

  if (phase !== 'symbol_puzzle') return null;
  const code = dream?.doors.find((d) => d.id === doorId)?.symbolCode ?? [];

  const toggle = (i: number) => {
    setWrong(false);
    const next = sel.includes(i) ? sel.filter((x) => x !== i) : sel.length >= 3 ? sel : [...sel, i];
    setSel(next);
    if (next.length === 3 && doorId) {
      const ok = code.length === 3 && code.every((c) => next.includes(c));
      if (ok) {
        unlockDoor(doorId);
        pushToast('The Symbol Door unseals.', 'discovery');
      } else {
        setWrong(true);
      }
    }
  };

  return (
    <div className="absolute inset-0 z-40 bg-[#0b0a0e]/85 backdrop-blur-sm grain flex items-center justify-center p-4 text-[#e9e1cf]">
      <div className="text-center animate-fadeup" style={{ animationDuration: '.5s' }}>
        <h2 className="font-display text-2xl tracking-[.35em]">THE SYMBOL DOOR</h2>
        <p className="font-dream italic text-lg text-[#e9e1cf]/60 mt-2">Three marks were carved for it. Press them in.</p>
        <div className={`grid grid-cols-3 gap-3 mt-8 mx-auto w-fit ${wrong ? 'animate-terror' : ''}`}>
          {Array.from({ length: 9 }, (_, i) => {
            const on = sel.includes(i);
            const known = discovered.includes(i);
            return (
              <button key={i} data-testid={`button-rune-${i}`} onClick={() => toggle(i)}
                className="relative w-20 h-20 md:w-24 md:h-24 flex items-center justify-center border transition-colors"
                style={{
                  borderColor: wrong && on ? '#c4142a' : on ? '#d8b86a' : 'rgba(233,225,207,.15)',
                  background: on ? 'rgba(216,184,106,.12)' : 'rgba(11,10,14,.6)',
                  color: on ? '#f3dfa2' : 'rgba(233,225,207,.7)',
                }}>
                <Rune index={i} size={44} />
                {known && <span className="absolute inset-1.5 rounded-full border border-[#d8b86a]/45 pointer-events-none" />}
                <span className="absolute bottom-1 right-1.5 font-hud text-[9px] text-[#e9e1cf]/30">{i + 1}</span>
              </button>
            );
          })}
        </div>
        <div className="font-hud text-[10px] tracking-[.3em] mt-6 h-4" style={{ color: wrong ? '#c4142a' : 'rgba(233,225,207,.45)' }}>
          {wrong ? 'THE STONE DOES NOT ANSWER' : `${sel.length}/3 PRESSED · GOLD RING = SEEN IN THE DREAM (${discovered.length}/3)`}
        </div>
        <div className="flex justify-center gap-3 mt-6">
          <button data-testid="button-clear-runes" className="sw-btn sw-btn-ghost" onClick={() => { setSel([]); setWrong(false); }}>Clear</button>
          <button data-testid="button-cancel-symbol" className="sw-btn sw-btn-ghost" onClick={() => setPhase('playing')}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
