import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '@/game/store';
import { playerLivePos } from '@/game/PlayerController';
import { FLOOR_HEIGHT, GRID_UNIT } from '@/game/castleGenerator';

/**
 * Live Multi-Level Gothic Castle Mini-Map in the corner of the Dream HUD.
 * Displays every room at its true multi-cell grid size (6x6 cathedrals, 9x3 naves, 4x1 corridors, etc.),
 * highlights the player's current floor (F1 / F2), softly ghosts the other floor, and marks objectives & spiral stairs.
 */
export function CastleMinimap() {
  const dream = useGameStore((s) => s.dream);
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0, z: 0 });
  const [exploredIds, setExploredIds] = useState<Set<string>>(() => new Set());

  // Reset explored rooms whenever a fresh Dream run starts (start room begins explored)
  useEffect(() => {
    if (!dream) {
      setExploredIds(new Set());
      return;
    }
    const start = dream.rooms.find((r) => r.type === 'start');
    setExploredIds(new Set(start ? [start.id] : []));
  }, [dream?.seed]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const px = playerLivePos.x;
      const py = playerLivePos.y;
      const pz = playerLivePos.z;
      setPlayerPos({ x: px, y: py, z: pz });

      if (dream) {
        const hit = dream.rooms.find((r) => {
          const minX = r.gridX * GRID_UNIT;
          const maxX = minX + (r.spanX ?? 1) * GRID_UNIT;
          const minZ = r.gridZ * GRID_UNIT;
          const maxZ = minZ + (r.spanZ ?? 1) * GRID_UNIT;
          const minY = r.elevation - 1.5;
          const maxY = r.elevation + (r.spanY ?? 1) * FLOOR_HEIGHT + 1.5;
          return px >= minX && px <= maxX && pz >= minZ && pz <= maxZ && py >= minY && py <= maxY;
        });
        if (hit) {
          setExploredIds((prev) => {
            if (prev.has(hit.id)) return prev;
            const next = new Set(prev);
            next.add(hit.id);
            return next;
          });
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [dream]);

  const bounds = useMemo(() => {
    if (!dream || dream.rooms.length === 0) {
      return { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const r of dream.rooms) {
      const sx = r.spanX ?? 1;
      const sz = r.spanZ ?? 1;
      minX = Math.min(minX, r.gridX);
      maxX = Math.max(maxX, r.gridX + sx);
      minZ = Math.min(minZ, r.gridZ);
      maxZ = Math.max(maxZ, r.gridZ + sz);
    }
    return { minX: minX - 1, maxX: maxX + 1, minZ: minZ - 1, maxZ: maxZ + 1 };
  }, [dream]);

  if (!dream || dream.rooms.length === 0) return null;

  const currentFloor = playerPos.y >= FLOOR_HEIGHT * 0.65 ? 1 : 0;
  const spanW = Math.max(1, bounds.maxX - bounds.minX);
  const spanH = Math.max(1, bounds.maxZ - bounds.minZ);
  const mapW = 196;
  const mapH = 164;
  const scale = Math.min((mapW - 14) / spanW, (mapH - 14) / spanH);
  const offX = (mapW - spanW * scale) / 2;
  const offZ = (mapH - spanH * scale) / 2;

  const toMapX = (gx: number) => offX + (gx - bounds.minX) * scale;
  const toMapZ = (gz: number) => offZ + (gz - bounds.minZ) * scale;

  const px = toMapX(playerPos.x / GRID_UNIT);
  const pz = toMapZ(playerPos.z / GRID_UNIT);

  // Identify the room the player is currently standing in
  const currentRoom = dream.rooms.find((r) => {
    const minX = r.gridX * GRID_UNIT;
    const maxX = minX + (r.spanX ?? 1) * GRID_UNIT;
    const minZ = r.gridZ * GRID_UNIT;
    const maxZ = minZ + (r.spanZ ?? 1) * GRID_UNIT;
    return playerPos.x >= minX && playerPos.x <= maxX && playerPos.z >= minZ && playerPos.z <= maxZ;
  });

  const roomLabel =
    currentRoom?.type === 'start'
      ? 'STARTING COURTYARD'
      : (currentRoom?.variant ?? currentRoom?.type ?? 'castle').replace(/_/g, ' ').toUpperCase();

  return (
    <div
      className="bg-[#0b0a0f]/75 border border-[#d8b86a]/25 backdrop-blur-xs p-2.5 w-[218px]"
      data-testid="castle-minimap"
    >
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="font-display text-[9px] tracking-[.28em] text-[#d8b86a]/85 truncate max-w-[138px]">
          {roomLabel}
        </span>
        <span className="font-hud text-[9px] tracking-[.2em] text-[#e9e1cf]/70">
          {currentFloor === 1 ? 'UPPER F2' : 'MAIN F1'}
        </span>
      </div>

      <svg width={mapW} height={mapH} className="block mx-auto bg-[#07060a]/80 border border-[#e9e1cf]/10">
        {/* 1. Ghost explored rooms on the OTHER floor */}
        {dream.rooms.map((r) => {
          if (!exploredIds.has(r.id)) return null;
          const gy = r.gridY ?? 0;
          const sy = r.spanY ?? 1;
          const onCurrent = currentFloor >= gy && currentFloor < gy + sy;
          if (onCurrent) return null;
          const rx = toMapX(r.gridX);
          const rz = toMapZ(r.gridZ);
          const rw = (r.spanX ?? 1) * scale;
          const rh = (r.spanZ ?? 1) * scale;
          return (
            <rect
              key={`ghost_${r.id}`}
              x={rx + 0.5}
              y={rz + 0.5}
              width={Math.max(2, rw - 1)}
              height={Math.max(2, rh - 1)}
              fill="rgba(160, 150, 175, 0.08)"
              stroke="rgba(160, 150, 175, 0.18)"
              strokeDasharray="2 2"
              strokeWidth={0.8}
            />
          );
        })}

        {/* 2. Explored rooms on the CURRENT floor (drawn at exact multi-cell footprints!) */}
        {dream.rooms.map((r) => {
          if (!exploredIds.has(r.id)) return null;
          const gy = r.gridY ?? 0;
          const sy = r.spanY ?? 1;
          const onCurrent = currentFloor >= gy && currentFloor < gy + sy;
          if (!onCurrent) return null;

          const rx = toMapX(r.gridX);
          const rz = toMapZ(r.gridZ);
          const rw = (r.spanX ?? 1) * scale;
          const rh = (r.spanZ ?? 1) * scale;
          const isHere = currentRoom?.id === r.id;

          let fill = 'rgba(210, 198, 178, 0.18)';
          let stroke = 'rgba(216, 184, 106, 0.45)';
          if (r.type === 'start') {
            fill = 'rgba(110, 175, 240, 0.28)';
            stroke = '#7cc4ff';
          } else if (r.type === 'egg_room') {
            fill = 'rgba(245, 208, 100, 0.26)';
            stroke = '#f5d47a';
          } else if (r.type === 'mouth_room') {
            fill = 'rgba(185, 52, 68, 0.26)';
            stroke = '#d95466';
          } else if (r.type === 'exit_room') {
            fill = 'rgba(110, 210, 155, 0.26)';
            stroke = '#7ee0a8';
          } else if (r.isCloud) {
            fill = 'rgba(170, 205, 240, 0.22)';
            stroke = '#9cc6f0';
          } else if (r.variant === 'spiral_tower') {
            fill = 'rgba(175, 145, 220, 0.28)';
            stroke = '#c8a8f5';
          }

          return (
            <g key={r.id}>
              <rect
                x={rx + 0.6}
                y={rz + 0.6}
                width={Math.max(2, rw - 1.2)}
                height={Math.max(2, rh - 1.2)}
                fill={fill}
                stroke={isHere ? '#fff3cf' : stroke}
                strokeWidth={isHere ? 1.5 : 0.9}
              />
              {/* Spiral tower / 2-story vertical indicator */}
              {(r.variant === 'spiral_tower' || sy === 2) && (
                <circle
                  cx={rx + rw / 2}
                  cy={rz + rh / 2}
                  r={Math.min(3.2, Math.min(rw, rh) * 0.22)}
                  fill="none"
                  stroke={r.variant === 'spiral_tower' ? '#d9bcff' : 'rgba(245, 212, 122, 0.55)'}
                  strokeWidth={0.9}
                />
              )}
            </g>
          );
        })}

        {/* 3. Active Portals belonging to explored rooms on current floor */}
        {dream.rooms.map((r) =>
          !exploredIds.has(r.id)
            ? null
            : (r.portals ?? []).map((p, idx) => {
                const pFloor = (r.gridY ?? 0) + p.floorOffset;
                if (pFloor !== currentFloor) return null;
                const wx = toMapX(p.worldX / GRID_UNIT);
                const wz = toMapZ(p.worldZ / GRID_UNIT);
                return (
                  <circle
                    key={`${r.id}_p_${idx}`}
                    cx={wx}
                    cy={wz}
                    r={1.4}
                    fill={p.isCrouch ? '#f59e56' : '#f0e2c2'}
                  />
                );
              }),
        )}

        {/* 4. Live Player Marker */}
        <circle cx={px} cy={pz} r={3.2} fill="#ffffff" stroke="#d8b86a" strokeWidth={1.2} />
      </svg>

      <div className="flex items-center justify-between mt-1.5 px-0.5 text-[8px] tracking-[.15em] text-[#e9e1cf]/50">
        <span className="text-[#7cc4ff]">■ START</span>
        <span className="text-[#f5d47a]">■ EGG</span>
        <span className="text-[#d95466]">■ MOUTH</span>
        <span className="text-[#c8a8f5]">○ STAIRS</span>
      </div>
    </div>
  );
}
