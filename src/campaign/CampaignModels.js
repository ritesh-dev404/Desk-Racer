import * as THREE from 'three';

/**
 * Procedural multi-part 3D model builders for Campaign Mode.
 * Every hero car, traffic vehicle, obstacle, and environment prop is built as a
 * crisp composite THREE.Group (3–12 parts) pivoted cleanly at y = 0.
 */

function addWheel(group, x, y, z, r, w, tireMat, rimMat) {
  const wheelGrp = new THREE.Group();
  wheelGrp.position.set(x, y, z);
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 10), rimMat);
  rim.rotation.z = Math.PI / 2;
  wheelGrp.add(tire, rim);
  group.add(wheelGrp);
  return wheelGrp;
}

/**
 * Builds one of the 6 selectable player cars with distinct silhouette,
 * glowing headlights/taillights, wheels array (for rolling animation), and twin nitro flames.
 */
export function buildPlayerCar(carConfig) {
  const root = new THREE.Group();
  root.name = `PlayerCar_${carConfig.id}`;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: carConfig.bodyColor,
    roughness: 0.24,
    metalness: 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: carConfig.accentColor,
    roughness: 0.28,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.65,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.9,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });

  const wheels = [];
  const isF1 = carConfig.style === 'f1';
  const isFuture = carConfig.style === 'futuristic';

  // Primary chassis
  const hullW = isF1 ? 1.55 : 1.92;
  const hullL = isF1 ? 4.55 : 4.25;
  const hullH = isF1 ? 0.52 : 0.64;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(hullW, hullH, hullL), bodyMat);
  hull.position.y = 0.56;
  hull.castShadow = true;
  root.add(hull);

  // Sculpted nose / hood slope
  const nose = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.72, hullH * 0.65, 1.35), accentMat);
  nose.position.set(0, 0.52, -hullL * 0.42);
  nose.rotation.x = 0.14;
  root.add(nose);

  // Cabin / canopy
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(isF1 ? 0.86 : 1.48, isF1 ? 0.48 : 0.56, isF1 ? 1.25 : 1.95),
    glassMat
  );
  cabin.position.set(0, 1.0, isF1 ? 0.05 : 0.12);
  cabin.castShadow = true;
  root.add(cabin);

  // Driver helmet visible inside F1 open cockpit
  if (isF1) {
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), accentMat);
    helmet.position.set(0, 1.15, 0.08);
    root.add(helmet);
  }

  // Front splitter / wing
  const fWing = new THREE.Mesh(new THREE.BoxGeometry(hullW + (isF1 ? 0.55 : 0.18), 0.12, 0.52), accentMat);
  fWing.position.set(0, 0.28, -hullL * 0.52);
  root.add(fWing);

  // Rear spoiler wing + dual pylons
  const wingW = isF1 ? 2.05 : 1.88;
  const rWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.11, 0.55), accentMat);
  rWing.position.set(0, isF1 ? 1.22 : 1.26, hullL * 0.46);
  rWing.castShadow = true;
  root.add(rWing);
  for (const sx of [-0.55, 0.55]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.28), darkMat);
    pylon.position.set(sx, 0.96, hullL * 0.44);
    root.add(pylon);
  }

  // Futuristic glowing trim rails
  if (isFuture || carConfig.style === 'hypercar') {
    const neonMat = new THREE.MeshBasicMaterial({ color: carConfig.accentColor });
    for (const sx of [-hullW * 0.51, hullW * 0.51]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, hullL * 0.85), neonMat);
      strip.position.set(sx, 0.42, 0);
      root.add(strip);
    }
  }

  // Headlights & Taillights
  for (const sx of [-hullW * 0.34, hullW * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headMat);
    hl.position.set(sx, 0.62, -hullL * 0.505);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.08), tailMat);
    tl.position.set(sx, 0.66, hullL * 0.505);
    root.add(hl, tl);
  }

  // Exhaust pipes & animated Nitro Flame Cones
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.9,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffaa00,
    transparent: true,
    opacity: 0.95,
  });
  const nitroFlames = [];
  for (const sx of [-0.36, 0.36]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.32, 10), darkMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx, 0.42, hullL * 0.52);
    root.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 10), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(sx, 0.42, hullL * 0.52 + 0.72);
    flame.visible = false;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.75, 8), flameCoreMat);
    core.rotation.x = -0.0;
    core.position.y = 0.25;
    flame.add(core);
    root.add(flame);
    nitroFlames.push(flame);
  }

  // Wheels
  const wx = isF1 ? 0.98 : 0.98;
  wheels.push(addWheel(root, -wx, 0.38, -1.35, 0.38, 0.34, tireMat, rimMat));
  wheels.push(addWheel(root, wx, 0.38, -1.35, 0.38, 0.34, tireMat, rimMat));
  wheels.push(addWheel(root, -wx, 0.42, 1.32, 0.42, 0.42, tireMat, rimMat));
  wheels.push(addWheel(root, wx, 0.42, 1.32, 0.42, 0.42, tireMat, rimMat));

  // Shield pulse ring (shown briefly on collision invulnerability)
  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.08, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.75 })
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.position.y = 0.65;
  shieldRing.visible = false;
  root.add(shieldRing);

  return { root, wheels, nitroFlames, shieldRing, bodyMat };
}

