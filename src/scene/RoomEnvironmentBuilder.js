import * as THREE from 'three';
import { getBreakfastTextures } from './BreakfastTextures.js';
import { COUNTER_DIMENSIONS } from './breakfastLayout.js';

/**
 * Compatibility export kept for module interface parity.
 */
export function buildRoomContactShadows(targetGroup) {
  if (!targetGroup) return;
  const aoMat = new THREE.MeshBasicMaterial({
    color: 0x3b2c1d,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.90), aoMat);
  ao.rotation.x = -Math.PI / 2;
  ao.position.set(0, -0.818, 0);
  targetGroup.add(ao);
}

/**
 * Compatibility export kept for module interface parity.
 */
export function calibrateRoomEnvironmentGlb() {}

/**
 * Builds the sunlit Morning Kitchen room enclosing the breakfast counter:
 * - Glossy cream subway-tile backsplash behind the counter (Z = -0.36)
 * - Warm cream plaster walls & warm oak hardwood floor (Y = -0.82)
 * - Sunlit morning kitchen window with white mullions, windowsill herb & café curtains
 * - Floating natural oak wall shelf holding labeled coffee/sugar/tea canisters & herb pot
 * - Two brushed-brass dome pendant lamps suspended overhead
 * - Warm sunlit kitchen bounce lighting
 */
