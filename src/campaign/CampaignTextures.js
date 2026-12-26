import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Generates a tileable road asphalt/surface CanvasTexture tailored to the map's palette.
 */
export function createRoadTexture(mapConfig) {
  const pal = mapConfig.palette;
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Base road tone
  ctx.fillStyle = pal.roadBase;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain noise (deterministic pseudo-random)
  let seed = mapConfig.index * 1337 + 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const lum = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${lum},${lum},${lum},${0.025 + rand() * 0.04})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle worn tire tracks across 3 lanes
  for (const lx of [100, 256, 412]) {
    const grad = ctx.createLinearGradient(lx - 42, 0, lx + 42, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(lx - 42, 0, 84, 512);
  }

  // Futuristic grid / rainy puddle streaks
  if (mapConfig.id === 'futuristic_track') {
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(484, y);
      ctx.stroke();
    }
  } else if (mapConfig.weather === 'rain') {
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = 'rgba(180, 220, 255, 0.11)';
      ctx.fillRect(rand() * 440 + 24, rand() * 512, 16 + rand() * 48, 36 + rand() * 90);
    }
  } else if (mapConfig.weather === 'snow') {
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(240, 248, 255, 0.16)';
      const side = rand() > 0.5 ? rand() * 88 : 512 - rand() * 88;
      ctx.fillRect(side, rand() * 512, 24 + rand() * 40, 18 + rand() * 32);
    }
  }

  // Solid outer rumble edge lines
  ctx.fillStyle = pal.roadEdge;
  ctx.fillRect(18, 0, 12, 512);
  ctx.fillRect(482, 0, 12, 512);

  // Subtle rumble shoulder strips
  const segH = 64;
  for (let y = 0; y < 512; y += segH) {
    ctx.fillStyle = (y / segH) % 2 === 0 ? '#ef4444' : '#f8fafc';
    if (mapConfig.id === 'futuristic_track') {
      ctx.fillStyle = (y / segH) % 2 === 0 ? '#00e5ff' : '#ff4500';
    } else if (mapConfig.id === 'snow_mountain') {
      ctx.fillStyle = (y / segH) % 2 === 0 ? '#0284c7' : '#f8fafc';
    } else if (mapConfig.id === 'night_city') {
      ctx.fillStyle = (y / segH) % 2 === 0 ? '#ec4899' : '#38bdf8';
    }
    ctx.fillRect(0, y, 16, segH);
    ctx.fillRect(496, y, 16, segH);
  }

  // Two inner dashed lane dividers (3-lane highway feel!)
  ctx.fillStyle = pal.roadStripe;
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(172, y, 8, 68);
    ctx.fillRect(332, y, 8, 68);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a tileable ground terrain texture matching the biome.
 */
export function createGroundTexture(mapConfig) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const col = new THREE.Color(mapConfig.palette.ground);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  let seed = mapConfig.index * 991 + 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (mapConfig.id === 'futuristic_track') {
    ctx.strokeStyle = 'rgba(124, 58, 237, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 600; i++) {
      const lum = rand() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${lum},${lum},${lum},${0.03 + rand() * 0.05})`;
      ctx.fillRect(rand() * 256, rand() * 256, 4 + rand() * 8, 4 + rand() * 8);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 90);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a checkered start/finish banner texture.
 */
export function createCheckeredTexture() {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a lit building facade texture (day or night neon).
 */
export function createBuildingFacadeTexture(isNight, accentHex) {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = isNight ? '#0e1424' : '#4b5563';
  ctx.fillRect(0, 0, 128, 256);

  let seed = isNight ? 777 : 333;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 12; y < 244; y += 20) {
    for (let x = 10; x < 118; x += 18) {
      const lit = rand() > (isNight ? 0.42 : 0.25);
      if (lit) {
        if (isNight) {
          ctx.fillStyle = rand() > 0.72 ? accentHex : (rand() > 0.4 ? '#fde68a' : '#7dd3fc');
        } else {
          ctx.fillStyle = rand() > 0.5 ? '#bae6fd' : '#e0f2fe';
        }
      } else {
        ctx.fillStyle = isNight ? '#172038' : '#334155';
      }
      ctx.fillRect(x, y, 12, 12);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a smooth vertical sky gradient texture for the enclosing sky dome.
 */
export function createSkyGradientTexture(mapConfig) {
  const c = makeCanvas(64, 256);
  const ctx = c.getContext('2d');
  const top = new THREE.Color(mapConfig.palette.skyTop);
  const horizon = new THREE.Color(mapConfig.palette.skyHorizon);
  const ground = new THREE.Color(mapConfig.palette.fog);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, `#${top.getHexString()}`);
  grad.addColorStop(0.48, `#${horizon.getHexString()}`);
  grad.addColorStop(0.65, `#${ground.getHexString()}`);
  grad.addColorStop(1.0, `#${ground.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  // Subtle stars at night
  if (mapConfig.palette.skyTop < 0x1a2035) {
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`;
      ctx.fillRect(Math.random() * 64, Math.random() * 100, 1.2, 1.2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
