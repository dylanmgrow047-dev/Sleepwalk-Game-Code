import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from './store';

/**
 * Generates an animated canvas texture for the Bedroom TV.
 * Channels 0, 1, 2 are always normal late-night NYC broadcasts.
 * Only when the Exit 8 "extra_tv_channel" anomaly is active (or on channel 3)
 * does a single subtle, unsettling channel appear (a quiet empty corridor or your own room).
 */
function useTvTexture(channel: number, hasStrangeChannel: boolean) {
  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const context = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.NearestFilter;
    return { canvas: c, ctx: context, texture: tex };
  }, []);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  const timerRef = useRef(0);

  useFrame((_, delta) => {
    timerRef.current += delta;
    if (timerRef.current < 0.1) return;
    timerRef.current = 0;

    const t = performance.now() * 0.001;
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const effectiveChannel = hasStrangeChannel ? channel : channel % 3;

    if (effectiveChannel === 0) {
      // Normal Sports broadcast
      ctx.fillStyle = '#1f5c2e';
      ctx.fillRect(0, 40, 256, 120);
      ctx.fillStyle = '#87b5e8';
      ctx.fillRect(0, 0, 256, 40);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(128, 40);
      ctx.lineTo(128, 160);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#e6d8c5' : '#cc4b37';
        const px = 40 + ((i * 41 + Math.sin(t * 2 + i) * 28) % 180);
        const py = 70 + ((i * 23 + Math.cos(t * 1.5 + i) * 18) % 60);
        ctx.fillRect(px, py, 6, 10);
      }
      ctx.fillStyle = 'rgba(15,20,30,0.85)';
      ctx.fillRect(10, 12, 82, 16);
      ctx.fillStyle = '#f5f0e0';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('NY 14 - 12', 16, 24);
    } else if (effectiveChannel === 1) {
      // Normal Late-night talk show
      ctx.fillStyle = '#1d2238';
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = '#3b2e4a';
      ctx.fillRect(0, 105, 256, 55);
      ctx.fillStyle = '#d9b589';
      ctx.fillRect(110, 56 + Math.sin(t * 3) * 2, 26, 42);
      ctx.fillStyle = '#f0d5b8';
      ctx.beginPath();
      ctx.arc(123, 46, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,215,130,0.25)';
      ctx.fillRect(18, 22, 64, 52);
    } else if (effectiveChannel === 2) {
      // Normal Weather / nocturnal news
      ctx.fillStyle = '#16243d';
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = '#2d4b7a';
      ctx.beginPath();
      ctx.arc(150, 74, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8c6e8';
      ctx.font = '10px monospace';
      ctx.fillText('NEW YORK  41F  FOG', 16, 144);
    } else {
      // Single subtle Exit 8-style extra channel: quiet grainy security-cam view of an empty sunlit stone arch / your own bedroom
      ctx.fillStyle = '#1a1c22';
      ctx.fillRect(0, 0, 256, 160);
      // Perspective corridor walls
      ctx.fillStyle = '#2e3038';
      ctx.fillRect(68, 26, 120, 108);
      ctx.fillStyle = '#0c0d12';
      ctx.fillRect(104, 48, 48, 86);
      // Subtle static grain
      for (let i = 0; i < 45; i++) {
        const v = 50 + Math.floor(Math.random() * 60);
        ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
        ctx.fillRect(Math.random() * 256, Math.random() * 160, 8, 2);
      }
      ctx.fillStyle = 'rgba(220,220,210,0.65)';
      ctx.font = '9px monospace';
      ctx.fillText('CH 00  APT 14B', 14, 20);
      ctx.fillText('03:12:00', 194, 20);
    }

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < 160; y += 4) {
      ctx.fillRect(0, y, 256, 1);
    }

    texture.needsUpdate = true;
  });

  return texture;
}

type ApartmentAnomaly =
  | 'none'
  | 'chair_turned'
  | 'crooked_frame'
  | 'stray_mug'
  | 'hall_flicker'
  | 'neighbor_watcher'
  | 'extra_tv_channel'
  | 'monastery_pebble';

