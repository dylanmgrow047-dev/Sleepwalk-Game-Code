import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHARM_CATALOG, CHARM_ORDER, getCrownShopCost, useGameStore } from './store';
import type { CharmId } from './types';

export interface MeadowShopStation {
  id: string;
  kind: 'crown' | 'charm';
  charmId?: CharmId;
  position: [number, number, number];
  rotationY: number;
}

export const MEADOW_SHOP_STATIONS: MeadowShopStation[] = [
  { id: 'shop_crown', kind: 'crown', position: [0, 0, -9.5], rotationY: 0 },
  { id: 'shop_black_skull', kind: 'charm', charmId: 'charm_black_skull', position: [-6.8, 0, -7.8], rotationY: 0.42 },
  { id: 'shop_calm_canvas', kind: 'charm', charmId: 'charm_calm_canvas', position: [6.8, 0, -7.8], rotationY: -0.42 },
  { id: 'shop_windstep', kind: 'charm', charmId: 'charm_windstep', position: [-11.5, 0, -3.0], rotationY: 0.85 },
  { id: 'shop_third_eye', kind: 'charm', charmId: 'charm_third_eye', position: [11.5, 0, -3.0], rotationY: -0.85 },
  { id: 'shop_whisper_bell', kind: 'charm', charmId: 'charm_whisper_bell', position: [4.2, 0, -15.2], rotationY: -0.18 },
  { id: 'shop_legged_fish', kind: 'charm', charmId: 'charm_legged_fish', position: [-4.2, 0, -15.2], rotationY: 0.18 },
];

