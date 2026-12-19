import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useKeyboardControls } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore, ITEM_CATALOG, CHARM_CATALOG, getCrownShopCost } from './store';
import { MEADOW_SHOP_STATIONS } from './MeadowScene';
import {
  buildApartmentColliders,
  buildDreamColliders,
  generateDream1,
} from './proceduralGenerator';
import { audioEngine } from './audio';
import { getModConfig } from './modConfig';
import type { AABB, InteractPrompt } from './types';

export enum Controls {
  forward = 'forward',
  back = 'back',
  left = 'left',
  right = 'right',
  jump = 'jump',
  sprint = 'sprint',
  crouch = 'crouch',
}

export const playerLivePos = { x: 0, y: 0, z: 0 };

export const playerLiveState = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  speed: 0,
  isMoving: false,
  isCrouching: false,
  isSprinting: false,
  grounded: true,
  walkPhase: 0,
};

const PLAYER_RADIUS = 0.42;
const STAND_EYE = 1.7;
const CROUCH_EYE = 1.05;
const GRAVITY = 20;
const JUMP_VEL = 7.4;

function resolveHorizontal(
  pos: THREE.Vector3,
  nextX: number,
  nextZ: number,
  walls: AABB[],
  playerHeight = 1.72,
) {
  let x = nextX;
  let z = nextZ;

  // Fast broadphase range check (only test walls/props within immediate horizontal reach!)
  const minCheckX = Math.min(pos.x, nextX) - PLAYER_RADIUS - 0.5;
  const maxCheckX = Math.max(pos.x, nextX) + PLAYER_RADIUS + 0.5;
  const minCheckZ = Math.min(pos.z, nextZ) - PLAYER_RADIUS - 0.5;
  const maxCheckZ = Math.max(pos.z, nextZ) + PLAYER_RADIUS + 0.5;

  // Resolve X axis
  for (const w of walls) {
    if (w.maxX < minCheckX || w.minX > maxCheckX || w.maxZ < minCheckZ || w.minZ > maxCheckZ) continue;
    if (pos.y + 0.2 > w.maxY || pos.y + playerHeight < w.minY) continue;
    if (
      x + PLAYER_RADIUS > w.minX &&
      x - PLAYER_RADIUS < w.maxX &&
      pos.z + PLAYER_RADIUS > w.minZ &&
      pos.z - PLAYER_RADIUS < w.maxZ
    ) {
      x = pos.x;
      break;
    }
  }

  // Resolve Z axis
  for (const w of walls) {
    if (w.maxX < minCheckX || w.minX > maxCheckX || w.maxZ < minCheckZ || w.minZ > maxCheckZ) continue;
    if (pos.y + 0.2 > w.maxY || pos.y + playerHeight < w.minY) continue;
    if (
      x + PLAYER_RADIUS > w.minX &&
      x - PLAYER_RADIUS < w.maxX &&
      z + PLAYER_RADIUS > w.minZ &&
      z - PLAYER_RADIUS < w.maxZ
    ) {
      z = pos.z;
      break;
    }
  }

  return { x, z };
}

function getFloorHeight(x: number, z: number, currentY: number, floors: AABB[]): { y: number | null; isCloud: boolean } {
  let best: number | null = null;
  let isCloud = false;
  const maxStepY = currentY + 0.65;
  for (const f of floors) {
    if (f.maxX < x - 0.15 || f.minX > x + 0.15 || f.maxZ < z - 0.15 || f.minZ > z + 0.15) continue;
    if (f.maxY <= maxStepY && (best === null || f.maxY > best)) {
      best = f.maxY;
      isCloud = !!f.isCloud;
    }
  }
  return { y: best, isCloud };
}