/**
 * Builds composite traffic vehicles (sedan, suv, truck, sport).
 */
const TRAFFIC_COLORS = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0xe2e8f0, 0x6366f1, 0xec4899, 0x14b8a6];

export function buildTrafficVehicle(type = 'sedan', colorIdx = 0) {
  const g = new THREE.Group();
  const color = TRAFFIC_COLORS[colorIdx % TRAFFIC_COLORS.length];
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });

  let w = 1.95;
  let l = 4.3;
  let h = 0.75;
  let cabH = 0.62;
  let cabL = 2.0;

  if (type === 'truck') {
    w = 2.35; l = 6.2; h = 2.45; cabH = 0.0;
  } else if (type === 'suv') {
    w = 2.05; l = 4.6; h = 0.9; cabH = 0.76; cabL = 2.9;
  } else if (type === 'sport') {
    w = 2.0; l = 4.1; h = 0.56; cabH = 0.48; cabL = 1.65;
  }

  const hull = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
  hull.position.y = 0.36 + h * 0.5;
  hull.castShadow = true;
  g.add(hull);

  if (type === 'truck') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 1.55, 1.65), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
    cab.position.set(0, 1.15, -l * 0.5 - 0.75);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.55, 0.08), glassMat);
    wind.position.set(0, 1.48, -l * 0.5 - 1.58);
    g.add(cab, wind);
  } else {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, cabH, cabL), glassMat);
    cabin.position.set(0, 0.36 + h + cabH * 0.45, 0.15);
    g.add(cabin);
  }

  // Rear taillights + front headlights
  for (const sx of [-w * 0.34, w * 0.34]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
    tl.position.set(sx, 0.78, l * 0.505);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headMat);
    hl.position.set(sx, 0.78, -l * 0.505);
    g.add(tl, hl);
  }

  // Wheels
  const zOff = l * 0.31;
  addWheel(g, -w * 0.5, 0.36, -zOff, 0.36, 0.3, tireMat, rimMat);
  addWheel(g, w * 0.5, 0.36, -zOff, 0.36, 0.3, tireMat, rimMat);
  addWheel(g, -w * 0.5, 0.36, zOff, 0.36, 0.3, tireMat, rimMat);
  addWheel(g, w * 0.5, 0.36, zOff, 0.36, 0.3, tireMat, rimMat);

  return { group: g, halfW: w * 0.52, halfL: l * 0.52 };
}

/**
 * Builds static or moving hazard obstacles (cones, roadblock, barrel, moving barrier, boss laser).
 */
export function buildObstacle(kind = 'barrier', accentHex = 0xff4500) {
  const g = new THREE.Group();
  let halfW = 1.2;
  let halfL = 0.6;

  if (kind === 'cones') {
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, roughness: 0.55 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    for (const ox of [-0.75, 0, 0.75]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.92, 10), coneMat);
      cone.position.set(ox, 0.46, 0);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.16, 10), whiteMat);
      band.position.set(ox, 0.56, 0);
      g.add(cone, band);
    }
    halfW = 1.05;
    halfL = 0.4;
  } else if (kind === 'barrel') {
    const bMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    for (const ox of [-0.55, 0.55]) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.15, 12), bMat);
      cyl.position.set(ox, 0.575, 0);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.465, 0.465, 0.18, 12), stripeMat);
      band.position.set(ox, 0.62, 0);
      g.add(cyl, band);
    }
    halfW = 1.02;
    halfL = 0.48;
  } else if (kind === 'laser') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 });
    const beamMat = new THREE.MeshBasicMaterial({ color: accentHex });
    for (const sx of [-1.45, 1.45]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.75, 0.32), postMat);
      post.position.set(sx, 0.875, 0);
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.24, 0.16), beamMat);
    beam.position.set(0, 1.05, 0);
    const beamLow = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 0.16), beamMat);
    beamLow.position.set(0, 0.55, 0);
    g.add(beam, beamLow);
    halfW = 1.48;
    halfL = 0.35;
  } else {
    // Striped highway roadblock barrier
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
    const barMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    for (const sx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.45), legMat);
      leg.position.set(sx, 0.625, 0);
      g.add(leg);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.58, 0.22), barMat);
    board.position.set(0, 0.92, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.18, 0.24), whiteMat);
    stripe.position.set(0, 0.92, 0);
    g.add(board, stripe);
    halfW = 1.28;
    halfL = 0.42;
  }

  return { group: g, halfW, halfL };
}

/**
 * Builds a shiny collectible spinning gold coin.
 */
export function buildCoin() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0x995800,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.92,
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 18), goldMat);
  coin.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.06, 8, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
  );
  ring.position.z = 0.09;
  const ring2 = ring.clone();
  ring2.position.z = -0.09;
  g.add(coin, ring, ring2);
  g.position.y = 1.15;
  return g;
}

/**
 * Builds roadside biome scenery props (buildings, trees, cacti, palms, snow pines, neon towers, cottages).
 */
