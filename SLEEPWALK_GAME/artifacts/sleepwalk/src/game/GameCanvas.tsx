import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { KeyboardControls, type KeyboardControlsEntry } from '@react-three/drei';
import { useGameStore } from './store';
import { ApartmentScene } from './ApartmentScene';
import { MeadowScene } from './MeadowScene';
import { DreamScene } from './DreamScene';
import { Dream2Scene } from './Dream2Scene';
import { EntitySystem } from './EntitySystem';
import { Controls, PlayerController } from './PlayerController';
import { getModConfig } from './modConfig';

export function GameCanvas() {
  const scene = useGameStore((s) => s.scene);

  const keyMap = useMemo<KeyboardControlsEntry<Controls>[]>(() => {
    const c = getModConfig().controls;
    return [
      { name: Controls.forward, keys: c.forward },
      { name: Controls.back, keys: c.back },
      { name: Controls.left, keys: c.left },
      { name: Controls.right, keys: c.right },
      { name: Controls.jump, keys: c.jump },
      { name: Controls.sprint, keys: c.sprint },
      { name: Controls.crouch, keys: c.crouch },
    ];
  }, []);

  return (
    <div className="fixed inset-0 w-screen h-screen bg-[#090c14] select-none overflow-hidden">
      <KeyboardControls map={keyMap}>
        <Canvas
          camera={{ fov: 72, near: 0.1, far: 160, position: [-3.2, 1.7, 1.8] }}
          dpr={[1, 1.25]}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
        >
          {scene === 'apartment' ? (
            <ApartmentScene />
          ) : scene === 'meadow' ? (
            <MeadowScene />
          ) : scene === 'dream2' ? (
            <Dream2Scene />
          ) : (
            <DreamScene />
          )}
          <EntitySystem />
          <PlayerController />
        </Canvas>
      </KeyboardControls>
    </div>
  );
}