export function ApartmentScene() {
  const apartmentStage = useGameStore((s) => s.save.apartmentStage);
  const tvChannel = useGameStore((s) => s.save.tvChannel);
  const anomalySeed = useGameStore((s) => s.apartmentAnomalySeed);
  const flickerLightRef = useRef<THREE.PointLight>(null);

  // Exit 8-inspired subtlety: ~55% of visits are completely normal!
  // The other ~45% introduce ONE subtle, uncanny difference so you double-take.
  const activeAnomaly = useMemo<ApartmentAnomaly>(() => {
    const roll = anomalySeed % 100;
    if (roll < 55) return 'none';
    const pool: ApartmentAnomaly[] = [
      'chair_turned',
      'crooked_frame',
      'stray_mug',
      'hall_flicker',
      'neighbor_watcher',
      'extra_tv_channel',
      'monastery_pebble',
    ];
    return pool[Math.floor(anomalySeed / 100) % pool.length];
  }, [anomalySeed]);

  const anomalies = useMemo(() => {
    return {
      chairFacingBed: activeAnomaly === 'chair_turned',
      crookedPainting: activeAnomaly === 'crooked_frame',
      strayMugOnRug: activeAnomaly === 'stray_mug',
      flickeringHallLight: activeAnomaly === 'hall_flicker',
      neighborWindowRow: ((anomalySeed >> 4) % 5) - 2,
      neighborWindowCol: ((anomalySeed >> 5) % 5) - 2,
      hasNeighborWatcher: activeAnomaly === 'neighbor_watcher',
      extraTvChannel: activeAnomaly === 'extra_tv_channel',
      monasteryPebble: activeAnomaly === 'monastery_pebble',
    };
  }, [activeAnomaly, anomalySeed]);

  const tvTexture = useTvTexture(tvChannel, anomalies.extraTvChannel);

  useFrame(({ clock }) => {
    if (!flickerLightRef.current) return;
    if (!anomalies.flickeringHallLight) {
      flickerLightRef.current.intensity = 12;
      return;
    }
    const t = clock.getElapsedTime();
    const dip = Math.sin(t * 17) * Math.sin(t * 4.3) > 0.85 ? 5.5 : 12;
    flickerLightRef.current.intensity = dip;
  });

  // Pre-calculated neighboring skyscraper windows
  const neighborWindows = useMemo(() => {
    const arr: { x: number; y: number; row: number; col: number; lit: boolean; warm: boolean }[] = [];
    for (let row = -6; row <= 8; row++) {
      for (let col = -5; col <= 5; col++) {
        const hash = Math.abs(Math.sin(row * 17.3 + col * 31.7 + (anomalySeed % 17)) * 10000) % 1;
        arr.push({
          x: col * 2.4,
          y: row * 2.6,
          row,
          col,
          lit: hash < 0.24,
          warm: hash < 0.15,
        });
      }
    }
    return arr;
  }, [anomalySeed]);

  return (
    <group>
      {/* Night sky outside */}
      <color attach="background" args={['#090c14']} />
      <fog attach="fog" args={['#090c14', 18, 52]} />

      {/* Warm apartment interior lighting */}
      <ambientLight intensity={0.44} color="#b9c3d8" />
      <pointLight position={[-4.5, 3.1, -0.5]} intensity={16} distance={15} color="#ffd7a3" decay={2} />
      <pointLight ref={flickerLightRef} position={[2.2, 3.1, -3.5]} intensity={12} distance={13} color="#e8f0ff" decay={2} />
      <pointLight
        position={[6.2, 2.9, 5.2]}
        intensity={apartmentStage >= 2 ? 7 : 4}
        distance={10}
        color={apartmentStage >= 2 ? '#c46a6a' : '#8fa0bd'}
        decay={2}
      />

      {/* Apartment Floor & Ceiling */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 16]} />
        <meshStandardMaterial color="#3b2d23" roughness={0.82} />
      </mesh>
      <mesh position={[0, 3.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 16]} />
        <meshStandardMaterial color="#cfc9be" roughness={0.95} />
      </mesh>

      {/* Outer Walls (North, South, East) */}
      <mesh position={[0, 1.9, -8]}>
        <boxGeometry args={[18, 3.8, 0.4]} />
        <meshStandardMaterial color="#cbc3b6" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.9, 8]}>
        <boxGeometry args={[18, 3.8, 0.4]} />
        <meshStandardMaterial color="#cbc3b6" roughness={0.9} />
      </mesh>
      <mesh position={[9, 1.9, 0]}>
        <boxGeometry args={[0.4, 3.8, 16]} />
        <meshStandardMaterial color="#c4bcb0" roughness={0.9} />
      </mesh>

      {/* West Wall with large NYC Window overlooking neighboring building */}
      <mesh position={[-9, 1.9, -5.5]}>
        <boxGeometry args={[0.4, 3.8, 5]} />
        <meshStandardMaterial color="#cbc3b6" roughness={0.9} />
      </mesh>
      <mesh position={[-9, 1.9, 5.5]}>
        <boxGeometry args={[0.4, 3.8, 5]} />
        <meshStandardMaterial color="#cbc3b6" roughness={0.9} />
      </mesh>
      <mesh position={[-9, 0.45, 0]}>
        <boxGeometry args={[0.4, 0.9, 6]} />
        <meshStandardMaterial color="#cbc3b6" roughness={0.9} />
      </mesh>
      <mesh position={[-9, 3.45, 0]}>
        <boxGeometry args={[0.4, 0.7, 6]} />
        <meshStandardMaterial color="#cbc3b6" roughness={0.9} />
      </mesh>
      <mesh position={[-8.95, 2.0, 0]}>
        <boxGeometry args={[0.12, 2.2, 0.1]} />
        <meshStandardMaterial color="#2a2d33" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[-8.95, 2.0, 0]}>
        <boxGeometry args={[0.12, 0.08, 6]} />
        <meshStandardMaterial color="#2a2d33" metalness={0.4} roughness={0.5} />
      </mesh>

      {/* Neighboring High-Rise NYC Building outside West Window */}
      <group position={[-25, -4, 0]}>
        <mesh>
          <boxGeometry args={[10, 48, 28]} />
          <meshStandardMaterial color="#131620" roughness={0.9} />
        </mesh>
        {neighborWindows.map((w, idx) => (
          <mesh key={idx} position={[5.06, w.y, w.x]}>
            <planeGeometry args={[1.3, 1.6]} />
            <meshBasicMaterial
              color={w.lit ? (w.warm ? '#d4b47c' : '#8ea6c9') : '#0b0d14'}
            />
          </mesh>
        ))}
        {/* Subtle dark silhouette in a randomized opposite window */}
        {anomalies.hasNeighborWatcher && (
          <mesh
            position={[
              5.09,
              anomalies.neighborWindowRow * 2.6 + 2.6,
              anomalies.neighborWindowCol * 2.4,
            ]}
          >
            <boxGeometry args={[0.05, 1.35, 0.45]} />
            <meshBasicMaterial color="#050508" />
          </mesh>
        )}
      </group>

      {/* Interior Walls */}
      {/* Bedroom / Hall divider — completely clear doorway z in [-1.6, 1.6]! */}
      <mesh position={[0, 1.9, -4.8]}>
        <boxGeometry args={[0.3, 3.8, 6.4]} />
        <meshStandardMaterial color="#c9c1b4" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.9, 4.8]}>
        <boxGeometry args={[0.3, 3.8, 6.4]} />
        <meshStandardMaterial color="#c9c1b4" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.3, 0]}>
        <boxGeometry args={[0.3, 1.0, 3.2]} />
        <meshStandardMaterial color="#c9c1b4" roughness={0.9} />
      </mesh>

      {/* Bathroom walls (NE) */}
      <mesh position={[4, 1.9, -5.25]}>
        <boxGeometry args={[0.3, 3.8, 5.5]} />
        <meshStandardMaterial color="#c7c3bc" roughness={0.85} />
      </mesh>
      <mesh position={[7.7, 1.9, -2.5]}>
        <boxGeometry args={[2.6, 3.8, 0.3]} />
        <meshStandardMaterial color="#c7c3bc" roughness={0.85} />
      </mesh>

      {/* Empty Room walls (SE) */}
      <mesh position={[3.5, 1.9, 5.25]}>
        <boxGeometry args={[0.3, 3.8, 5.5]} />
        <meshStandardMaterial color="#bfb8ac" roughness={0.92} />
      </mesh>
      <mesh position={[7.5, 1.9, 2.5]}>
        <boxGeometry args={[3.0, 3.8, 0.3]} />
        <meshStandardMaterial color="#bfb8ac" roughness={0.92} />
      </mesh>

      {/* === BEDROOM === */}
      {/* Bed next to window */}
      <group position={[-6.9, 0, -0.5]}>
        <mesh position={[0, 0.3, 0]}>
          <boxGeometry args={[3.0, 0.45, 3.6]} />
          <meshStandardMaterial color="#3c281c" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.65, 0]}>
          <boxGeometry args={[2.8, 0.35, 3.4]} />
          <meshStandardMaterial color="#e8e2d5" roughness={0.9} />
        </mesh>
        <mesh position={[0.15, 0.72, 0.35]}>
          <boxGeometry args={[2.85, 0.25, 2.3]} />
          <meshStandardMaterial color={apartmentStage >= 2 ? '#4d3038' : '#334052'} roughness={0.9} />
        </mesh>
        <mesh position={[-0.9, 0.92, -0.7]}>
          <boxGeometry args={[0.7, 0.22, 1.1]} />
          <meshStandardMaterial color="#f2ece0" roughness={0.85} />
        </mesh>
        <mesh position={[-0.9, 0.92, 0.65]}>
          <boxGeometry args={[0.7, 0.22, 1.1]} />
          <meshStandardMaterial color="#f2ece0" roughness={0.85} />
        </mesh>
        <mesh position={[-1.0, 0.9, -2.3]}>
          <cylinderGeometry args={[0.18, 0.24, 0.45, 12]} />
          <meshStandardMaterial color="#f7d59c" emissive="#e8b86b" emissiveIntensity={0.6} />
        </mesh>
      </group>

      {/* Mantle & TV on the NORTH wall of the bedroom (completely clear of doorway!) */}
      <group position={[-4.6, 0, -7.25]}>
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[2.8, 1.1, 0.9]} />
          <meshStandardMaterial color="#38251a" roughness={0.7} />
        </mesh>
        {/* Mantle top trim */}
        <mesh position={[0, 1.13, 0]}>
          <boxGeometry args={[3.0, 0.08, 1.0]} />
          <meshStandardMaterial color="#2b1b12" roughness={0.6} />
        </mesh>
        {/* Retro-modern TV facing South toward the bedroom */}
        <mesh position={[0, 1.62, 0]}>
          <boxGeometry args={[1.55, 0.96, 0.72]} />
          <meshStandardMaterial color="#1d1e22" roughness={0.6} />
        </mesh>
        {/* Animated TV Screen */}
        <mesh position={[0, 1.62, 0.37]}>
          <planeGeometry args={[1.34, 0.78]} />
          <meshBasicMaterial map={tvTexture} />
        </mesh>
      </group>

      {/* Small bedroom wooden chair — subtly turns toward the bed on some runs! */}
      <group
        position={[-2.2, 0, 5.2]}
        rotation={[0, anomalies.chairFacingBed ? -Math.PI * 0.68 : -Math.PI * 0.15, 0]}
      >
        <mesh position={[0, 0.48, 0]}>
          <boxGeometry args={[0.72, 0.08, 0.72]} />
          <meshStandardMaterial color="#4a3325" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.95, -0.32]}>
          <boxGeometry args={[0.72, 0.88, 0.08]} />
          <meshStandardMaterial color="#4a3325" roughness={0.8} />
        </mesh>
        {[
          [-0.3, -0.3],
          [0.3, -0.3],
          [-0.3, 0.3],
          [0.3, 0.3],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.24, lz]}>
            <boxGeometry args={[0.07, 0.48, 0.07]} />
            <meshStandardMaterial color="#3b281d" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Subtle framed print on south bedroom wall — sometimes subtly crooked */}
      <group position={[-4.5, 2.05, 7.75]} rotation={[0, Math.PI, anomalies.crookedPainting ? 0.11 : 0]}>
        <mesh>
          <boxGeometry args={[1.4, 1.0, 0.06]} />
          <meshStandardMaterial color="#2a211b" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.04]}>
          <planeGeometry args={[1.22, 0.82]} />
          <meshStandardMaterial color="#6e7c8c" roughness={0.9} />
        </mesh>
      </group>

      {/* Rug in bedroom */}
      <mesh position={[-3.8, 0.02, -0.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.2, 4.8]} />
        <meshStandardMaterial color="#59463e" roughness={0.95} />
      </mesh>

      {/* Subtle randomized oddity: stray ceramic mug or monastery stone fragment on the rug */}
      {anomalies.strayMugOnRug && (
        <mesh position={[-2.9, 0.12, 0.9]}>
          <cylinderGeometry args={[0.09, 0.08, 0.2, 10]} />
          <meshStandardMaterial color="#d9d2c5" roughness={0.35} />
        </mesh>
      )}
      {anomalies.monasteryPebble && (
        <mesh position={[-4.6, 0.08, -1.6]} rotation={[0.4, 0.9, 0.2]}>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color="#dfd8cb" emissive="#5c4a28" emissiveIntensity={0.3} />
        </mesh>
      )}

      {/* === KITCHEN (North-Center) === */}
      <group position={[1.9, 0, -7.0]}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[3.2, 1.0, 1.2]} />
          <meshStandardMaterial color="#4a3c32" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.03, 0]}>
          <boxGeometry args={[3.25, 0.08, 1.25]} />
          <meshStandardMaterial color="#d4cfc7" roughness={0.4} />
        </mesh>
        <mesh position={[-1.4, 1.25, 1.4]}>
          <boxGeometry args={[0.9, 2.5, 1.0]} />
          <meshStandardMaterial color="#cfd5db" roughness={0.4} metalness={0.2} />
        </mesh>
      </group>

      {/* Closet opposite kitchen (South-Center) */}
      <group position={[1.8, 1.35, 7.6]}>
        <mesh>
          <boxGeometry args={[2.0, 2.7, 0.25]} />
          <meshStandardMaterial color="#473326" roughness={0.8} />
        </mesh>
        <mesh position={[0.15, -0.1, -0.16]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#c9a85c" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>

      {/* === BATHROOM (North-East) === */}
      <mesh position={[6.5, 0.02, -5.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.8, 5.2]} />
        <meshStandardMaterial color="#aeb6bd" roughness={0.4} />
      </mesh>
      <mesh position={[8.0, 0.45, -6.5]}>
        <boxGeometry args={[1.4, 0.9, 2.4]} />
        <meshStandardMaterial color="#e8ecee" roughness={0.25} />
      </mesh>

      {/* === EMPTY ROOM (South-East, beside entrance) === */}
      <group position={[7.8, 0.75, 6.8]} rotation={[0, -Math.PI * 0.75, -0.12]}>
        <mesh>
          <boxGeometry args={[1.3, 1.5, 0.08]} />
          <meshStandardMaterial color="#2b1e16" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <planeGeometry args={[1.12, 1.32]} />
          <meshStandardMaterial
            color={apartmentStage >= 1 ? '#8c3b42' : '#7a9ec2'}
            emissive={apartmentStage >= 2 ? '#59161b' : '#21344d'}
            emissiveIntensity={0.45}
          />
        </mesh>
      </group>
      <group position={[6.5, 0.65, 7.5]} rotation={[-0.1, Math.PI, 0]}>
        <mesh>
          <boxGeometry args={[1.1, 1.25, 0.08]} />
          <meshStandardMaterial color="#2b1e16" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <planeGeometry args={[0.94, 1.08]} />
          <meshStandardMaterial
            color={apartmentStage >= 2 ? '#c44d3b' : '#c9b48a'}
            emissive={apartmentStage >= 2 ? '#4d1414' : '#3d3320'}
            emissiveIntensity={0.35}
          />
        </mesh>
      </group>

      <mesh position={[4.8, 1.35, 7.65]}>
        <boxGeometry args={[1.5, 2.7, 0.25]} />
        <meshStandardMaterial color="#423025" roughness={0.85} />
      </mesh>

      {apartmentStage >= 2 && (
        <group position={[8.65, 1.5, 5.0]}>
          <mesh>
            <boxGeometry args={[0.14, 2.6, 1.3]} />
            <meshStandardMaterial
              color="#2e1812"
              emissive="#6e1a1a"
              emissiveIntensity={0.4}
              roughness={0.9}
            />
          </mesh>
        </group>
      )}

      {/* Apartment Entrance Door (East Wall) */}
      <mesh position={[8.75, 1.3, 0]}>
        <boxGeometry args={[0.15, 2.6, 1.3]} />
        <meshStandardMaterial color="#3a281d" roughness={0.8} />
      </mesh>
    </group>
  );
}