export function createShopPaintingTexture(kind: 'crown' | CharmId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  if (kind === 'crown') {
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, '#2a1d3d');
    grad.addColorStop(1, '#120b1f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 320);
    // Golden crown silhouette
    ctx.fillStyle = '#f0c859';
    ctx.beginPath();
    ctx.moveTo(46, 210);
    ctx.lineTo(58, 105);
    ctx.lineTo(98, 152);
    ctx.lineTo(128, 86);
    ctx.lineTo(158, 152);
    ctx.lineTo(198, 105);
    ctx.lineTo(210, 210);
    ctx.closePath();
    ctx.fill();
    // Three glowing eyes on the crown
    [88, 128, 168].forEach((ex, i) => {
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.ellipse(ex, i === 1 ? 168 : 178, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1026';
      ctx.beginPath();
      ctx.arc(ex, i === 1 ? 168 : 178, 6, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    const def = CHARM_CATALOG[kind];
    ctx.fillStyle = def.color;
    ctx.fillRect(0, 0, 256, 320);
    // Soft radial aura
    const rg = ctx.createRadialGradient(128, 150, 12, 128, 150, 115);
    rg.addColorStop(0, def.accent);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, 0, 256, 320);
    ctx.globalAlpha = 1;

    ctx.fillStyle = def.accent;
    ctx.strokeStyle = '#fff8e8';
    ctx.lineWidth = 4;

    if (kind === 'charm_black_skull') {
      ctx.fillStyle = '#120e17';
      ctx.beginPath();
      ctx.arc(128, 138, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(98, 174, 60, 44);
      ctx.fillStyle = '#ff4d5e';
      ctx.beginPath();
      ctx.arc(106, 136, 14, 0, Math.PI * 2);
      ctx.arc(150, 136, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'charm_calm_canvas') {
      ctx.fillStyle = '#e8dfc8';
      ctx.beginPath();
      ctx.arc(128, 116, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d4052';
      ctx.beginPath();
      ctx.moveTo(28, 255);
      ctx.lineTo(105, 160);
      ctx.lineTo(165, 220);
      ctx.lineTo(228, 148);
      ctx.lineTo(228, 255);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'charm_windstep') {
      ctx.strokeStyle = '#a8ffe0';
      ctx.lineWidth = 10;
      [110, 155, 200].forEach((wy) => {
        ctx.beginPath();
        ctx.moveTo(45, wy);
        ctx.quadraticCurveTo(128, wy - 28, 210, wy);
        ctx.stroke();
      });
    } else if (kind === 'charm_third_eye') {
      ctx.fillStyle = '#e8f8ff';
      ctx.beginPath();
      ctx.ellipse(128, 155, 74, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2685b8';
      ctx.beginPath();
      ctx.arc(128, 155, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.arc(128, 155, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'charm_legged_fish') {
      // Surreal luminous Legged Fish swimming in starlight
      ctx.fillStyle = '#7ae3f5';
      ctx.beginPath();
      ctx.ellipse(132, 148, 56, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(78, 148);
      ctx.lineTo(44, 118);
      ctx.lineTo(44, 178);
      ctx.closePath();
      ctx.fill();
      // Tiny alabaster legs underneath
      ctx.strokeStyle = '#f2e4cc';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(118, 174);
      ctx.lineTo(110, 214);
      ctx.moveTo(148, 174);
      ctx.lineTo(158, 214);
      ctx.stroke();
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.arc(166, 142, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Whispering Bell
      ctx.fillStyle = '#f5d47a';
      ctx.beginPath();
      ctx.moveTo(128, 86);
      ctx.quadraticCurveTo(188, 108, 194, 210);
      ctx.lineTo(62, 210);
      ctx.quadraticCurveTo(68, 108, 128, 86);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(128, 222, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle decorative gold inner border
  ctx.strokeStyle = 'rgba(240, 210, 130, 0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 228, 292);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Peaceful bobbing egg-like meadow spirit wandering happily in the grass */
function PeacefulEggEntity({ seed, radius, speed, phase }: { seed: number; radius: number; speed: number; phase: number }) {
  const ref = useRef<THREE.Group>(null);
  const tint = seed % 3 === 0 ? '#f7edd4' : seed % 3 === 1 ? '#e8f4dc' : '#f5e4ec';

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime() * speed + phase;
    const x = Math.cos(t) * radius + Math.sin(t * 1.7) * 2.5;
    const z = Math.sin(t) * radius - 4;
    const hop = Math.abs(Math.sin(t * 5.2)) * 0.24;
    ref.current.position.set(x, 0.62 + hop, z);
    ref.current.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t));
  });

  return (
    <group ref={ref}>
      {/* Plump peaceful glowing egg body */}
      <mesh scale={[0.85, 1.2, 0.85]}>
        <sphereGeometry args={[0.5, 14, 12]} />
        <meshStandardMaterial color={tint} emissive="#e0c98d" emissiveIntensity={0.22} roughness={0.45} />
      </mesh>
      {/* Cute tiny calm eyes */}
      {[-0.14, 0.14].map((ex, i) => (
        <mesh key={i} position={[ex, 0.12, 0.39]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshBasicMaterial color="#2c2430" />
        </mesh>
      ))}
      {/* Little sprout leaf on top */}
      <mesh position={[0, 0.64, 0]} rotation={[0.2, 0, 0.3]}>
        <coneGeometry args={[0.09, 0.24, 5]} />
        <meshStandardMaterial color="#73b56c" roughness={0.7} />
      </mesh>
      {/* Tiny stubby feet */}
      {[-0.16, 0.16].map((fx, i) => (
        <mesh key={i} position={[fx, -0.54, 0.04]}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshStandardMaterial color="#d4b37d" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** Framed Shop Painting on a Rustic Wooden Meadow Easel */
function ShopPaintingEasel({
  station,
  texture,
  purchased,
  canAfford,
}: {
  station: MeadowShopStation;
  texture: THREE.CanvasTexture;
  purchased: boolean;
  canAfford: boolean;
}) {
  return (
    <group position={station.position} rotation={[0, station.rotationY, 0]}>
      {/* Rustic wooden easel legs */}
      {[-0.62, 0.62].map((lx, i) => (
        <mesh key={i} position={[lx, 1.35, 0]} rotation={[0.12, 0, lx < 0 ? 0.1 : -0.1]}>
          <boxGeometry args={[0.12, 2.8, 0.12]} />
          <meshStandardMaterial color="#5c3e28" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 1.2, -0.68]} rotation={[-0.36, 0, 0]}>
        <boxGeometry args={[0.12, 2.6, 0.12]} />
        <meshStandardMaterial color="#4a311f" roughness={0.85} />
      </mesh>
      {/* Horizontal easel ledge */}
      <mesh position={[0, 0.96, 0.12]}>
        <boxGeometry args={[1.95, 0.14, 0.22]} />
        <meshStandardMaterial color="#6e4a30" roughness={0.82} />
      </mesh>
      {/* Ornate Golden/Wood Frame */}
      <group position={[0, 2.15, 0.08]} rotation={[-0.08, 0, 0]}>
        <mesh>
          <boxGeometry args={[1.76, 2.18, 0.14]} />
          <meshStandardMaterial
            color={purchased ? '#5a5248' : canAfford ? '#d9b355' : '#6b533b'}
            emissive={purchased ? '#000000' : canAfford ? '#8a661a' : '#000000'}
            emissiveIntensity={canAfford && !purchased ? 0.45 : 0}
            roughness={0.45}
            metalness={0.35}
          />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <planeGeometry args={[1.48, 1.88]} />
          <meshStandardMaterial map={texture} roughness={0.68} />
        </mesh>
      </group>
    </group>
  );
}

export function MeadowScene() {
  const save = useGameStore((s) => s.save);

  const textures = useMemo(() => {
    const map: Record<string, THREE.CanvasTexture> = {
      crown: createShopPaintingTexture('crown'),
    };
    for (const cid of CHARM_ORDER) {
      map[cid] = createShopPaintingTexture(cid);
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
    };
  }, [textures]);

  const flowers = useMemo(() => {
    const arr: { x: number; z: number; c: string }[] = [];
    const palette = ['#f5e08a', '#f7b2c4', '#ffffff', '#b8dcff'];
    for (let i = 0; i < 65; i++) {
      const ang = (i * 2.399) % (Math.PI * 2);
      const r = 4 + ((i * 7.3) % 24);
      arr.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r - 4, c: palette[i % palette.length] });
    }
    return arr;
  }, []);

  const spirits = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        seed: i,
        radius: 6 + (i % 4) * 4.5,
        speed: 0.16 + (i % 3) * 0.06,
        phase: (i / 10) * Math.PI * 2,
      })),
    [],
  );

  const crownCost = getCrownShopCost(save.unlockedCrownOfEyes, save.crownLevel);

  return (
    <group>
      {/* Golden-hour peaceful dream meadow sky */}
      <color attach="background" args={['#c8d6c0']} />
      <fog attach="fog" args={['#d8dfc4', 22, 76]} />
      <ambientLight intensity={0.78} color="#fff5df" />
      <directionalLight position={[22, 36, 16]} intensity={1.1} color="#ffe7ba" />
      <hemisphereLight args={['#e8f2ff', '#5d7a4f', 0.55]} />

      {/* Vast lush grass meadow floor */}
      <mesh position={[0, -0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[75, 40]} />
        <meshStandardMaterial color="#678a54" roughness={0.94} />
      </mesh>
      {/* Gentle rolling background hills */}
      {[
        [-32, -3.5, -28, 18],
        [30, -4.0, -32, 20],
        [-36, -4.2, 14, 16],
        [34, -3.8, 16, 19],
      ].map(([hx, hy, hz, r], i) => (
        <mesh key={i} position={[hx, hy, hz]} scale={[1.4, 0.42, 1.4]}>
          <sphereGeometry args={[r, 16, 12]} />
          <meshStandardMaterial color="#587a48" roughness={0.95} />
        </mesh>
      ))}

      {/* Scattered wildflowers */}
      {flowers.map((f, i) => (
        <mesh key={i} position={[f.x, 0.08, f.z]}>
          <dodecahedronGeometry args={[0.14, 0]} />
          <meshBasicMaterial color={f.c} />
        </mesh>
      ))}

      {/* Peaceful Egg-Like Entities wandering the meadow */}
      {spirits.map((sp) => (
        <PeacefulEggEntity key={sp.seed} {...sp} />
      ))}

      {/* Buyable Shop Paintings on Easels */}
      {MEADOW_SHOP_STATIONS.map((st) => {
        const isCrown = st.kind === 'crown';
        const owned = !isCrown && st.charmId ? save.ownedCharms.includes(st.charmId) : false;
        const cost = isCrown ? crownCost : st.charmId ? CHARM_CATALOG[st.charmId].cost : 99;
        const tex = isCrown ? textures.crown : textures[st.charmId!];
        return (
          <ShopPaintingEasel
            key={st.id}
            station={st}
            texture={tex}
            purchased={owned}
            canAfford={save.eggCurrency >= cost}
          />
        );
      })}

      {/* Wooden Wake-Up Archway behind player (z = 9) */}
      <group position={[0, 0, 9]}>
        {[-1.5, 1.5].map((px, i) => (
          <mesh key={i} position={[px, 2.0, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 4.0, 8]} />
            <meshStandardMaterial color="#6e4d33" roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 4.0, 0]}>
          <boxGeometry args={[3.8, 0.34, 0.44]} />
          <meshStandardMaterial color="#5c3e28" roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.9, 0]}>
          <planeGeometry args={[2.6, 3.6]} />
          <meshBasicMaterial color="#fff3cc" transparent opacity={0.42} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}
