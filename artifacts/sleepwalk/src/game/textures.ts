import * as THREE from 'three';

function makeTiledCanvas(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Stylized painterly hardwood floorboards (Hello Neighbor warm-cartoon woodgrain) */
export function createWoodPlankTexture(repeatX = 5, repeatY = 5): THREE.CanvasTexture {
  return makeTiledCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#4f3828';
      ctx.fillRect(0, 0, s, s);
      const planks = 6;
      const ph = s / planks;
      const tones = ['#543b2a', '#493223', '#5c412e', '#452f20', '#573d2b', '#4d3525'];

      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        ctx.fillStyle = tones[i % tones.length];
        ctx.fillRect(0, y, s, ph - 2);

        // Stylized wood grain waves
        ctx.strokeStyle = 'rgba(28, 17, 10, 0.28)';
        ctx.lineWidth = 2;
        for (let g = 0; g < 3; g++) {
          ctx.beginPath();
          const gy = y + 8 + g * ((ph - 14) / 3);
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(s * 0.33, gy + (g % 2 === 0 ? 4 : -4), s * 0.66, gy - (g % 2 === 0 ? 3 : -3), s, gy);
          ctx.stroke();
        }

        // Plank seam & staggered vertical joint
        ctx.fillStyle = '#24160e';
        ctx.fillRect(0, y + ph - 2, s, 2);
        const jointX = ((i * 97 + 43) % (s - 20)) + 10;
        ctx.fillRect(jointX, y, 2, ph);
      }
    },
    repeatX,
    repeatY,
  );
}

/** Stylized warm wood furniture grain */
export function createFurnitureWoodTexture(base = '#593b27', dark = '#3d2618'): THREE.CanvasTexture {
  return makeTiledCanvas(
    128,
    (ctx, s) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = dark;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 3;
      for (let y = 6; y < s; y += 12) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(s * 0.5, y + ((y % 24 === 6) ? 6 : -6), s, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    1,
    1,
  );
}

/** Clean vintage vertical-striped apartment wallpaper (tiles seamlessly in world space) */
export function createWallpaperTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  return makeTiledCanvas(
    256,
    (ctx, s) => {
      // Warm cream-oatmeal base
      ctx.fillStyle = '#d6cebe';
      ctx.fillRect(0, 0, s, s);

      // Two clean, evenly spaced vertical stripe bands per tile
      const stripeW = s / 4; // 64px broad stripe, 64px cream gap -> 2 full cycles per 256px
      for (let i = 0; i < 2; i++) {
        const x = i * (stripeW * 2);
        // Muted sage-taupe broad vertical stripe
        ctx.fillStyle = '#bab4a0';
        ctx.fillRect(x, 0, stripeW, s);

        // Crisp fine pinstripe accents flanking the broad stripe
        ctx.fillStyle = '#a39d88';
        ctx.fillRect(x, 0, 3, s);
        ctx.fillRect(x + stripeW - 3, 0, 3, s);

        // Subtle pale highlight center thread inside the cream band
        ctx.fillStyle = '#e3dccd';
        ctx.fillRect(x + stripeW + stripeW * 0.5 - 2, 0, 4, s);
      }

      // Very subtle matte woven paper grain
      ctx.fillStyle = 'rgba(70, 58, 44, 0.035)';
      for (let y = 0; y < s; y += 6) {
        ctx.fillRect(0, y, s, 1);
      }
    },
    repeatX,
    repeatY,
  );
}

/** Cozy patterned woven bedroom rug */
export function createRugTexture(): THREE.CanvasTexture {
  return makeTiledCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#6b4238';
      ctx.fillRect(0, 0, s, s);

      // Ornate stylized borders
      ctx.strokeStyle = '#c49d62';
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, s - 28, s - 28);

      ctx.strokeStyle = '#3d2824';
      ctx.lineWidth = 6;
      ctx.strokeRect(28, 28, s - 56, s - 56);

      // Diamond motif in center
      ctx.fillStyle = '#523430';
      ctx.fillRect(36, 36, s - 72, s - 72);

      ctx.strokeStyle = 'rgba(218, 184, 122, 0.45)';
      ctx.lineWidth = 3;
      for (let y = 56; y <= s - 56; y += 36) {
        for (let x = 56; x <= s - 56; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, y - 12);
          ctx.lineTo(x + 12, y);
          ctx.lineTo(x, y + 12);
          ctx.lineTo(x - 12, y);
          ctx.closePath();
          ctx.stroke();
        }
      }
    },
    1,
    1,
  );
}

/** Soft quilted blanket / duvet weave */
export function createQuiltTexture(base = '#3a516e', stitch = '#26384f'): THREE.CanvasTexture {
  return makeTiledCanvas(
    128,
    (ctx, s) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = stitch;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.45;
      for (let i = -s; i < s * 2; i += 24) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + s, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i + s, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    3,
    3,
  );
}

/** Crisp vintage bathroom checker tiles */
export function createBathroomTileTexture(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  return makeTiledCanvas(
    128,
    (ctx, s) => {
      const half = s / 2;
      ctx.fillStyle = '#d6dfe3';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#9fb0ba';
      ctx.fillRect(0, 0, half, half);
      ctx.fillRect(half, half, half, half);

      ctx.strokeStyle = '#6c7b85';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, half, half);
      ctx.strokeRect(half, 0, half, half);
      ctx.strokeRect(0, half, half, half);
      ctx.strokeRect(half, half, half, half);
    },
    repeatX,
    repeatY,
  );
}

/** Stylized painterly carved limestone ashlar blocks for Dream 1 Cloud Monastery walls */
export function createMonasteryStoneTexture(repeatX = 2, repeatY = 1): THREE.CanvasTexture {
  return makeTiledCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#e8e2d5';
      ctx.fillRect(0, 0, s, s);

      const rows = 6;
      const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rh;
        const offset = (r % 2) * 32;
        for (let x = -32; x < s + 32; x += 64) {
          const shade = ((r * 7 + x) % 3) * 6;
          ctx.fillStyle = `rgb(${232 - shade}, ${225 - shade}, ${212 - shade})`;
          ctx.fillRect(x + offset + 2, y + 2, 60, rh - 4);
        }
        // Subtle mortar groove
        ctx.fillStyle = 'rgba(110, 98, 84, 0.25)';
        ctx.fillRect(0, y, s, 2);
      }
    },
    repeatX,
    repeatY,
  );
}

/** Stylized raked Japanese Zen garden gravel with concentric ripple grooves */
export function createZenSandTexture(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return makeTiledCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#d4cec2';
      ctx.fillRect(0, 0, s, s);

      // Gentle raked parallel wave grooves
      ctx.strokeStyle = 'rgba(120, 112, 98, 0.36)';
      ctx.lineWidth = 4;
      for (let y = 8; y < s; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(s * 0.25, y + 6, s * 0.75, y - 6, s, y);
        ctx.stroke();
      }

      // Subtle concentric Zen stone ripples in center
      ctx.strokeStyle = 'rgba(105, 98, 86, 0.32)';
      ctx.lineWidth = 3;
      for (const r of [24, 42, 60]) {
        ctx.beginPath();
        ctx.arc(s / 2, s / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    repeatX,
    repeatY,
  );
}
