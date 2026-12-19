import { useState } from 'react';
import { useGameStore } from '@/game/store';
import { ControlsList } from './shared';

export function PauseOverlay() {
  const s = useGameStore();
  const [confirmReset, setConfirmReset] = useState(false);
  if (s.phase !== 'paused') return null;

  return (
    <div className="absolute inset-0 z-40 bg-[#0b0a0e]/85 backdrop-blur-sm grain flex items-center justify-center p-6 text-[#e9e1cf]">
      <div className="w-full max-w-lg animate-fadeup" style={{ animationDuration: '.4s' }}>
        <h2 className="font-display text-3xl tracking-[.35em]">PAUSED</h2>
        <p className="font-dream italic text-[#e9e1cf]/50 mt-1">Hold still. It cannot see you here.</p>

        <div className="mt-8 space-y-6 font-hud text-[11px]">
          <div className="flex items-center gap-4">
            <span className="w-28 tracking-[.25em] text-[#e9e1cf]/50">AUDIO</span>
            <button data-testid="button-toggle-mute" onClick={() => s.setMuted(!s.muted)} className="sw-kbd hover:border-[#d8b86a]">{s.muted ? 'MUTED' : 'ON'}</button>
            <input data-testid="input-volume" type="range" min={0} max={1} step={0.01} value={s.volume} onChange={(e) => s.setVolume(Number(e.target.value))} className="sw-range flex-1" />
            <span className="w-8 text-right">{Math.round(s.volume * 100)}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="w-28 tracking-[.25em] text-[#e9e1cf]/50">SENSITIVITY</span>
            <input data-testid="input-sensitivity" type="range" min={0.2} max={3} step={0.05} value={s.mouseSensitivity} onChange={(e) => s.setMouseSensitivity(Number(e.target.value))} className="sw-range flex-1" />
            <span className="w-8 text-right">{s.mouseSensitivity.toFixed(2)}</span>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#e9e1cf]/10"><ControlsList /></div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button data-testid="button-resume" className="sw-btn" onClick={() => s.setPhase('playing')}>Resume</button>
          {s.scene === 'dream1' && (
            <button data-testid="button-return-apartment" className="sw-btn sw-btn-ghost" onClick={() => s.returnToApartment('manual')}>Return to Apartment</button>
          )}
          <button data-testid="button-reset-save" className="sw-btn sw-btn-ghost sw-btn-danger"
            onClick={() => { if (confirmReset) { s.resetSave(); setConfirmReset(false); } else setConfirmReset(true); }}>
            {confirmReset ? 'Confirm Reset' : 'Reset Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
