import { Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '@/game/store';
import { ControlsList, formatTime } from './shared';

export function TitleOverlay() {
  const phase = useGameStore((s) => s.phase);
  const save = useGameStore((s) => s.save);
  const muted = useGameStore((s) => s.muted);
  const setMuted = useGameStore((s) => s.setMuted);
  const setPhase = useGameStore((s) => s.setPhase);
  if (phase !== 'title') return null;
  const returning = save.runsAttempted > 0;

  return (
    <div className="absolute inset-0 z-40 grain flex flex-col justify-between p-6 md:p-12 text-[#e9e1cf]"
      style={{ background: 'radial-gradient(ellipse at 30% 50%, rgba(11,10,14,.35) 0%, rgba(11,10,14,.88) 70%, #0b0a0e 100%)' }}>
      <div className="flex justify-between items-start animate-fadeup">
        <span className="font-hud text-[10px] tracking-[.4em] text-[#e9e1cf]/50">APT 14B — NEW YORK — 3:12 AM</span>
        <button data-testid="button-mute" onClick={() => setMuted(!muted)} className="text-[#e9e1cf]/60 hover:text-[#d8b86a] transition-colors p-2" aria-label="Toggle mute">
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>

      <div className="max-w-3xl">
        <h1
          className="text-7xl md:text-9xl tracking-[.12em] text-[#f2ead8] animate-fadeup select-none"
          style={{
            fontFamily: "'Almendra Display', serif",
            textShadow: '0 6px 36px rgba(0,0,0,0.85), 0 0 28px rgba(216,184,106,0.22)',
            animationDelay: '.2s',
          }}
          data-testid="text-title"
        >
          SLEEPWALK
        </h1>
        <div className="mt-10 flex flex-wrap gap-4 animate-fadeup" style={{ animationDelay: '.5s' }}>
          <button data-testid="button-enter" className="sw-btn" onClick={() => setPhase('playing')}>
            {returning ? 'Continue' : 'Enter Apartment'}
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 animate-fadeup" style={{ animationDelay: '1s' }}>
        <div className="flex gap-10 font-hud">
          {[
            ['Runs Attempted', String(save.runsAttempted)],
            ['Dreams Escaped', String(save.dreamsCompleted)],
            ['Best Time', formatTime(save.bestTimeSec)],
          ].map(([l, v]) => (
            <div key={l}>
              <div className="text-[10px] tracking-[.3em] uppercase text-[#e9e1cf]/40">{l}</div>
              <div className="text-2xl text-[#e9e1cf] mt-1" data-testid={`stat-${l.toLowerCase().replace(/ /g, '-')}`}>{v}</div>
            </div>
          ))}
        </div>
        <ControlsList />
      </div>
    </div>
  );
}
