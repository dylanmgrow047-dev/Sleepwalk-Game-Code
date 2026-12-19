import { RawGlbScene } from './CustomModels';

export type WallBayKind = 'solid' | 'portal' | 'window' | 'parapet';

const WALL_WIDTH = 8;
const WALL_HEIGHT = 6.8;
const DOOR_WIDTH = 4.2;
const WINDOW_WIDTH = 2.4;
const WINDOW_SILL = 1.9;
const WINDOW_TOP = 5.95;
const PARAPET_HEIGHT = 1.16;
const WALL_MATERIAL_COLORS = ['#888078', '#2c2730', '#9c9284'];
const ARCHWAY_MATERIAL_COLORS = ['#9c9284', '#2c2730'];
const ROOM_FLOOR_MATERIAL_COLORS = ['#d8d0c2', '#888078', '#6e1f28', '#c9a355'];
const CISTERN_MATERIAL_COLORS = ['#d8d0c2', '#888078', '#2c2730', '#173f4a'];

export function CloudViaductIsland({ position }: { position: [number, number, number] }) {
  return <RawGlbScene relativePath="models/castle_cloud_viaduct.glb" position={position} />;
}

export function GothicWallBay({
  kind,
  position,
  rotationY = 0,
  crouch = false,
}: {
  kind: WallBayKind;
  position: [number, number, number];
  rotationY?: number;
  crouch?: boolean;
}) {
  if (kind === 'solid') {
    return (
      <group position={position} rotation={[0, rotationY, 0]}>
        <RawGlbScene
          relativePath="models/castle_wall_segment.glb"
          position={[0, WALL_HEIGHT / 2, 0]}
          materialColors={WALL_MATERIAL_COLORS}
        />
      </group>
    );
  }

  if (kind === 'parapet') {
    return (
      <group position={position} rotation={[0, rotationY, 0]}>
        <RawGlbScene
          relativePath="models/castle_wall_segment.glb"
          position={[0, PARAPET_HEIGHT / 2, 0]}
          scale={[1, PARAPET_HEIGHT / WALL_HEIGHT, 1]}
          materialColors={WALL_MATERIAL_COLORS}
        />
      </group>
    );
  }

  if (kind === 'portal') {
    const sideWidth = (WALL_WIDTH - DOOR_WIDTH) / 2;
    const sideOffset = (WALL_WIDTH + DOOR_WIDTH) / 4;
    const sideScale: [number, number, number] = [sideWidth / WALL_WIDTH, 1, 1];
    return (
      <group position={position} rotation={[0, rotationY, 0]}>
        <RawGlbScene
          relativePath="models/castle_wall_segment.glb"
          position={[-sideOffset, WALL_HEIGHT / 2, 0]}
          scale={sideScale}
          materialColors={WALL_MATERIAL_COLORS}
        />
        <RawGlbScene
          relativePath="models/castle_wall_segment.glb"
          position={[sideOffset, WALL_HEIGHT / 2, 0]}
          scale={sideScale}
          materialColors={WALL_MATERIAL_COLORS}
        />
        <RawGlbScene
          relativePath="models/castle_wall_segment.glb"
          position={[0, (WALL_HEIGHT + 4.4) / 2, 0]}
          scale={[DOOR_WIDTH / WALL_WIDTH, (WALL_HEIGHT - 4.4) / WALL_HEIGHT, 1]}
          materialColors={WALL_MATERIAL_COLORS}
        />
        <RawGlbScene
          relativePath="models/castle_archway.glb"
          position={[0, 2.2, 0]}
          materialColors={ARCHWAY_MATERIAL_COLORS}
        />
        {crouch && (
          <RawGlbScene
            relativePath="models/castle_dungeon_bars.glb"
            position={[0, 1.35 + (WALL_HEIGHT - 1.35) / 2, 0]}
            scale={[DOOR_WIDTH / 4.4, (WALL_HEIGHT - 1.35) / 4.4, 1]}
            materialColors={['#2a282e']}
          />
        )}
      </group>
    );
  }

  const sideWidth = (WALL_WIDTH - WINDOW_WIDTH) / 2;
  const sideOffset = (WALL_WIDTH + WINDOW_WIDTH) / 4;
  const sideScale: [number, number, number] = [sideWidth / WALL_WIDTH, 1, 1];
  const openingWidthScale = WINDOW_WIDTH / WALL_WIDTH;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RawGlbScene
        relativePath="models/castle_wall_segment.glb"
        position={[-sideOffset, WALL_HEIGHT / 2, 0]}
        scale={sideScale}
        materialColors={WALL_MATERIAL_COLORS}
      />
      <RawGlbScene
        relativePath="models/castle_wall_segment.glb"
        position={[sideOffset, WALL_HEIGHT / 2, 0]}
        scale={sideScale}
        materialColors={WALL_MATERIAL_COLORS}
      />
      <RawGlbScene
        relativePath="models/castle_wall_segment.glb"
        position={[0, WINDOW_SILL / 2, 0]}
        scale={[openingWidthScale, WINDOW_SILL / WALL_HEIGHT, 1]}
        materialColors={WALL_MATERIAL_COLORS}
      />
      <RawGlbScene
        relativePath="models/castle_wall_segment.glb"
        position={[0, (WINDOW_TOP + WALL_HEIGHT) / 2, 0]}
        scale={[openingWidthScale, (WALL_HEIGHT - WINDOW_TOP) / WALL_HEIGHT, 1]}
        materialColors={WALL_MATERIAL_COLORS}
      />
    </group>
  );
}

export function GothicRoomFloor({
  position,
  scale,
  variant = 'gatehouse_courtyard',
}: {
  position: [number, number, number];
  scale: [number, number, number];
  variant?: 'gatehouse_courtyard' | 'cistern_vault';
}) {
  return (
    <RawGlbScene
      relativePath={`models/rooms/room_${variant}.glb`}
      position={position}
      scale={scale}
      materialColors={variant === 'cistern_vault' ? CISTERN_MATERIAL_COLORS : ROOM_FLOOR_MATERIAL_COLORS}
    />
  );
}
