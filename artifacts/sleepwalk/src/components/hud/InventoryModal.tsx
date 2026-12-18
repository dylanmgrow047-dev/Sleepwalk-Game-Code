import { X } from 'lucide-react';
import { useGameStore } from '@/game/store';
import type { ItemCategory } from '@/game/types';

const GROUPS: [ItemCategory, string][] = [
  ['egg', 'Eggs'],
  ['puzzle', 'Puzzle Items'],
  ['key', 'Keys'],
  ['special', 'Special Items'],
];

export function InventoryModal() {
  const phase = useGameStore((s) => s.phase);
  const inventory = useGameStore((s) => s.inventory);
  const setPhase = useGameStore((s) => s.setPhase);
  const useItem = useGameStore((s) => s.useItem);
  if (phase !== 'inventory') return null;

  return (
    <div className="absolute inset-0 z-40 bg-[#0b0a0e]/80 backdrop-blur-sm grain flex items-center justify-center p-4 text-[#e9e1cf]">
      <div className="w-full max-w-3xl max-h-[85dvh] overflow-y-auto animate-fadeup" style={{ animationDuration: '.4s' }}>
        <div className="flex items-baseline justify-between border-b border-[#e9e1cf]/15 pb-4 mb-6">
          <div>
            <h2 className="font-display text-2xl tracking-[.3em]">WHAT YOU CARRY</h2>
            <p className="font-dream italic text-[#e9e1cf]/50 mt-1">Things the dream let you keep.</p>
          </div>
          <button data-testid="button-close-inventory" onClick={() => setPhase('playing')} className="flex items-center gap-2 font-hud text-[10px] tracking-[.3em] text-[#e9e1cf]/60 hover:text-[#d8b86a]">
            <kbd className="sw-kbd">Tab</kbd> CLOSE <X size={14} />
          </button>
        </div>

        {inventory.length === 0 ? (
          <div className="py-20 text-center">
            <div className="mx-auto w-16 h-16 border border-[#e9e1cf]/15 rotate-45 mb-8" />
            <p className="font-dream text-2xl text-[#e9e1cf]/60 italic">Your hands are empty.</p>
            <p className="font-hud text-[10px] tracking-[.3em] text-[#e9e1cf]/35 mt-3">THE MONASTERY HIDES ITS GIFTS IN PLAIN SIGHT</p>
          </div>
        ) : (
          <div className="space-y-8">
            {GROUPS.map(([cat, label]) => {
              const items = inventory.filter((i) => i.category === cat);
              if (!items.length) return null;
              return (
                <section key={cat}>
                  <h3 className="font-hud text-[10px] tracking-[.4em] text-[#d8b86a]/70 mb-3">{label.toUpperCase()}</h3>
                  <div className="divide-y divide-[#e9e1cf]/8">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-center gap-4 py-3" data-testid={`row-item-${item.id}`}>
                        <span className="w-3 h-3 rotate-45 shrink-0" style={{ background: item.color }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-3">
                            <span className="font-dream text-xl">{item.name}</span>
                            <span className="font-hud text-xs text-[#e9e1cf]/50">x{item.count}</span>
                          </div>
                          <p className="font-hud text-[11px] text-[#e9e1cf]/50 leading-relaxed mt-0.5">{item.description}</p>
                        </div>
                        {item.usable && (
                          <button data-testid={`button-use-${item.id}`} className="sw-btn !py-2 !px-4 !text-[10px]"
                            onClick={() => { setPhase('playing'); useItem(item.id); }}>
                            Use
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
