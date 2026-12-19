import { useEffect } from 'react';
import { GameCanvas } from '@/game/GameCanvas';
import { useGameStore } from '@/game/store';
import { GameHUD, TerrorOverlays, QUICK_ITEMS } from '@/components/hud/GameHUD';
import { TitleOverlay } from '@/components/hud/TitleOverlay';
import { InventoryModal } from '@/components/hud/InventoryModal';
import { SymbolDoorModal } from '@/components/hud/SymbolDoorModal';
import { DreamSelectModal } from '@/components/hud/DreamSelectModal';
import { TransitionOverlay } from '@/components/hud/TransitionOverlay';
import { PauseOverlay } from '@/components/hud/PauseOverlay';

function useGlobalKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useGameStore.getState();
      if (e.code === 'Tab' || e.code === 'KeyI') {
        if (s.phase === 'playing' || s.phase === 'inventory') {
          e.preventDefault();
          if (s.phase === 'playing') {
            if (document.pointerLockElement) document.exitPointerLock();
            s.setPhase('inventory');
          } else s.setPhase('playing');
        } else if (e.code === 'Tab') e.preventDefault();
        return;
      }
      if (e.code === 'Escape') {
        if (s.phase === 'paused' || s.phase === 'inventory' || s.phase === 'dream_select') s.setPhase('playing');
        else if (s.phase === 'symbol_puzzle') s.setPhase('playing');
        else if (s.phase === 'playing' && !document.pointerLockElement && !s.pointerLocked) s.setPhase('paused');
        return;
      }
      if (s.phase === 'playing' && /^Digit[1-6]$/.test(e.code)) {
        const owned = QUICK_ITEMS.filter((id) => id !== 'crown_of_eyes' && s.inventory.some((i) => i.id === id));
        const id = owned[Number(e.code.slice(5)) - 1];
        if (id) s.useItem(id);
      }
    };
    const onLockChange = () => {
      const s = useGameStore.getState();
      // Browser consumes Esc when releasing pointer lock: treat unlock during play as pause
      if (!document.pointerLockElement && s.phase === 'playing' && s.pointerLocked) s.setPhase('paused');
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, []);
}

function App() {
  useGlobalKeys();
  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0b0a0e]">
      <div className="absolute inset-0"><GameCanvas /></div>
      <TerrorOverlays />
      <GameHUD />
      <InventoryModal />
      <SymbolDoorModal />
      <DreamSelectModal />
      <PauseOverlay />
      <TitleOverlay />
      <TransitionOverlay />
    </div>
  );
}

export default App;
