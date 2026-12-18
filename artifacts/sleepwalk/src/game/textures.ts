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

/** Subtle vintage apartment striped plaster wallpaper */
export function createWallpaperTexture(repeatX = 6, repeatY = 2): THREE.CanvasTexture {
  return makeTiledCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#cfc5b4';
      ctx.fillRect(0, 0, s, s);

      // Soft vertical vintage stripes
      ctx.fillStyle = 'rgba(130, 115, 95, 0.14)';
      for (let x = 0; x < s; x += 32) {
        ctx.fillRect(x, 0, 14, s);
      }

      // Subtle painterly plaster mottling
      for (let i = 0; i < 120; i++) {
        const px = (i * 73) % s;
        const py = (i * 131) % s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.08)' : 'rgba(60,48,36,0.06)';
        ctx.fillRect(px, py, 12 + (i % 14), 8 + (i % 10));
      }

      // Warm dark wainscot/baseboard hint at bottom edge
      ctx.fillStyle = '#4a3526';
      ctx.fillRect(0, s - 16, s, 16);
      ctx.fillStyle = '#36251a';
      ctx.fillRect(0, s - 18, s, 3);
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

/** Stylized weathered monastery flagstone floor tiles */
export function createMonasteryFloorTexture(repeatX = 3, repeatY = 3): THREE.CanvasTexture {
  return makeTiledCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#dcd4c5';
      ctx.fillRect(0, 0, s, s);
      const half = s / 2;
      const shades = ['#ded6c7', '#d4cbb9', '#d6cebe', '#e0d9cb'];
      for (let ry = 0; ry < 2; ry++) {
        for (let rx = 0; rx < 2; rx++) {
          ctx.fillStyle = shades[ry * 2 + rx];
          ctx.fillRect(rx * half + 3, ry * half + 3, half - 6, half - 6);
        }
      }
      ctx.strokeStyle = 'rgba(105, 92, 76, 0.3)';
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, half, half);
      ctx.strokeRect(half, 0, half, half);
      ctx.strokeRect(0, half, half, half);
      ctx.strokeRect(half, half, half, half);
    },
    repeatX,
    repeatY,
  );
}