export function PlayerController() {
  const { camera, gl } = useThree();
  const [, getControls] = useKeyboardControls<Controls>();

  const scene = useGameStore((s) => s.scene);
  const dream = useGameStore((s) => s.dream);
  const ownedCharmsCount = useGameStore((s) => s.save.ownedCharms.length);

  const posRef = useRef(new THREE.Vector3(-3.2, 0, 1.5));
  const velYRef = useRef(0);
  const groundedRef = useRef(true);
  const yawRef = useRef(Math.PI * 0.45);
  const pitchRef = useRef(0);
  const eyeHeightRef = useRef(STAND_EYE);
  const bobPhaseRef = useRef(0);
  const stepAccumRef = useRef(0);
  const lastSafePosRef = useRef(new THREE.Vector3(0, 0, 0));
  const isDraggingRef = useRef(false);
  const interactActionRef = useRef<(() => void) | null>(null);
  const sceneEnteredAtRef = useRef(0);

  const colliders = useMemo(() => {
    if (scene === 'apartment') {
      return buildApartmentColliders(ownedCharmsCount > 0);
    }
    if (scene === 'meadow') {
      return {
        walls: [
          { minX: -28, maxX: 28, minY: 0, maxY: 6, minZ: -24, maxZ: -23 },
          { minX: -28, maxX: 28, minY: 0, maxY: 6, minZ: 15, maxZ: 16 },
          { minX: -28, maxX: -27, minY: 0, maxY: 6, minZ: -24, maxZ: 16 },
          { minX: 27, maxX: 28, minY: 0, maxY: 6, minZ: -24, maxZ: 16 },
        ],
        floors: [{ minX: -32, maxX: 32, minY: -1, maxY: 0, minZ: -28, maxZ: 20 }],
      };
    }
    if (dream) {
      return buildDreamColliders(dream);
    }
    return { walls: [], floors: [] };
  }, [scene, dream, ownedCharmsCount]);

  // Reset player position when switching between Apartment, Meadow Shop, and Dreams
  useEffect(() => {
    sceneEnteredAtRef.current = performance.now();
    interactActionRef.current = null;
    if (scene === 'apartment') {
      posRef.current.set(-3.2, 0, 1.8);
      lastSafePosRef.current.set(-3.2, 0, 1.8);
      yawRef.current = Math.PI * 0.35;
      pitchRef.current = 0;
      velYRef.current = 0;
    } else if (scene === 'meadow') {
      posRef.current.set(0, 0, 4.5);
      lastSafePosRef.current.set(0, 0, 4.5);
      yawRef.current = 0;
      pitchRef.current = 0;
      velYRef.current = 0;
    } else if ((scene === 'dream1' || scene === 'dream2') && dream) {
      const startY = Math.max(0, dream.spawnPoint.y - 1.7);
      posRef.current.set(dream.spawnPoint.x, startY, dream.spawnPoint.z);
      lastSafePosRef.current.set(dream.spawnPoint.x, startY, dream.spawnPoint.z);
      yawRef.current = 0;
      pitchRef.current = 0;
      velYRef.current = 0;
    }
  }, [scene, dream?.seed]);

  // Pointer Lock + Drag-Look Fallback + E / X keybindings
  useEffect(() => {
    const dom = gl.domElement;

    const onClick = () => {
      const st = useGameStore.getState();
      audioEngine.init();
      if (st.phase === 'playing' && document.pointerLockElement !== dom) {
        dom.requestPointerLock?.();
      }
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === dom;
      // Delay slightly so App.tsx's pause-on-unlock handler sees the prior pointerLocked state first
      setTimeout(() => {
        useGameStore.getState().setPointerLocked(locked);
      }, 0);
    };

    const onMouseDown = () => {
      if (useGameStore.getState().phase === 'playing' && document.pointerLockElement !== dom) {
        isDraggingRef.current = true;
      }
    };
    const onMouseUp = () => {
      isDraggingRef.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      const st = useGameStore.getState();
      if (st.phase !== 'playing') return;
      if (document.pointerLockElement !== dom && !isDraggingRef.current) return;
      const sens = 0.0022 * st.mouseSensitivity;
      yawRef.current -= e.movementX * sens;
      pitchRef.current = Math.max(
        -Math.PI * 0.44,
        Math.min(Math.PI * 0.44, pitchRef.current - e.movementY * sens),
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const st = useGameStore.getState();
      if (st.phase !== 'playing') return;
      audioEngine.init();

      const keys = getModConfig().controls;
      if (e.code === keys.interact) {
        if (performance.now() - sceneEnteredAtRef.current < 650) return;
        interactActionRef.current?.();
      } else if (e.code === keys.crownOfEyes) {
        st.activateCrownOfEyes();
      } else if (e.code === keys.blackSkull) {
        st.activateBlackSkullCharm();
      } else if (e.code === keys.leggedFish) {
        st.activateLeggedFishCharm();
      }
    };

    dom.addEventListener('click', onClick);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      dom.removeEventListener('click', onClick);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gl]);

  // Sync audio volume/mute with store
  useEffect(() => {
    return useGameStore.subscribe((st) => {
      audioEngine.setSettings(st.muted, st.volume);
    });
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const state = useGameStore.getState();
    const now = performance.now();

    state.tickEffects(dt);
    audioEngine.updateAmbient(state.scene, state.terror, now);

    // On title screen, gently sway camera in the apartment bedroom
    if (state.phase === 'title') {
      const t = now * 0.00035;
      camera.position.set(-3.0 + Math.sin(t) * 0.4, 1.75, 2.2);
      camera.lookAt(-6.5, 1.2, -0.5);
      return;
    }

    if (state.phase !== 'playing') return;

    const controls = getControls();
    const crouching = controls.crouch;
    const hasWindstep = (state.scene === 'dream1' || state.scene === 'dream2') && state.hasCharmEquipped('charm_windstep');
    const hasFleetFoot = (state.scene === 'dream1' || state.scene === 'dream2') && state.activeBoons.includes('boon_fleet_foot');
    const mod = getModConfig();
    const speedBoost =
      (now < state.speedBoostUntil ? 1.55 : 1.0) *
      (hasWindstep ? 1.2 : 1.0) *
      (hasFleetFoot ? 1.18 : 1.0);
    const sprinting = controls.sprint && !crouching;

    const moveSpeed =
      (crouching ? mod.player.crouchSpeed : sprinting ? mod.player.sprintSpeed : mod.player.walkSpeed) *
      speedBoost;

    // Forward/Right vectors from yaw (moving forward goes where camera faces!)
    const forward = new THREE.Vector3(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current));
    const right = new THREE.Vector3(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current));

    const move = new THREE.Vector3();
    if (controls.forward) move.add(forward);
    if (controls.back) move.sub(forward);
    if (controls.right) move.add(right);
    if (controls.left) move.sub(right);

    const isMoving = move.lengthSq() > 0.001;
    if (isMoving) {
      move.normalize().multiplyScalar(moveSpeed * dt);
      const resolved = resolveHorizontal(
        posRef.current,
        posRef.current.x + move.x,
        posRef.current.z + move.z,
        colliders.walls,
        crouching ? 1.05 : 1.72,
      );
      posRef.current.x = resolved.x;
      posRef.current.z = resolved.z;
    }

    // Gravity, Jumping, Grounding & Cloud Falls
    const { y: floorY, isCloud } = getFloorHeight(
      posRef.current.x,
      posRef.current.z,
      posRef.current.y,
      colliders.floors,
    );

    if (controls.jump && groundedRef.current) {
      velYRef.current = hasWindstep ? mod.player.jumpVelocity * 1.15 : mod.player.jumpVelocity;
      groundedRef.current = false;
    }

    velYRef.current -= mod.player.gravity * dt;
    posRef.current.y += velYRef.current * dt;

    if (floorY !== null && posRef.current.y <= floorY && velYRef.current <= 0) {
      posRef.current.y = floorY;
      velYRef.current = 0;
      groundedRef.current = true;
      if (!isCloud) {
        lastSafePosRef.current.copy(posRef.current);
      }
    } else if (floorY === null) {
      groundedRef.current = false;
    }

    // Fall off Cloud Bridge / Flooded Stepping Stones respawn
    if ((state.scene === 'dream1' || state.scene === 'dream2') && posRef.current.y < -6.5) {
      audioEngine.playFall();
      state.triggerFallRespawn();
      posRef.current.copy(lastSafePosRef.current);
      posRef.current.y += 0.5;
      velYRef.current = 0;
    }

    // Noise level for Hollow Monk stealth detection
    const noise = !isMoving
      ? 0.02
      : crouching
        ? 0.1
        : sprinting
          ? 0.9
          : 0.45;
    if (
      state.isCrouching !== crouching ||
      state.isSprinting !== sprinting ||
      Math.abs(state.noiseLevel - noise) > 0.15
    ) {
      state.setMovementFlags(crouching, sprinting, noise);
    }

    // Footstep audio & head bob
    if (isMoving && groundedRef.current) {
      const bobRate = sprinting ? 12 : crouching ? 5.5 : 8.5;
      bobPhaseRef.current += dt * bobRate;
      stepAccumRef.current += dt * (sprinting ? 2.6 : crouching ? 1.1 : 1.8);
      if (stepAccumRef.current >= 1) {
        stepAccumRef.current = 0;
        audioEngine.playFootstep(sprinting, crouching, isCloud);
      }
    }

    // Smooth crouch eye height + camera shake
    const targetEye = crouching ? CROUCH_EYE : STAND_EYE;
    eyeHeightRef.current = THREE.MathUtils.lerp(eyeHeightRef.current, targetEye, dt * 10);
    const bobOffset = isMoving && groundedRef.current ? Math.sin(bobPhaseRef.current) * 0.055 : 0;

    const shake = state.cameraShake * 0.18;
    const shakeX = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const shakeY = shake > 0 ? (Math.random() - 0.5) * shake : 0;

    camera.position.set(
      posRef.current.x + shakeX,
      posRef.current.y + eyeHeightRef.current + bobOffset + shakeY,
      posRef.current.z,
    );

    const euler = new THREE.Euler(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
    playerLivePos.x = posRef.current.x;
    playerLivePos.y = posRef.current.y;
    playerLivePos.z = posRef.current.z;

    playerLiveState.x = posRef.current.x;
    playerLiveState.y = posRef.current.y;
    playerLiveState.z = posRef.current.z;
    playerLiveState.yaw = yawRef.current;
    playerLiveState.pitch = pitchRef.current;
    playerLiveState.isMoving = isMoving;
    playerLiveState.isCrouching = crouching;
    playerLiveState.isSprinting = sprinting;
    playerLiveState.grounded = groundedRef.current;
    const targetSpeed = isMoving ? (sprinting ? 1.55 : crouching ? 0.55 : 1.0) : 0;
    playerLiveState.speed = THREE.MathUtils.lerp(playerLiveState.speed, targetSpeed, Math.min(1, dt * 10));
    if (isMoving && groundedRef.current) {
      playerLiveState.walkPhase += dt * (sprinting ? 12.5 : crouching ? 5.8 : 8.5);
    }

    // === CROSSHAIR-FOCUSED RAY-ALIGNMENT INTERACTION DETECTION ===
    // Prioritizes what the center of the screen (crosshair) is aimed directly at rather than just proximity!
    let bestPrompt: InteractPrompt | null = null;
    let bestAction: (() => void) | null = null;
    let bestScore = Infinity;
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const toTargetVec = new THREE.Vector3();

    const checkTarget = (
      tx: number,
      ty: number,
      tz: number,
      maxDist: number,
      prompt: InteractPrompt,
      action: () => void,
    ) => {
      const dx = tx - camera.position.x;
      const dy = ty - camera.position.y;
      const dz = tz - camera.position.z;
      const d3 = Math.hypot(dx, dy, dz);
      if (d3 > maxDist || d3 < 0.01) return;

      toTargetVec.set(dx / d3, dy / d3, dz / d3);
      const dot = toTargetVec.dot(lookDir);
      // Must be genuinely aimed near the crosshair (within ~44 deg cone)
      if (dot < 0.72) return;

      // Perpendicular distance from crosshair ray to target center + slight distance tiebreaker
      const perpDist = d3 * Math.sqrt(Math.max(0, 1 - dot * dot));
      const score = perpDist + d3 * 0.14;
      if (score < bestScore) {
        bestScore = score;
        bestPrompt = prompt;
        bestAction = action;
      }
    };

    if (state.scene === 'apartment') {
      // Bed -> Sleep directly into Dream I (The Gothic Cloud Castle Monastery)
      checkTarget(
        -6.9,
        0.8,
        -0.5,
        3.4,
        {
          label: 'Sleep in Bed',
          sublabel: 'Enter The Cloud Castle Monastery',
          keyHint: 'E',
          actionId: 'sleep_bed',
        },
        () => {
          state.enterDream1(generateDream1());
        },
      );

      // TV -> Change channel (located on north wall of bedroom)
      checkTarget(
        -4.6,
        1.5,
        -7.25,
        3.5,
        {
          label: 'Change TV Channel',
          sublabel: 'Cycle late-night broadcasts',
          keyHint: 'E',
          actionId: 'tv',
        },
        () => {
          state.cycleTvChannel();
          audioEngine.playPickup(false);
        },
      );

      // Empty Room Paintings
      checkTarget(
        7.4,
        1.0,
        7.0,
        3.2,
        {
          label: 'Inspect Paintings',
          sublabel:
            state.save.apartmentStage >= 2
              ? 'The paint looks wet. The sky in the canvas is red.'
              : 'Strange clouds and stone arches you do not remember painting.',
          keyHint: 'E',
          actionId: 'paintings',
        },
        () => {
          state.pushToast(
            state.save.apartmentStage >= 2
              ? 'The paintings have shifted since you last woke up.'
              : 'Dreamlike paintings of a monastery above the clouds.',
            'normal',
          );
        },
      );

      // === APARTMENT LIGHT SWITCHES (one per room!) ===
      const apt = state.apartmentState;
      const roomSwitches: {
        key: 'light_bedroom' | 'light_kitchen' | 'light_bathroom' | 'light_empty';
        label: string;
        pos: [number, number, number];
      }[] = [
        { key: 'light_bedroom', label: 'Bedroom Light', pos: [-0.2, 1.38, -2.0] },
        { key: 'light_kitchen', label: 'Kitchen / Hall Light', pos: [0.2, 1.38, -2.0] },
        { key: 'light_bathroom', label: 'Bathroom Light', pos: [4.2, 1.38, -3.1] },
        { key: 'light_empty', label: 'Spare Room Light', pos: [3.7, 1.38, 3.1] },
      ];
      for (const sw of roomSwitches) {
        const isOn = apt[sw.key];
        checkTarget(
          sw.pos[0],
          sw.pos[1],
          sw.pos[2],
          2.6,
          {
            label: isOn ? `Turn Off ${sw.label}` : `Turn On ${sw.label}`,
            sublabel: 'Wall Light Switch',
            keyHint: 'E',
            actionId: `apt_${sw.key}`,
          },
          () => {
            state.toggleApartmentProp(sw.key);
            audioEngine.playPickup(false);
          },
        );
      }

      // === APARTMENT LAMPS ===
      checkTarget(
        -7.85,
        1.1,
        -2.85,
        2.8,
        {
          label: apt.lamp_bedside ? 'Turn Off Bedside Lamp' : 'Turn On Bedside Lamp',
          sublabel: 'Nightstand Lamp',
          keyHint: 'E',
          actionId: 'apt_lamp_bedside',
        },
        () => {
          state.toggleApartmentProp('lamp_bedside');
          audioEngine.playPickup(false);
        },
      );
      checkTarget(
        -1.15,
        1.8,
        5.75,
        2.8,
        {
          label: apt.lamp_floor ? 'Turn Off Floor Lamp' : 'Turn On Floor Lamp',
          sublabel: 'Standing Lamp',
          keyHint: 'E',
          actionId: 'apt_lamp_floor',
        },
        () => {
          state.toggleApartmentProp('lamp_floor');
          audioEngine.playPickup(false);
        },
      );

      // === ALL APARTMENT DRAWERS (open & close smoothly!) ===
      const drawers: {
        key:
          | 'drawer_nightstand'
          | 'drawer_tv_left'
          | 'drawer_tv_right'
          | 'drawer_kitchen_left'
          | 'drawer_kitchen_mid'
          | 'drawer_kitchen_right'
          | 'drawer_bath_left'
          | 'drawer_bath_right';
        name: string;
        pos: [number, number, number];
      }[] = [
        { key: 'drawer_nightstand', name: 'Nightstand Drawer', pos: [-7.55, 0.45, -2.85] },
        { key: 'drawer_tv_left', name: 'Left TV Console Drawer', pos: [-5.25, 0.62, -6.72] },
        { key: 'drawer_tv_right', name: 'Right TV Console Drawer', pos: [-3.95, 0.62, -6.72] },
        { key: 'drawer_kitchen_left', name: 'Left Kitchen Drawer', pos: [0.9, 0.52, -6.35] },
        { key: 'drawer_kitchen_mid', name: 'Middle Kitchen Drawer', pos: [1.9, 0.52, -6.35] },
        { key: 'drawer_kitchen_right', name: 'Right Kitchen Drawer', pos: [2.9, 0.52, -6.35] },
        { key: 'drawer_bath_left', name: 'Left Vanity Drawer', pos: [5.05, 0.46, -6.68] },
        { key: 'drawer_bath_right', name: 'Right Vanity Drawer', pos: [5.05, 0.46, -5.92] },
      ];
      for (const dr of drawers) {
        const isOpen = apt[dr.key];
        checkTarget(
          dr.pos[0],
          dr.pos[1],
          dr.pos[2],
          2.35,
          {
            label: isOpen ? `Close ${dr.name}` : `Open ${dr.name}`,
            sublabel: isOpen ? 'Empty — smells faintly of cedar' : 'Check inside',
            keyHint: 'E',
            actionId: `apt_${dr.key}`,
          },
          () => {
            state.toggleApartmentProp(dr.key);
            audioEngine.playPickup(false);
          },
        );
      }

      // First-visit-only Apartment Easter Egg (or every visit if enabled in 01_GAME_CONFIG/apartment_settings.js!)
      const allowAptEgg =
        !state.save.foundApartmentEgg &&
        (state.save.runsAttempted === 0 || mod.apartment.alwaysShowKitchenDrawerEgg);
      if (apt.drawer_kitchen_mid && allowAptEgg) {
        checkTarget(
          1.9,
          0.52,
          -6.15,
          2.4,
          {
            label: 'Pick up Hidden Dream Egg',
            sublabel: 'A warm pale egg tucked inside the kitchen drawer...',
            keyHint: 'E',
            actionId: 'apt_easter_egg',
          },
          () => {
            state.claimApartmentEasterEgg();
            audioEngine.playPickup(true);
          },
        );
      }

      // === EXTRA INTERACTIVE APARTMENT DETAILS: Kitchen/Bathroom Faucets, Retro Fridge, Toilet Flush ===
      checkTarget(
        2.4,
        1.25,
        -7.0,
        2.6,
        {
          label: apt.faucet_kitchen ? 'Turn Off Kitchen Sink' : 'Turn On Kitchen Sink',
          sublabel: apt.faucet_kitchen ? 'Cold water running' : 'Run tap water',
          keyHint: 'E',
          actionId: 'apt_faucet_kitchen',
        },
        () => {
          state.toggleApartmentProp('faucet_kitchen');
          audioEngine.playPickup(false);
        },
      );
      checkTarget(
        4.6,
        1.18,
        -6.3,
        2.6,
        {
          label: apt.faucet_bathroom ? 'Turn Off Bathroom Sink' : 'Turn On Bathroom Sink',
          sublabel: apt.faucet_bathroom ? 'Water running into basin' : 'Splash cold water on your face',
          keyHint: 'E',
          actionId: 'apt_faucet_bathroom',
        },
        () => {
          const on = state.toggleApartmentProp('faucet_bathroom');
          audioEngine.playPickup(false);
          if (on) state.pushToast('Cold water runs from the brass tap.', 'normal');
        },
      );
      checkTarget(
        0.9,
        1.25,
        -4.2,
        2.7,
        {
          label: apt.fridge_open ? 'Close Refrigerator' : 'Open Refrigerator',
          sublabel: apt.fridge_open ? 'Cold pale light hums softly' : 'Check inside the fridge',
          keyHint: 'E',
          actionId: 'apt_fridge',
        },
        () => {
          const open = state.toggleApartmentProp('fridge_open');
          audioEngine.playDoorUnlock();
          if (open) state.pushToast('A carton of milk, a jar of pickles, and a faint chill.', 'normal');
        },
      );
      checkTarget(
        6.15,
        0.85,
        -7.25,
        2.4,
        {
          label: 'Flush Toilet',
          sublabel: 'Brass tank lever',
          keyHint: 'E',
          actionId: 'apt_toilet',
        },
        () => {
          audioEngine.playPickup(false);
          state.pushToast('The pipes rattle deep inside the building.', 'normal');
        },
      );

      // Open Apartment Charm Closet Paintings — equip/unequip up to 3 Charms!
      if (state.save.ownedCharms.length > 0) {
        const closetSlots: [number, number, number][] = [
          [1.8 - 1.2, 1.8, 9.8 + 1.84],
          [1.8, 1.8, 9.8 + 1.84],
          [1.8 + 1.2, 1.8, 9.8 + 1.84],
          [1.8 - 2.04, 1.8, 9.8 + 0.2],
          [1.8 + 2.04, 1.8, 9.8 + 0.2],
        ];
        state.save.ownedCharms.forEach((cid, idx) => {
          const [cx, cy, cz] = closetSlots[idx % closetSlots.length];
          const def = CHARM_CATALOG[cid];
          const isEq = state.save.equippedCharms.includes(cid);
          checkTarget(
            cx,
            cy,
            cz,
            2.9,
            {
              label: isEq ? `Unequip ${def.name}` : `Equip ${def.name}`,
              sublabel: `${def.description} (${state.save.equippedCharms.length}/3 equipped)`,
              keyHint: 'E',
              actionId: `closet_${cid}`,
            },
            () => {
              state.toggleEquipCharm(cid);
              audioEngine.playPickup(false);
            },
          );
        });
      }
    } else if (state.scene === 'meadow') {
      // Dream Meadow Shop Paintings — buy Crown of Eyes (5 Eggs -> upgrades) & permanent Charms!
      for (const st of MEADOW_SHOP_STATIONS) {
        if (st.kind === 'crown') {
          const cost = getCrownShopCost(state.save.unlockedCrownOfEyes, state.save.crownLevel);
          checkTarget(
            st.position[0],
            2.0,
            st.position[2],
            4.0,
            {
              label: state.save.unlockedCrownOfEyes
                ? `Upgrade Crown of Eyes (Lv ${state.save.crownLevel + 1})`
                : 'Buy Crown of Eyes',
              sublabel: `Cost: ${cost} Dream Eggs (You have ${state.save.eggCurrency})`,
              keyHint: 'E',
              actionId: st.id,
            },
            () => {
              if (state.buyCrownOfEyes()) {
                audioEngine.playPickup(true);
              }
            },
          );
        } else if (st.charmId) {
          const def = CHARM_CATALOG[st.charmId];
          const owned = state.save.ownedCharms.includes(st.charmId);
          checkTarget(
            st.position[0],
            2.0,
            st.position[2],
            4.0,
            {
              label: owned ? `${def.name} (Owned)` : `Buy ${def.name}`,
              sublabel: owned
                ? 'Equip from its painting inside your open Apartment Closet'
                : `${def.description} — Cost: ${def.cost} Eggs`,
              keyHint: 'E',
              actionId: st.id,
            },
            () => {
              if (state.buyCharm(st.charmId!)) {
                audioEngine.playPickup(true);
              }
            },
          );
        }
      }

      // Archway behind player (continues to Dream II between levels, or wakes up to Apartment)
      checkTarget(
        0,
        1.8,
        9,
        3.6,
        {
          label: state.meadowNextScene === 'dream2' ? 'Enter Dream II — Sunken Ruins' : 'Wake Up Now',
          sublabel:
            state.meadowNextScene === 'dream2'
              ? 'Descend into the underwater ruins'
              : 'Return to Apartment 14B',
          keyHint: 'E',
          actionId: 'meadow_wake',
        },
        () => {
          state.leaveMeadow();
        },
      );
    } else if ((state.scene === 'dream1' || state.scene === 'dream2') && state.dream) {
      // Pickups
      for (const p of state.dream.pickups) {
        if (p.collected) continue;
        const def = ITEM_CATALOG[p.itemId];
        checkTarget(
          p.position.x,
          p.position.y,
          p.position.z,
          2.8,
          {
            label: `Pick up ${def.name}`,
            sublabel:
              p.itemId === 'egg'
                ? 'Feed to one of the three Floor Mouths'
                : undefined,
            keyHint: 'E',
            actionId: p.id,
          },
          () => {
            state.collectPickup(p.id);
            audioEngine.playPickup(p.itemId === 'egg');
          },
        );
      }

      // Chests
      for (const c of state.dream.chests) {
        if (c.opened) continue;
        const req = ITEM_CATALOG[c.requiredKey];
        checkTarget(
          c.position.x,
          c.position.y + 0.6,
          c.position.z,
          2.9,
          {
            label: `Open ${c.color.toUpperCase()} Chest`,
            sublabel: state.hasItem(c.requiredKey) ? `Use ${req.name}` : `Requires ${req.name}`,
            keyHint: 'E',
            actionId: c.id,
          },
          () => {
            if (state.openChest(c.id)) {
              audioEngine.playDoorUnlock();
            }
          },
        );
      }

      // Surreal Neutral Dream Creatures (commune with E for a gift & -12% Terror!)
      for (const nc of state.dream.neutralCreatures ?? []) {
        if (nc.interacted) continue;
        checkTarget(
          nc.position.x,
          nc.position.y + 1.4,
          nc.position.z,
          3.8,
          {
            label: `Commune with ${nc.name}`,
            sublabel: 'Receive a dream gift & calm your Terror',
            keyHint: 'E',
            actionId: nc.id,
          },
          () => {
            state.interactNeutralCreature(nc.id);
            audioEngine.playPickup(false);
          },
        );
      }

      // Floor Mouths (shared across ALL Dreams & all vertical floors!)
      for (const m of state.dream.mouths) {
        if (m.fed) continue;
        const hasEgg = state.hasItem('egg');
        checkTarget(
          m.position.x,
          m.position.y + 0.45,
          m.position.z,
          3.4,
          {
            label: hasEgg ? 'Feed Dream Egg to Floor Mouth' : 'Floor Mouth',
            sublabel: hasEgg ? `Mouths fed: ${state.eggsFed}/3` : 'Requires a Dream Egg',
            keyHint: 'E',
            actionId: m.id,
          },
          () => {
            if (state.feedMouth(m.id)) {
              audioEngine.playMouthFeed();
            }
          },
        );
      }

      // Symbol Clues on walls
      for (const cl of state.dream.symbolClues) {
        if (cl.discovered) continue;
        checkTarget(
          cl.position.x,
          cl.position.y,
          cl.position.z,
          3.3,
          {
            label: 'Examine Carved Symbol',
            sublabel: 'Record rune for the Symbol Door',
            keyHint: 'E',
            actionId: cl.id,
          },
          () => {
            state.discoverSymbol(cl.id, cl.symbolIndex);
            audioEngine.playPickup(false);
          },
        );
      }

      // Doors (Puzzle Doors + Exit Gate)
      for (const d of state.dream.doors) {
        if (d.unlocked && d.type !== 'wooden_exit' && d.type !== 'torii_exit') continue;

        if (d.type === 'wooden_exit' || d.type === 'torii_exit') {
          checkTarget(
            d.position.x,
            d.position.y + 1.8,
            d.position.z,
            3.3,
            {
              label:
                d.type === 'torii_exit'
                  ? d.unlocked
                    ? 'Step Through Crimson Torii Exit'
                    : 'Sealed Crimson Torii Gate'
                  : d.unlocked
                    ? 'Open Wooden Exit Door'
                    : 'Sealed Wooden Exit Door',
              sublabel: d.unlocked
                ? d.type === 'torii_exit'
                  ? 'Escape Dream II'
                  : 'Escape Dream I'
                : d.type === 'torii_exit'
                  ? `Offer all 3 Spirit Bells to unlock (${state.eggsFed}/3)`
                  : `Feed all 3 Mouths to unlock (${state.eggsFed}/3)`,
              keyHint: 'E',
              actionId: d.id,
            },
            () => {
              if (!d.unlocked) {
                state.pushToast(
                  d.type === 'torii_exit'
                    ? `The Torii Gate remains sealed. Offer all 3 Spirit Bells (${state.eggsFed}/3).`
                    : `The exit remains sealed. Feed all 3 Mouths (${state.eggsFed}/3).`,
                  'warning',
                );
              } else {
                audioEngine.playDoorUnlock();
                state.returnToApartment('escape');
              }
            },
          );
          continue;
        }

        const doorLabels: Record<string, { title: string; req: string }> = {
          dark_cloud: { title: 'Dark Cloud Door', req: 'Requires Thunderbolt' },
          trap_door: { title: 'Monastery Trap Door', req: 'Requires 3 Monastery Candles' },
          stone_wall: { title: 'Sealed Stone Wall', req: 'Requires Small Angel Statue' },
          symbol_door: { title: 'Symbol Door', req: 'Enter 3 correct runes' },
          beetle_door: { title: 'Giant Beetle Door', req: 'Requires Golden Sword' },
          bamboo_gate: { title: 'Cursed Bamboo Gate', req: 'Requires Jade Sickle' },
          paper_shoji: { title: 'Haunted Shoji Screen', req: 'Requires 3 Ofuda Talismans' },
          oni_gate: { title: 'Giant Oni Gate', req: 'Requires Kitsune Mask' },
        };
        const info = doorLabels[d.type];

        checkTarget(
          d.position.x,
          d.position.y + 1.8,
          d.position.z,
          3.4,
          {
            label: info.title,
            sublabel: info.req,
            keyHint: 'E',
            actionId: d.id,
          },
          () => {
            if (d.type === 'dark_cloud') {
              if (state.consumeItem('thunderbolt', 1)) {
                state.unlockDoor(d.id);
                audioEngine.playDoorUnlock();
                state.pushToast('Thunderbolt shattered the Dark Cloud Door!', 'discovery');
              } else {
                state.pushToast('Requires a Thunderbolt.', 'warning');
              }
            } else if (d.type === 'trap_door') {
              if (state.consumeItem('candle', 3)) {
                state.unlockDoor(d.id);
                audioEngine.playDoorUnlock();
                state.pushToast('Three candles unsealed the Monastery Trap Door!', 'discovery');
              } else {
                state.pushToast(`Requires 3 Monastery Candles (have ${state.getItemCount('candle')}/3).`, 'warning');
              }
            } else if (d.type === 'stone_wall') {
              if (state.consumeItem('small_angel_statue', 1)) {
                state.unlockDoor(d.id);
                audioEngine.playDoorUnlock();
                state.pushToast('The Small Angel Statue sank into the pedestal. The wall parted!', 'discovery');
              } else {
                state.pushToast('Requires the Small Angel Statue (found near stone statues).', 'warning');
              }
            } else if (d.type === 'beetle_door') {
              if (state.consumeItem('golden_sword', 1)) {
                state.unlockDoor(d.id);
                audioEngine.playDoorUnlock();
                state.pushToast('You struck the Giant Scarab — it flew away!', 'discovery');
              } else {
                state.pushToast('Requires the Golden Sword.', 'warning');
              }
            } else if (d.type === 'bamboo_gate') {
              if (state.consumeItem('jade_sickle', 1)) {
                state.unlockDoor(d.id);
                audioEngine.playDoorUnlock();
                state.pushToast('The Jade Sickle sliced through the cursed bamboo!', 'discovery');
              } else {
                state.pushToast('Requires the Jade Sickle.', 'warning');
              }
            } else if (d.type === 'paper_shoji') {
              if (state.consumeItem('ofuda_talisman', 3)) {
                state.unlockDoor(d.id);
                audioEngine.playDoorUnlock();
                state.pushToast('Three Ofuda Talismans banished the Haunted Shoji Screen!', 'discovery');
              } else {
                state.pushToast(`Requires 3 Ofuda Talismans (have ${state.getItemCount('ofuda_talisman')}/3).`, 'warning');
              }
            } else if (d.type === 'oni_gate') {
              if (state.consumeItem('kitsune_mask', 1)) {
                state.unlockDoor(d.id);
                audioEngine.playDoorUnlock();
                state.pushToast('The Giant Oni Gate bowed to the Kitsune Mask and opened!', 'discovery');
              } else {
                state.pushToast('Requires the Kitsune Mask.', 'warning');
              }
            } else if (d.type === 'symbol_door') {
              state.openSymbolPuzzle(d.id);
            }
          },
        );
      }
    }

    interactActionRef.current = bestAction;
    const prevId = state.interactPrompt?.actionId ?? null;
    const nextId = (bestPrompt as InteractPrompt | null)?.actionId ?? null;
    if (prevId !== nextId) {
      state.setInteractPrompt(bestPrompt);
    }
  });

  return null;
}
