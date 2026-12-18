import { useGameStore } from '@/game/store';
import { generateDream1, generateDream2 } from '@/game/proceduralGenerator';

export function DreamSelectModal() {
  const phase = useGameStore((s) => s.phase);
  const setPhase = useGameStore((s) => s.setPhase);
  const enterDream1 = useGameStore((s) => s.enterDream1);
  const enterDream2 = useGameStore((s) => s.enterDream2);

  if (phase !== 'dream_select') return null;

  return (
    <div className="absolute inset-0 z-50 bg-[#08070c]/88 backdrop-blur-sm flex items-center justify-center p-6 text-[#e9e1cf]">
      <div className="max-w-2xl w-full border border-[#e9e1cf]/15 bg-[#0f0e14]/95 p-8 md:p-10 animate-fadeup">
        <div className="font-hud text-[10px] tracking-[.4em] uppercase text-[#d8b86a]/70">
          APT 14B — CLOSE YOUR EYES
        </div>
        <h2 className="font-display text-3xl md:text-4xl tracking-[.18em] mt-2">
          CHOOSE YOUR DREAM
        </h2>
        <p className="font-dream italic text-lg text-[#e9e1cf]/65 mt-2">
          Where do you drift tonight?
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
          <button
            data-testid="button-dream-1"
            onClick={() => enterDream1(generateDream1())}
            className="text-left p-5 border border-[#e9e1cf]/15 bg-[#16141d]/80 hover:border-[#d8b86a]/70 hover:bg-[#1d1a26] transition-all group"
          >
            <div className="font-hud text-[10px] tracking-[.35em] text-[#d8b86a]/80">DREAM I</div>
            <div className="font-display text-xl tracking-[.12em] mt-1 group-hover:text-[#f5dfa0]">
              THE CLOUD MONASTERY
            </div>
            <p className="font-dream text-base text-[#e9e1cf]/60 mt-2 leading-snug">
              Alabaster arches floating above the clouds. Find 3 Dream Eggs and feed the 3 Mouths.
            </p>
          </button>

          <button
            data-testid="button-dream-2"
            onClick={() => enterDream2(generateDream2())}
            className="text-left p-5 border border-[#e9e1cf]/15 bg-[#141a1d]/80 hover:border-[#78d4c8]/75 hover:bg-[#192328] transition-all group"
          >
            <div className="font-hud text-[10px] tracking-[.35em] text-[#78d4c8]/85">DREAM II</div>
            <div className="font-display text-xl tracking-[.12em] mt-1 group-hover:text-[#a8ebe2]">
              THE SUNKEN ZEN GARDEN
            </div>
            <p className="font-dream text-base text-[#e9e1cf]/60 mt-2 leading-snug">
              A twilight Japanese Zen garden drowning into flooded ghostly ruins. Find 3 Dream Eggs and feed the 3 Floor Mouths.
            </p>
          </button>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            data-testid="button-cancel-sleep"
            onClick={() => setPhase('playing')}
            className="font-hud text-xs tracking-[.25em] uppercase text-[#e9e1cf]/55 hover:text-[#e9e1cf] transition-colors px-4 py-2"
          >
            Stay Awake (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
