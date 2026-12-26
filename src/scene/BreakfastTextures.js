import * as THREE from 'three';

let cachedBreakfastTextures = null;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates all procedural PBR CanvasTextures for the Morning Breakfast Counter
 * diorama and sunlit kitchen backsplash (zero external network requests / 404s).
 */
export function getBreakfastTextures() {
  if (cachedBreakfastTextures) return cachedBreakfastTextures;

  // -------------------------------------------------------------------------
  // 1. BUTCHER-BLOCK HONEY OAK COUNTERTOP (1024x512 albedo + bump + roughness)
  // -------------------------------------------------------------------------
  const bw = 1024;
  const bh = 512;
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = bw;
  woodCanvas.height = bh;
  const wCtx = woodCanvas.getContext('2d');

  const woodBumpCanvas = document.createElement('canvas');
  woodBumpCanvas.width = bw;
  woodBumpCanvas.height = bh;
  const wbCtx = woodBumpCanvas.getContext('2d');

  const woodRoughCanvas = document.createElement('canvas');
  woodRoughCanvas.width = bw;
  woodRoughCanvas.height = bh;
  const wrCtx = woodRoughCanvas.getContext('2d');

  const rand = seededRand(4219);
  const rows = 18;
  const rowH = bh / rows;

  const oakPalette = [
    [164, 114, 68],
    [148, 98, 56],
    [176, 126, 78],
    [136, 88, 48],
    [158, 108, 62],
    [182, 134, 84],
  ];

  for (let r = 0; r < rows; r++) {
    let x = 0;
    const y0 = r * rowH;
    // Stagger stave joins
    let firstSeg = true;
    while (x < bw) {
      const segW = firstSeg ? 70 + Math.floor(rand() * 190) : 130 + Math.floor(rand() * 240);
      firstSeg = false;
      const w = Math.min(segW, bw - x);
      const baseCol = oakPalette[Math.floor(rand() * oakPalette.length)];
      const tint = (rand() - 0.5) * 18;
      const br = Math.round(THREE.MathUtils.clamp(baseCol[0] + tint, 110, 200));
      const bg = Math.round(THREE.MathUtils.clamp(baseCol[1] + tint * 0.9, 74, 152));
      const bb = Math.round(THREE.MathUtils.clamp(baseCol[2] + tint * 0.75, 42, 104));

      wCtx.fillStyle = `rgb(${br},${bg},${bb})`;
      wCtx.fillRect(x, y0, w, rowH);

      const roughBase = Math.round(118 + rand() * 42);
      wrCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
      wrCtx.fillRect(x, y0, w, rowH);

      wbCtx.fillStyle = 'rgb(132,132,132)';
      wbCtx.fillRect(x, y0, w, rowH);

      // Organic longitudinal wood grain streaks
      const grainLines = 14;
      for (let g = 0; g < grainLines; g++) {
        const gy = y0 + (g / grainLines) * rowH + rand() * 2;
        const dark = rand() > 0.35;
        const alpha = 0.12 + rand() * 0.20;
        wCtx.strokeStyle = dark
          ? `rgba(${Math.max(40, br - 56)},${Math.max(24, bg - 44)},${Math.max(12, bb - 30)},${alpha})`
          : `rgba(${Math.min(235, br + 24)},${Math.min(200, bg + 20)},${Math.min(160, bb + 16)},${alpha * 0.65})`;
        wCtx.lineWidth = 0.7 + rand() * 1.4;
        wCtx.beginPath();
        wCtx.moveTo(x, gy);
        const waveA = (rand() - 0.5) * 3.2;
        const waveB = (rand() - 0.5) * 3.2;
        wCtx.bezierCurveTo(x + w * 0.33, gy + waveA, x + w * 0.66, gy + waveB, x + w, gy);
        wCtx.stroke();

        wbCtx.strokeStyle = dark ? 'rgba(84,84,84,0.38)' : 'rgba(164,164,164,0.24)';
        wbCtx.lineWidth = 0.9;
        wbCtx.beginPath();
        wbCtx.moveTo(x, gy);
        wbCtx.lineTo(x + w, gy);
        wbCtx.stroke();
      }

      // Crisp subtle end-joint seam
      wCtx.fillStyle = 'rgba(56,34,16,0.42)';
      wCtx.fillRect(x, y0, 1.4, rowH);
      wbCtx.fillStyle = 'rgb(64,64,64)';
      wbCtx.fillRect(x, y0, 1.6, rowH);

      x += w;
    }

    // Subtle horizontal stave seam
    wCtx.fillStyle = 'rgba(56,34,16,0.34)';
    wCtx.fillRect(0, y0, bw, 1.3);
    wbCtx.fillStyle = 'rgb(70,70,70)';
    wbCtx.fillRect(0, y0, bw, 1.5);
  }

  const butcherBlockTex = new THREE.CanvasTexture(woodCanvas);
  butcherBlockTex.colorSpace = THREE.SRGBColorSpace;
  butcherBlockTex.wrapS = THREE.RepeatWrapping;
  butcherBlockTex.wrapT = THREE.RepeatWrapping;
  butcherBlockTex.anisotropy = 8;

  const butcherBlockBumpTex = new THREE.CanvasTexture(woodBumpCanvas);
  butcherBlockBumpTex.wrapS = THREE.RepeatWrapping;
  butcherBlockBumpTex.wrapT = THREE.RepeatWrapping;

  const butcherBlockRoughTex = new THREE.CanvasTexture(woodRoughCanvas);
  butcherBlockRoughTex.wrapS = THREE.RepeatWrapping;
  butcherBlockRoughTex.wrapT = THREE.RepeatWrapping;

  // -------------------------------------------------------------------------
  // 2. GLOSSY CREAM SUBWAY TILE BACKSPLASH (512x512 albedo + bump)
  // -------------------------------------------------------------------------
  const tw = 512;
  const th = 512;
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = tw;
  tileCanvas.height = th;
  const tCtx = tileCanvas.getContext('2d');

  const tileBumpCanvas = document.createElement('canvas');
  tileBumpCanvas.width = tw;
  tileBumpCanvas.height = th;
  const tbCtx = tileBumpCanvas.getContext('2d');

  // Warm stone grout base for crisp subway-tile definition
  tCtx.fillStyle = '#aba092';
  tCtx.fillRect(0, 0, tw, th);
  tbCtx.fillStyle = 'rgb(44,44,44)';
  tbCtx.fillRect(0, 0, tw, th);

  const tRand = seededRand(8821);
  const tRows = 8;
  const tCols = 4;
  const cellW = tw / tCols;
  const cellH = th / tRows;
  const grout = 6;

  for (let r = 0; r < tRows; r++) {
    const offset = r % 2 === 1 ? cellW * 0.5 : 0;
    for (let c = -1; c <= tCols; c++) {
      const tx = c * cellW + offset + grout * 0.5;
      const ty = r * cellH + grout * 0.5;
      const ww = cellW - grout;
      const hh = cellH - grout;

      const delta = (tRand() - 0.5) * 14;
      const cr = Math.round(226 + delta);
      const cg = Math.round(218 + delta);
      const cb = Math.round(206 + delta);

      const tileGrad = tCtx.createLinearGradient(tx, ty, tx, ty + hh);
      tileGrad.addColorStop(0.0, `rgb(${Math.min(255, cr + 10)},${Math.min(255, cg + 10)},${Math.min(255, cb + 10)})`);
      tileGrad.addColorStop(0.55, `rgb(${cr},${cg},${cb})`);
      tileGrad.addColorStop(1.0, `rgb(${cr - 14},${cg - 14},${cb - 15})`);
      tCtx.fillStyle = tileGrad;
      tCtx.beginPath();
      tCtx.roundRect(tx, ty, ww, hh, 4);
      tCtx.fill();

      // Subtle glossy highlight bevel along top edge
      tCtx.strokeStyle = 'rgba(255,255,255,0.65)';
      tCtx.lineWidth = 1.8;
      tCtx.beginPath();
      tCtx.moveTo(tx + 5, ty + 2);
      tCtx.lineTo(tx + ww - 5, ty + 2);
      tCtx.stroke();

      tbCtx.fillStyle = 'rgb(232,232,232)';
      tbCtx.beginPath();
      tbCtx.roundRect(tx + 2, ty + 2, ww - 4, hh - 4, 4);
      tbCtx.fill();
    }
  }

  const subwayTileTex = new THREE.CanvasTexture(tileCanvas);
  subwayTileTex.colorSpace = THREE.SRGBColorSpace;
  subwayTileTex.wrapS = THREE.RepeatWrapping;
  subwayTileTex.wrapT = THREE.RepeatWrapping;
  subwayTileTex.repeat.set(3.5, 1.4);
  subwayTileTex.anisotropy = 8;

  const subwayTileBumpTex = new THREE.CanvasTexture(tileBumpCanvas);
  subwayTileBumpTex.wrapS = THREE.RepeatWrapping;
  subwayTileBumpTex.wrapT = THREE.RepeatWrapping;
  subwayTileBumpTex.repeat.set(3.5, 1.4);

  // -------------------------------------------------------------------------
  // 3. WOVEN STRIPED LINEN PLACEMAT (512x512)
  // -------------------------------------------------------------------------
  const pmCanvas = document.createElement('canvas');
  pmCanvas.width = 512;
  pmCanvas.height = 512;
  const pmCtx = pmCanvas.getContext('2d');

  pmCtx.fillStyle = '#e7dcc9';
  pmCtx.fillRect(0, 0, 512, 512);

  // Warp & weft woven linen threads
  for (let i = 0; i < 512; i += 4) {
    pmCtx.fillStyle = i % 8 === 0 ? 'rgba(182, 164, 138, 0.25)' : 'rgba(255, 250, 240, 0.22)';
    pmCtx.fillRect(0, i, 512, 2);
    pmCtx.fillStyle = i % 8 === 0 ? 'rgba(170, 152, 128, 0.20)' : 'rgba(250, 244, 232, 0.18)';
    pmCtx.fillRect(i, 0, 2, 512);
  }

  // Warm terracotta & sage morning café accent stripes near left & right borders
  const stripeBands = [
    [32, 16, '#c46342'],
    [54, 6, '#c46342'],
    [72, 10, '#4f6d61'],
    [430, 10, '#4f6d61'],
    [452, 6, '#c46342'],
    [464, 16, '#c46342'],
  ];
  for (const [sy, sh, col] of stripeBands) {
    pmCtx.fillStyle = col;
    pmCtx.globalAlpha = 0.85;
    pmCtx.fillRect(0, sy, 512, sh);
  }
  pmCtx.globalAlpha = 1.0;

  // Fine top/bottom stitched hems
  pmCtx.strokeStyle = 'rgba(120, 96, 72, 0.35)';
  pmCtx.setLineDash([6, 4]);
  pmCtx.lineWidth = 2;
  pmCtx.strokeRect(10, 10, 492, 492);
  pmCtx.setLineDash([]);

  const placematTex = new THREE.CanvasTexture(pmCanvas);
  placematTex.colorSpace = THREE.SRGBColorSpace;
  placematTex.anisotropy = 8;

  // -------------------------------------------------------------------------
  // 4. LATTE ART ROSETTA / HEART CREMA (512x512)
  // -------------------------------------------------------------------------
  function createCoffeeTopTexture(variant = 'rosetta') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const base = ctx.createRadialGradient(256, 256, 24, 256, 256, 256);
    if (variant === 'espresso') {
      base.addColorStop(0.0, '#6a3c1f');
      base.addColorStop(0.55, '#4c2814');
      base.addColorStop(0.86, '#8f5932');
      base.addColorStop(1.0, '#2a150b');
    } else {
      base.addColorStop(0.0, '#965c32');
      base.addColorStop(0.65, '#7e4824');
      base.addColorStop(0.92, '#5a3017');
      base.addColorStop(1.0, '#3d1e0e');
    }
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle micro-foam crema speckles
    const fRand = seededRand(variant === 'heart' ? 303 : 909);
    for (let i = 0; i < 600; i++) {
      const a = fRand() * Math.PI * 2;
      const rad = 110 + fRand() * 135;
      const fx = 256 + Math.cos(a) * rad;
      const fy = 256 + Math.sin(a) * rad;
      ctx.fillStyle = `rgba(224, 185, 138, ${0.08 + fRand() * 0.22})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 1 + fRand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (variant === 'heart') {
      // Classic velvety cappuccino heart
      ctx.fillStyle = '#f6ecdd';
      ctx.save();
      ctx.translate(256, 268);
      ctx.beginPath();
      ctx.moveTo(0, 108);
      ctx.bezierCurveTo(-150, 22, -162, -110, -68, -118);
      ctx.bezierCurveTo(-24, -120, -6, -84, 0, -58);
      ctx.bezierCurveTo(6, -84, 24, -120, 68, -118);
      ctx.bezierCurveTo(162, -110, 150, 22, 0, 108);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(130, 76, 40, 0.28)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(256, 226, 62, 0.4, Math.PI - 0.4);
      ctx.stroke();
    } else if (variant === 'rosetta') {
      // Layered latte art rosetta leaf
      ctx.fillStyle = '#f7ede0';
      for (let i = 0; i < 7; i++) {
        const py = 148 + i * 32;
        const spread = 128 - Math.abs(i - 2.6) * 24;
        ctx.save();
        ctx.translate(256, py);
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(24, spread), 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Small crown heart on top
      ctx.beginPath();
      ctx.ellipse(234, 128, 28, 24, -0.35, 0, Math.PI * 2);
      ctx.ellipse(278, 128, 28, 24, 0.35, 0, Math.PI * 2);
      ctx.fill();
      // Pull-through crema stem
      ctx.strokeStyle = '#9a5f34';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(256, 122);
      ctx.lineTo(256, 378);
      ctx.stroke();
    } else {
      // Espresso crema ring swirl
      ctx.strokeStyle = 'rgba(218, 174, 118, 0.55)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(256, 256, 148, 0.2, Math.PI * 1.75);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  const latteRosettaTex = createCoffeeTopTexture('rosetta');
  const latteHeartTex = createCoffeeTopTexture('heart');
  const espressoCremaTex = createCoffeeTopTexture('espresso');

  // -------------------------------------------------------------------------
  // 5. SPECKLED STONEWARE CERAMIC GLAZE (512x512)
  // -------------------------------------------------------------------------
  function createSpeckledCeramicTexture(baseHex, speckleHex, rimBandHex = null) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    const sRand = seededRand(baseHex.length * 133 + (rimBandHex ? 71 : 17));
    for (let i = 0; i < 950; i++) {
      const sx = sRand() * 512;
      const sy = sRand() * 512;
      ctx.fillStyle = speckleHex;
      ctx.globalAlpha = 0.25 + sRand() * 0.45;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.8 + sRand() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    if (rimBandHex) {
      ctx.fillStyle = rimBandHex;
      ctx.fillRect(0, 0, 512, 34);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    return tex;
  }

  const creamCeramicTex = createSpeckledCeramicTexture('#f4ede1', '#7d6852');
  const terracottaCeramicTex = createSpeckledCeramicTexture('#c96a46', '#6d3520');
  const sageCeramicTex = createSpeckledCeramicTexture('#7e9c88', '#415949');
  const cobaltCeramicTex = createSpeckledCeramicTexture('#f4f0e7', '#6c7a89', '#2b548f');

  // -------------------------------------------------------------------------
  // 6. ARTISAN GOLDEN TOAST SLICE TEXTURE (512x512)
  // -------------------------------------------------------------------------
  const toastCanvas = document.createElement('canvas');
  toastCanvas.width = 512;
  toastCanvas.height = 512;
  const tsCtx = toastCanvas.getContext('2d');

  // Golden-amber toasted bread gradient
  const tsGrad = tsCtx.createRadialGradient(256, 270, 30, 256, 270, 270);
  tsGrad.addColorStop(0.0, '#d89b48');
  tsGrad.addColorStop(0.65, '#c57f30');
  tsGrad.addColorStop(0.92, '#8b4a1b');
  tsGrad.addColorStop(1.0, '#693412');
  tsCtx.fillStyle = tsGrad;
  tsCtx.fillRect(0, 0, 512, 512);

  // Porous toasted bread crumb holes & darker toasted specks
  const tr = seededRand(5150);
  for (let i = 0; i < 1400; i++) {
    const px = tr() * 512;
    const py = tr() * 512;
    const rad = 1.5 + tr() * 6.5;
    tsCtx.fillStyle = tr() > 0.25 ? 'rgba(98, 48, 16, 0.28)' : 'rgba(244, 200, 122, 0.26)';
    tsCtx.beginPath();
    tsCtx.ellipse(px, py, rad, rad * (0.6 + tr() * 0.5), tr() * Math.PI, 0, Math.PI * 2);
    tsCtx.fill();
  }

  const toastTex = new THREE.CanvasTexture(toastCanvas);
  toastTex.colorSpace = THREE.SRGBColorSpace;
  toastTex.anisotropy = 8;

  // -------------------------------------------------------------------------
  // 7. CRISPY BACON STRIP TEXTURE (256x128)
  // -------------------------------------------------------------------------
  const baconCanvas = document.createElement('canvas');
  baconCanvas.width = 256;
  baconCanvas.height = 128;
  const bcCtx = baconCanvas.getContext('2d');
  bcCtx.fillStyle = '#8b2b1e';
  bcCtx.fillRect(0, 0, 256, 128);
  const fatStripes = [
    [16, 18, '#f0d8bd'],
    [46, 14, '#c44a32'],
    [68, 22, '#f5e2c9'],
    [98, 12, '#691c12'],
  ];
  for (const [fy, fh, col] of fatStripes) {
    bcCtx.fillStyle = col;
    bcCtx.beginPath();
    bcCtx.moveTo(0, fy);
    for (let x = 0; x <= 256; x += 16) {
      bcCtx.lineTo(x, fy + Math.sin(x * 0.06 + fy) * 5);
    }
    for (let x = 256; x >= 0; x -= 16) {
      bcCtx.lineTo(x, fy + fh + Math.sin(x * 0.06 + fy) * 5);
    }
    bcCtx.closePath();
    bcCtx.fill();
  }
  const baconTex = new THREE.CanvasTexture(baconCanvas);
  baconTex.colorSpace = THREE.SRGBColorSpace;

  // -------------------------------------------------------------------------
  // 8. RED GINGHAM JAM LID CLOTH (256x256)
  // -------------------------------------------------------------------------
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 256;
  gCanvas.height = 256;
  const gCtx = gCanvas.getContext('2d');
  gCtx.fillStyle = '#faf5ef';
  gCtx.fillRect(0, 0, 256, 256);
  const gStep = 32;
  gCtx.fillStyle = 'rgba(196, 46, 46, 0.52)';
  for (let x = 0; x < 256; x += gStep * 2) gCtx.fillRect(x, 0, gStep, 256);
  for (let y = 0; y < 256; y += gStep * 2) gCtx.fillRect(0, y, 256, gStep);
  const ginghamTex = new THREE.CanvasTexture(gCanvas);
  ginghamTex.colorSpace = THREE.SRGBColorSpace;
  ginghamTex.wrapS = THREE.RepeatWrapping;
  ginghamTex.wrapT = THREE.RepeatWrapping;
  ginghamTex.repeat.set(3, 1.5);

  // -------------------------------------------------------------------------
  // 9. JAM JAR & PANTRY CANISTER LABELS
  // -------------------------------------------------------------------------
  function createLabelTexture(topLine, mainLine, accentHex = '#c24933') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fbf5e9';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#332922';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, 476, 220);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, 456, 200);
    ctx.textAlign = 'center';
    ctx.fillStyle = accentHex;
    ctx.font = '600 28px Georgia, serif';
    ctx.fillText(topLine, 256, 86);
    ctx.fillStyle = '#221c18';
    ctx.font = '700 66px Georgia, serif';
    ctx.fillText(mainLine, 256, 166);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  const jamLabelTex = createLabelTexture('HOMEMADE', 'BERRY JAM', '#b8322c');
  const coffeeLabelTex = createLabelTexture('WHOLE BEAN', 'COFFEE', '#5c3c24');
  const sugarLabelTex = createLabelTexture('ORGANIC CANE', 'SUGAR', '#4f6d61');
  const teaLabelTex = createLabelTexture('MORNING BLEND', 'TEA', '#8a5d36');

  // -------------------------------------------------------------------------
  // 10. TOASTER BROWNING DIAL TEXTURE (256x256)
  // -------------------------------------------------------------------------
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 256;
  dCanvas.height = 256;
  const dCtx = dCanvas.getContext('2d');
  dCtx.fillStyle = '#e5dfd5';
  dCtx.fillRect(0, 0, 256, 256);
  dCtx.beginPath();
  dCtx.arc(128, 128, 114, 0, Math.PI * 2);
  dCtx.fillStyle = '#f2ede5';
  dCtx.fill();
  dCtx.strokeStyle = '#333';
  dCtx.lineWidth = 6;
  dCtx.stroke();
  dCtx.fillStyle = '#222';
  dCtx.font = 'bold 28px sans-serif';
  dCtx.textAlign = 'center';
  dCtx.textBaseline = 'middle';
  for (let n = 1; n <= 6; n++) {
    const ang = THREE.MathUtils.degToRad(140 + (n - 1) * 52);
    const nx = 128 + Math.cos(ang) * 82;
    const ny = 128 + Math.sin(ang) * 82;
    dCtx.fillText(String(n), nx, ny);
  }
  const dialTex = new THREE.CanvasTexture(dCanvas);
  dialTex.colorSpace = THREE.SRGBColorSpace;

  // -------------------------------------------------------------------------
  // 11. SOFT RADIAL STEAM WISP SPRITE TEXTURE (128x128)
  // -------------------------------------------------------------------------
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 128;
  sCanvas.height = 128;
  const sCtx = sCanvas.getContext('2d');
  const sGrad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sGrad.addColorStop(0.0, 'rgba(255, 252, 246, 0.52)');
  sGrad.addColorStop(0.45, 'rgba(255, 250, 242, 0.24)');
  sGrad.addColorStop(1.0, 'rgba(255, 248, 238, 0.0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const steamTex = new THREE.CanvasTexture(sCanvas);
  steamTex.colorSpace = THREE.SRGBColorSpace;

  // -------------------------------------------------------------------------
  // 12. WARM SUNLIT MORNING WINDOW SKY + GARDEN BACKDROP (512x512)
  // -------------------------------------------------------------------------
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 512;
  winCanvas.height = 512;
  const winCtx = winCanvas.getContext('2d');
  const skyGrad = winCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#7eb8eb');
  skyGrad.addColorStop(0.42, '#cfe5f7');
  skyGrad.addColorStop(0.68, '#fff0cc');
  skyGrad.addColorStop(1.0, '#dce8c8');
  winCtx.fillStyle = skyGrad;
  winCtx.fillRect(0, 0, 512, 512);

  // Soft sunlit morning clouds
  winCtx.fillStyle = 'rgba(255, 252, 240, 0.72)';
  for (const [cx, cy, rx, ry] of [
    [120, 130, 95, 28],
    [340, 98, 110, 32],
    [250, 180, 130, 24],
  ]) {
    winCtx.beginPath();
    winCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    winCtx.fill();
  }

  // Sun glow burst in upper-left corner
  const sunBurst = winCtx.createRadialGradient(110, 115, 8, 110, 115, 220);
  sunBurst.addColorStop(0.0, 'rgba(255, 250, 224, 0.95)');
  sunBurst.addColorStop(0.4, 'rgba(255, 224, 152, 0.45)');
  sunBurst.addColorStop(1.0, 'rgba(255, 224, 152, 0.0)');
  winCtx.fillStyle = sunBurst;
  winCtx.fillRect(0, 0, 512, 512);

  // Soft sunlit garden tree foliage silhouettes along bottom third
  const folRand = seededRand(774);
  for (let i = 0; i < 24; i++) {
    const fx = (i / 23) * 520;
    const fy = 390 + (folRand() - 0.5) * 95;
    const fr = 42 + folRand() * 48;
    const greens = ['#7fa45c', '#6a8e4a', '#9ab86d', '#5c7f41'];
    winCtx.fillStyle = greens[i % greens.length];
    winCtx.beginPath();
    winCtx.arc(fx, fy, fr, 0, Math.PI * 2);
    winCtx.fill();
  }

  const morningWindowTex = new THREE.CanvasTexture(winCanvas);
  morningWindowTex.colorSpace = THREE.SRGBColorSpace;
  morningWindowTex.anisotropy = 8;

  // -------------------------------------------------------------------------
  // 13. WARM OAK HARDWOOD FLOOR (512x512)
  // -------------------------------------------------------------------------
  const flCanvas = document.createElement('canvas');
  flCanvas.width = 512;
  flCanvas.height = 512;
  const flCtx = flCanvas.getContext('2d');
  const flRand = seededRand(2049);
  for (let r = 0; r < 8; r++) {
    const fy = r * 64;
    const shade = 166 + (flRand() - 0.5) * 28;
    flCtx.fillStyle = `rgb(${Math.round(shade)},${Math.round(shade * 0.78)},${Math.round(shade * 0.55)})`;
    flCtx.fillRect(0, fy, 512, 63);
    flCtx.fillStyle = 'rgba(72,48,26,0.28)';
    flCtx.fillRect(0, fy + 63, 512, 1.5);
    const joinX = Math.floor(flRand() * 512);
    flCtx.fillRect(joinX, fy, 1.5, 64);
  }
  const kitchenFloorTex = new THREE.CanvasTexture(flCanvas);
  kitchenFloorTex.colorSpace = THREE.SRGBColorSpace;
  kitchenFloorTex.wrapS = THREE.RepeatWrapping;
  kitchenFloorTex.wrapT = THREE.RepeatWrapping;
  kitchenFloorTex.repeat.set(5, 5);

  cachedBreakfastTextures = {
    butcherBlockTex,
    butcherBlockBumpTex,
    butcherBlockRoughTex,
    subwayTileTex,
    subwayTileBumpTex,
    placematTex,
    latteRosettaTex,
    latteHeartTex,
    espressoCremaTex,
    creamCeramicTex,
    terracottaCeramicTex,
    sageCeramicTex,
    cobaltCeramicTex,
    toastTex,
    baconTex,
    ginghamTex,
    jamLabelTex,
    coffeeLabelTex,
    sugarLabelTex,
    teaLabelTex,
    dialTex,
    steamTex,
    morningWindowTex,
    kitchenFloorTex,
  };
  return cachedBreakfastTextures;
}