export function buildRoomEnvironment(scene, settings = {}) {
  const tex = getBreakfastTextures();

  const roomRoot = new THREE.Group();
  roomRoot.name = 'MorningKitchenRoomRoot';

  const proceduralRoomGroup = new THREE.Group();
  proceduralRoomGroup.name = 'ProceduralMorningKitchen';

  const roomContactAoGroup = new THREE.Group();
  roomContactAoGroup.name = 'KitchenContactAoGroup';

  const backZ = COUNTER_DIMENSIONS.backsplashZ; // -0.36
  const floorY = -0.82;
  const roomHeight = 2.45;
  const ceilingY = floorY + roomHeight; // +1.63

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee4,
    roughness: 0.90,
    metalness: 0.0,
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7f2,
    roughness: 0.48,
    metalness: 0.02,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: tex.subwayTileTex,
    bumpMap: tex.subwayTileBumpTex,
    bumpScale: 0.0022,
    roughness: 0.24,
    metalness: 0.02,
    envMapIntensity: 0.75,
  });
  const oakShelfMat = new THREE.MeshStandardMaterial({
    map: tex.butcherBlockTex,
    roughness: 0.52,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a955,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.0,
  });
  const herbGreenMat = new THREE.MeshStandardMaterial({
    color: 0x4f7f42,
    roughness: 0.76,
    metalness: 0.0,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xc16c47,
    roughness: 0.80,
    metalness: 0.0,
  });

  // -------------------------------------------------------------------------
  // 1. FLOOR & WALLS
  // -------------------------------------------------------------------------
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 4.8),
    new THREE.MeshStandardMaterial({
      map: tex.kitchenFloorTex,
      roughness: 0.68,
      metalness: 0.02,
    })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, floorY, 1.4);
  floorMesh.receiveShadow = true;
  proceduralRoomGroup.add(floorMesh);

  // Rear plaster wall right behind backsplash
  const rearWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, roomHeight), wallMat);
  rearWall.position.set(0, floorY + roomHeight * 0.5, backZ - 0.015);
  rearWall.receiveShadow = true;
  proceduralRoomGroup.add(rearWall);

  // Left & right warm plaster walls enclosing the kitchen vista
  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(4.8, roomHeight), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-2.2, floorY + roomHeight * 0.5, 1.4);
  leftWall.receiveShadow = true;
  proceduralRoomGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(4.8, roomHeight), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(2.2, floorY + roomHeight * 0.5, 1.4);
  rightWall.receiveShadow = true;
  proceduralRoomGroup.add(rightWall);

  // Opposite rear wall (for camera 360 orbit safety)
  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, roomHeight), wallMat);
  frontWall.rotation.y = Math.PI;
  frontWall.position.set(0, floorY + roomHeight * 0.5, 3.4);
  proceduralRoomGroup.add(frontWall);

  // Matte white ceiling
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 4.8),
    new THREE.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 0.94 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ceilingY, 1.4);
  proceduralRoomGroup.add(ceiling);

  // Glossy cream subway-tile backsplash behind the counter (from Y = -0.02 to Y = 0.52)
  const backsplashH = 0.56;
  const backsplashW = 2.85;
  const backsplash = new THREE.Mesh(
    new THREE.BoxGeometry(backsplashW, backsplashH, 0.016),
    tileMat
  );
  backsplash.position.set(0, backsplashH * 0.5 - 0.02, backZ - 0.008);
  backsplash.receiveShadow = true;
  proceduralRoomGroup.add(backsplash);

  // Crisp quartz sill trim capping the subway tile
  const backsplashTrim = new THREE.Mesh(
    new THREE.BoxGeometry(backsplashW + 0.02, 0.018, 0.032),
    trimWhiteMat
  );
  backsplashTrim.position.set(0, backsplashH - 0.014, backZ - 0.002);
  backsplashTrim.castShadow = true;
  proceduralRoomGroup.add(backsplashTrim);

  // Baseboard skirting along side walls
  const baseBoardL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 4.8), trimWhiteMat);
  baseBoardL.position.set(-2.19, floorY + 0.055, 1.4);
  proceduralRoomGroup.add(baseBoardL);
  const baseBoardR = baseBoardL.clone();
  baseBoardR.position.x = 2.19;
  proceduralRoomGroup.add(baseBoardR);

  // -------------------------------------------------------------------------
  // 2. SUNLIT MORNING KITCHEN WINDOW (Rear-Left Wall above backsplash)
  // -------------------------------------------------------------------------
  const winGroup = new THREE.Group();
  winGroup.name = 'MorningKitchenWindow';
  const winW = 0.92;
  const winH = 0.72;
  winGroup.position.set(-0.76, 0.74, backZ + 0.020);

  // Glowing morning sky & garden backdrop pane (sits cleanly in front of backsplash & trim)
  const winSkyMat = new THREE.MeshBasicMaterial({
    map: tex.morningWindowTex,
    fog: false,
  });
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.06, winH - 0.06), winSkyMat);
  winPane.position.z = -0.002;
  winGroup.add(winPane);

  // Outer white casing frame (deep enough to seat flush into backsplash wall)
  const fThick = 0.052;
  const fTop = new THREE.Mesh(new THREE.BoxGeometry(winW + fThick, fThick, 0.056), trimWhiteMat);
  fTop.position.set(0, winH * 0.5, 0.004);
  const fBot = new THREE.Mesh(new THREE.BoxGeometry(winW + fThick + 0.06, 0.036, 0.125), trimWhiteMat);
  fBot.position.set(0, -winH * 0.5, 0.028);
  const fLeft = new THREE.Mesh(new THREE.BoxGeometry(fThick, winH, 0.056), trimWhiteMat);
  fLeft.position.set(-winW * 0.5, 0, 0.004);
  const fRight = fLeft.clone();
  fRight.position.x = winW * 0.5;
  winGroup.add(fTop, fBot, fLeft, fRight);

  // Cross mullions
  const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.020, winH - 0.04, 0.024), trimWhiteMat);
  mullV.position.z = 0.010;
  const mullH = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.04, 0.020, 0.024), trimWhiteMat);
  mullH.position.set(0, 0.04, 0.010);
  winGroup.add(mullV, mullH);

  // Sheer cream linen side café curtains
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecde,
    roughness: 0.90,
    transparent: true,
    opacity: 0.88,
  });
  for (const side of [-1, 1]) {
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.14, winH + 0.08, 0.026), curtainMat);
    curtain.position.set(side * (winW * 0.5 + 0.048), 0.02, 0.036);
    winGroup.add(curtain);
  }

  // Potted herb sitting on deep sunlit windowsill
  const sillPot = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.068, 20), terracottaMat);
  sillPot.position.set(-0.22, -winH * 0.5 + 0.052, 0.042);
  sillPot.castShadow = true;
  winGroup.add(sillPot);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), herbGreenMat);
    leaf.position.set(
      -0.22 + Math.cos(a) * 0.025,
      -winH * 0.5 + 0.105 + (i % 2) * 0.014,
      0.042 + Math.sin(a) * 0.022
    );
    leaf.scale.set(1.0, 1.1, 0.85);
    winGroup.add(leaf);
  }

  proceduralRoomGroup.add(winGroup);

  // -------------------------------------------------------------------------
  // 3. FLOATING OAK WALL SHELF (Y = 0.36m — high above track peak 0.192m)
  // -------------------------------------------------------------------------
  const shelfGroup = new THREE.Group();
  shelfGroup.name = 'KitchenWallShelf';
  const shelfY = 0.285;
  const shelfW = 0.96;
  const shelfD = 0.145;
  shelfGroup.position.set(0.20, shelfY, backZ + shelfD * 0.5 - 0.008);

  const plank = new THREE.Mesh(new THREE.BoxGeometry(shelfW, 0.026, shelfD), oakShelfMat);
  plank.castShadow = true;
  plank.receiveShadow = true;
  shelfGroup.add(plank);

  // Two brass L-brackets
  for (const bx of [-0.34, 0.34]) {
    const bV = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.082, 0.012), brassMat);
    bV.position.set(bx, -0.052, -shelfD * 0.5 + 0.008);
    const bH = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.010, shelfD - 0.02), brassMat);
    bH.position.set(bx, -0.018, -0.008);
    shelfGroup.add(bV, bH);
  }

  // Three labeled ceramic pantry canisters (Coffee, Sugar, Tea)
  const canisterSpecs = [
    { x: -0.28, label: tex.coffeeLabelTex, h: 0.145, r: 0.046, lidCol: 0x5c3c24 },
    { x: -0.15, label: tex.sugarLabelTex, h: 0.128, r: 0.044, lidCol: 0x4f6d61 },
    { x: -0.03, label: tex.teaLabelTex, h: 0.112, r: 0.042, lidCol: 0x8a5d36 },
  ];
  const canisterBodyMat = new THREE.MeshStandardMaterial({
    map: tex.creamCeramicTex,
    roughness: 0.24,
  });
  for (const cs of canisterSpecs) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(cs.r, cs.r, cs.h, 28), canisterBodyMat);
    body.position.set(cs.x, 0.013 + cs.h * 0.5, 0.0);
    body.castShadow = true;
    shelfGroup.add(body);

    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(cs.r * 1.01, cs.r * 1.01, 0.052, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshStandardMaterial({ map: cs.label, roughness: 0.82 })
    );
    label.position.set(cs.x, 0.013 + cs.h * 0.46, 0.0);
    shelfGroup.add(label);

    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(cs.r * 1.03, cs.r * 1.03, 0.016, 28),
      new THREE.MeshStandardMaterial({ color: cs.lidCol, roughness: 0.45 })
    );
    lid.position.set(cs.x, 0.013 + cs.h + 0.008, 0.0);
    shelfGroup.add(lid);
  }

  // Stacked white espresso cups on shelf right
  for (let i = 0; i < 2; i++) {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.021, 0.046, 20),
      canisterBodyMat
    );
    cup.position.set(0.14 + i * 0.068, 0.013 + 0.023, 0.008);
    cup.castShadow = true;
    shelfGroup.add(cup);
    if (i === 0) {
      const topCup = cup.clone();
      topCup.position.y += 0.046;
      shelfGroup.add(topCup);
    }
  }

  // Terracotta trailing herb pot on far-right of shelf
  const shelfPot = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.030, 0.064, 20), terracottaMat);
  shelfPot.position.set(0.35, 0.013 + 0.032, 0.005);
  shelfPot.castShadow = true;
  shelfGroup.add(shelfPot);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), herbGreenMat);
    leaf.position.set(
      0.35 + Math.cos(a) * 0.030,
      0.013 + 0.072 + (i % 2) * 0.014,
      0.005 + Math.sin(a) * 0.024
    );
    shelfGroup.add(leaf);
  }
  // Connected trailing pothos vine draping over front edge of shelf
  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.35, 0.013 + 0.068, 0.032),
    new THREE.Vector3(0.34, 0.013 + 0.036, shelfD * 0.5 + 0.008),
    new THREE.Vector3(0.352, -0.010, shelfD * 0.5 + 0.014),
    new THREE.Vector3(0.365, -0.048, shelfD * 0.5 + 0.010),
  ]);
  const vineStem = new THREE.Mesh(
    new THREE.TubeGeometry(vineCurve, 14, 0.0022, 6, false),
    herbGreenMat
  );
  shelfGroup.add(vineStem);
  for (let v = 0; v < 5; v++) {
    const t = 0.20 + (v / 4) * 0.78;
    const pt = vineCurve.getPoint(t);
    const vineLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), herbGreenMat);
    vineLeaf.scale.set(1.25, 0.55, 0.95);
    vineLeaf.position.set(pt.x + (v % 2 === 0 ? -0.007 : 0.007), pt.y, pt.z + 0.003);
    vineLeaf.rotation.set(0.4, v * 0.6, v % 2 === 0 ? -0.35 : 0.35);
    shelfGroup.add(vineLeaf);
  }

  proceduralRoomGroup.add(shelfGroup);

  // -------------------------------------------------------------------------
  // 4. TWO BRUSHED-BRASS DOME PENDANT LAMPS OVERHEAD (Y = 0.78m)
  // -------------------------------------------------------------------------
  const pendantBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: new THREE.Color(0xffdfa6),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  for (const px of [-0.30, 0.30]) {
    const lamp = new THREE.Group();
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, ceilingY - 0.82, 8), new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.7 }));
    cord.position.y = (ceilingY + 0.82) * 0.5;
    lamp.add(cord);

    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      brassMat
    );
    shade.position.y = 0.78;
    lamp.add(shade);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), pendantBulbMat);
    bulb.position.y = 0.77;
    lamp.add(bulb);

    lamp.position.set(px, 0, 0.02);
    proceduralRoomGroup.add(lamp);
  }

  // -------------------------------------------------------------------------
  // 5. SUNLIT KITCHEN BOUNCE LIGHTS (preserving return contract names)
  // -------------------------------------------------------------------------
  buildRoomContactShadows(roomContactAoGroup);

  const edisonPointLight = new THREE.PointLight(0xffe7c2, 0.22, 3.2, 1.5);
  edisonPointLight.name = 'KitchenPendantWarmBounce';
  edisonPointLight.position.set(-0.28, 0.72, 0.08);
  roomRoot.add(edisonPointLight);

  const roomBounceLight = new THREE.PointLight(0xd9ecff, 0.18, 3.2, 1.4);
  roomBounceLight.name = 'MorningWindowSkyBounce';
  roomBounceLight.position.set(-0.72, 0.62, -0.05);
  roomRoot.add(roomBounceLight);

  function updateRoomLighting(sunScale = 1.15, lampScale = 0.45) {
    edisonPointLight.intensity = 0.22 * Math.max(0.3, lampScale);
    roomBounceLight.intensity = 0.16 * Math.max(0.4, sunScale);
    pendantBulbMat.emissiveIntensity = 0.50 + 0.35 * lampScale;
  }

  updateRoomLighting(settings.sunIntensity ?? 1.15, settings.lampIntensity ?? 0.45);

  roomRoot.add(proceduralRoomGroup);
  roomRoot.add(roomContactAoGroup);
  if (scene) {
    scene.add(roomRoot);
  }

  return {
    roomRoot,
    proceduralRoomGroup,
    roomContactAoGroup,
    edisonPointLight,
    roomBounceLight,
    calibrateRoomEnvironmentGlb: () => {},
    updateRoomLighting,
  };
}