export function buildSceneryProp(propStyle, idx, facadeTex, accentHex) {
  const g = new THREE.Group();

  if (propStyle === 'city' || propStyle === 'night_city' || propStyle === 'rainy') {
    const h = 10 + (idx % 5) * 6;
    const w = 6 + (idx % 3) * 2.5;
    const d = 6 + (idx % 4) * 1.8;
    const mat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: propStyle === 'night_city' ? 0.35 : 0.45,
      metalness: 0.35,
    });
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    bldg.position.y = h * 0.5;
    g.add(bldg);
    if (propStyle === 'night_city') {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.25, 0.35, d + 0.25),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? accentHex : 0x38bdf8 })
      );
      cap.position.y = h + 0.18;
      g.add(cap);
    }
    return g;
  }

  if (propStyle === 'futuristic') {
    const h = 12 + (idx % 4) * 7;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 2.8, h, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.25, metalness: 0.8 })
    );
    base.position.y = h * 0.5;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.18, 8, 12),
      new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0x00e5ff : 0xff4500 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = h * 0.65;
    g.add(base, ring);
    return g;
  }

  if (propStyle === 'desert') {
    if (idx % 3 === 0) {
      // Red rock mesa
      const mesa = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 6.4, 8 + (idx % 3) * 4, 7),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.92 })
      );
      mesa.position.y = (8 + (idx % 3) * 4) * 0.5;
      g.add(mesa);
    } else {
      // Saguaro cactus
      const cMat = new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.85 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 4.2, 8), cMat);
      trunk.position.y = 2.1;
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.5, 8), cMat);
      armL.position.set(-0.7, 2.5, 0);
      armL.rotation.z = Math.PI / 4;
      const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.2, 8), cMat);
      armR.position.set(0.65, 2.9, 0);
      armR.rotation.z = -Math.PI / 4;
      g.add(trunk, armL, armR);
    }
    return g;
  }

  if (propStyle === 'beach') {
    // Tropical palm tree
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.36, 6.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x92653b, roughness: 0.9 })
    );
    trunk.position.y = 3.25;
    trunk.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.14;
    g.add(trunk);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.2, 5), leafMat);
      frond.position.set(Math.cos(a) * 1.1, 6.2, Math.sin(a) * 1.1);
      frond.rotation.z = Math.cos(a) * -1.1;
      frond.rotation.x = Math.sin(a) * 1.1;
      g.add(frond);
    }
    return g;
  }

  if (propStyle === 'village' && idx % 3 === 0) {
    // Cozy cottage with pitched roof
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 3.4, 4.4),
      new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xfef3c7 : 0xfce7f3, roughness: 0.85 })
    );
    wall.position.y = 1.7;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.1, 2.5, 4),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.55;
    g.add(wall, roof);
    return g;
  }

  if (propStyle === 'mountain' && idx % 2 === 0) {
    const h = 10 + (idx % 4) * 5;
    const rock = new THREE.Mesh(
      new THREE.ConeGeometry(5 + (idx % 3) * 1.5, h, 6),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.94 })
    );
    rock.position.y = h * 0.5;
    g.add(rock);
    return g;
  }

  // Forest / Village / Snow Pine tree
  const isSnow = propStyle === 'snow';
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.42, 2.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 })
  );
  trunk.position.y = 1.1;
  g.add(trunk);
  const fCol = isSnow ? 0x1e4d5a : (propStyle === 'village' ? 0x3b8c2a : 0x1b5e20);
  const foliageMat = new THREE.MeshStandardMaterial({ color: fCol, roughness: 0.82 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.8, 7), foliageMat);
  c1.position.y = 3.6;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.0, 7), foliageMat);
  c2.position.y = 5.4;
  g.add(c1, c2);
  if (isSnow) {
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 1.4, 7),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 })
    );
    cap.position.y = 6.3;
    g.add(cap);
  }
  return g;
}

/**
 * Builds a highway streetlight pole.
 */
export function buildStreetlight(glowColor = 0xfff3c4, isRight = true) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 6.2, 8), poleMat);
  pole.position.y = 3.1;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.14), poleMat);
  arm.position.set(isRight ? -0.75 : 0.75, 6.1, 0);
  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.14, 0.24),
    new THREE.MeshBasicMaterial({ color: glowColor })
  );
  lamp.position.set(isRight ? -1.4 : 1.4, 6.0, 0);
  g.add(pole, arm, lamp);
  return g;
}

/**
 * Builds a highway overhead sign / start-finish gantry.
 */
export function buildGantry(width, bannerTex, labelColor = 0xff4500) {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.8 });
  const half = width * 0.5 + 1.1;
  for (const sx of [-half, half]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.6, 0.55), metalMat);
    leg.position.set(sx, 3.8, 0);
    g.add(leg);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.6, 1.4, 0.5), new THREE.MeshBasicMaterial({ map: bannerTex }));
  beam.position.set(0, 7.0, 0);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.8, 0.22, 0.62), new THREE.MeshBasicMaterial({ color: labelColor }));
  trim.position.set(0, 6.25, 0);
  g.add(beam, trim);
  return g;
}
