import type { ReactElement } from 'react';
export const CONTROLS: [string, string][] = [
  ['WASD', 'Move'],
  ['Mouse', 'Look'],
  ['Shift', 'Run'],
  ['C', 'Crouch'],
  ['Space', 'Jump'],
  ['E', 'Interact'],
  ['X', 'Crown of Eyes'],
  ['Tab', 'Inventory'],
  ['Esc', 'Pause'],
];

export function ControlsList({ className = '' }: { className?: string }) {
  return (
    <div className={`grid grid-cols-3 gap-x-6 gap-y-2 font-hud text-[11px] ${className}`}>
      {CONTROLS.map(([k, v]) => (
        <div key={k} className="flex items-center gap-2 text-[#e9e1cf]/60">
          <kbd className="sw-kbd">{k}</kbd>
          <span className="uppercase tracking-wider">{v}</span>
        </div>
      ))}
    </div>
  );
}

export function formatTime(sec: number | null) {
  if (sec === null) return '--:--';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function EggIcon({ filled, size = 16 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size * 0.8} height={size} viewBox="0 0 16 20">
      <path d="M8 1C4 1 1.5 7 1.5 12a6.5 6.5 0 0013 0C14.5 7 12 1 8 1z" fill={filled ? '#f1e8d2' : 'none'} stroke={filled ? '#f1e8d2' : 'rgba(233,225,207,.35)'} strokeWidth="1.2" />
    </svg>
  );
}

export function MouthIcon({ fed, size = 18 }: { fed: boolean; size?: number }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 20 14">
      <path d="M1 7 Q10 -1 19 7 Q10 15 1 7z" fill={fed ? 'rgba(216,184,106,.85)' : 'none'} stroke={fed ? '#d8b86a' : 'rgba(233,225,207,.35)'} strokeWidth="1.2" />
      {!fed && <path d="M4 7 L16 7" stroke="rgba(233,225,207,.35)" strokeWidth="1" />}
    </svg>
  );
}

export function Rune({ index, size = 48, color = 'currentColor' }: { index: number; size?: number; color?: string }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const shapes: ReactElement[] = [
    <g key={0}><path d="M24 6 L42 38 L6 38 Z" {...p} /><path d="M10 28 L38 28" {...p} /></g>,
    <g key={1}><path d="M24 42 L42 10 L6 10 Z" {...p} /><circle cx="24" cy="20" r="4" {...p} /></g>,
    <g key={2}><circle cx="24" cy="24" r="16" {...p} /><circle cx="24" cy="24" r="3" {...p} /><path d="M24 4 L24 12 M24 36 L24 44" {...p} /></g>,
    <g key={3}><path d="M24 4 L24 44 M12 16 L36 16" {...p} /><circle cx="24" cy="30" r="8" {...p} /></g>,
    <g key={4}><path d="M14 8 A16 16 0 1 0 14 40 A12 12 0 1 1 14 8z" {...p} /><path d="M32 24 L42 24" {...p} /></g>,
    <g key={5}><path d="M24 6 L40 24 L24 42 L8 24 Z" {...p} /><path d="M24 6 L24 42" {...p} /></g>,
    <g key={6}><path d="M6 24 Q24 6 42 24 Q24 42 6 24z" {...p} /><circle cx="24" cy="24" r="5" {...p} /></g>,
    <g key={7}><path d="M8 40 L24 8 L40 40" {...p} /><path d="M14 28 L34 28 M18 36 L30 36" {...p} /></g>,
    <g key={8}><path d="M24 6 L24 42 M8 14 L40 34 M40 14 L8 34" {...p} /><circle cx="24" cy="24" r="18" {...p} strokeDasharray="3 5" /></g>,
  ];
  return <svg width={size} height={size} viewBox="0 0 48 48">{shapes[index % 9]}</svg>;
}
