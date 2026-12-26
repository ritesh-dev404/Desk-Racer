import * as THREE from 'three';
import {
  BREAKFAST_PROPS,
  COUNTER_DIMENSIONS,
  PLACEMAT_SPEC,
} from './breakfastLayout.js';
import { getBreakfastTextures } from './BreakfastTextures.js';

/**
 * Compatibility export kept for RoomEnvironmentBuilder imports.
 * Returns the warm sunlit morning window sky/garden texture.
 */
export function createNightWindowTexture() {
  return getBreakfastTextures().morningWindowTex;
}

/**
 * Compatibility export kept for HUD/screen references.
 */
export function createHighScoreMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5efe6';
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getPropSpec(id) {
  return BREAKFAST_PROPS.find((p) => p.id === id);
}

/**
 * Soft contact AO disc grounded slightly above the supporting surface.
 */
function createContactShadowDisc(radiusX, radiusZ, y, opacity = 0.28) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, `rgba(42, 26, 14, ${opacity})`);
  g.addColorStop(0.55, `rgba(52, 32, 18, ${opacity * 0.45})`);
  g.addColorStop(1.0, 'rgba(52, 32, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Builds rising soft steam sprite cluster above a hot mug/espresso cup.
 */
function createSteamPlume(steamTex, originY, baseRadius = 0.012, count = 5, heightSpan = 0.095) {
  const group = new THREE.Group();
  const wisps = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xfffaf2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(0, originY + (i / count) * heightSpan, 0);
    const baseScale = baseRadius * 2.2;
    sprite.scale.set(baseScale, baseScale * 1.15, 1);
    group.add(sprite);
    wisps.push({
      sprite,
      mat,
      phase: i / count,
      speed: 0.16 + (i % 3) * 0.028,
      driftAngle: i * 1.9,
      originY,
      heightSpan,
      baseRadius,
    });
  }
  return { group, wisps };
}

/**
 * Builds a rounded rectangular prism extruded along Z (great for retro toaster body & toast slices).
 */
function createRoundedBoxGeometry(width, height, depth, radius = 0.012, bevel = 0.004) {
  const hw = width * 0.5 - bevel;
  const hh = height * 0.5 - bevel;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r * 1.4);
  shape.quadraticCurveTo(hw, hh, hw - r * 1.4, hh);
  shape.lineTo(-hw + r * 1.4, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r * 1.4);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const extrudeDepth = Math.max(0.002, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.center();
  return geo;
}

/**
 * Builds a handcrafted glazed ceramic mug via LatheGeometry + curved TubeGeometry handle
 * strictly staying inside the handle clearance envelope in breakfastLayout.js.
 */
function buildLatteMug(spec, bodyTex, interiorColor, coffeeTopTex, steamTex, opts = {}) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);

  const R = spec.radius; // 0.032m
  const H = spec.height;
  const wallT = 0.0038;
  const footR = R * 0.86;
  const bellyR = R;
  const rimR = R * 0.99;

  // Lathe profile: unglazed stoneware foot ring -> curved outer wall -> rounded lip -> inner cavity
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(footR - 0.003, 0.0),
    new THREE.Vector2(footR, 0.002),
    new THREE.Vector2(footR, 0.007),
    new THREE.Vector2(bellyR * 0.97, H * 0.22),
    new THREE.Vector2(bellyR, H * 0.56),
    new THREE.Vector2(rimR, H - 0.004),
    new THREE.Vector2(rimR - 0.001, H),
    new THREE.Vector2(rimR - wallT * 0.55, H + 0.0012),
    new THREE.Vector2(rimR - wallT, H - 0.002),
    new THREE.Vector2(rimR - wallT, H - 0.015),
    new THREE.Vector2(rimR - wallT * 1.1, H * 0.28),
    new THREE.Vector2(0.0, 0.012),
  ];

  // Subtle horizontal ribbing for the tall sage diner mug
  if (opts.ribbed) {
    const ribbed = [];
    ribbed.push(profile[0], profile[1], profile[2], profile[3]);
    const ribCount = 7;
    const yStart = 0.022;
    const yEnd = H - 0.024;
    for (let i = 0; i <= ribCount * 2; i++) {
      const t = i / (ribCount * 2);
      const y = yStart + t * (yEnd - yStart);
      const bump = i % 2 === 1 ? 0.0012 : -0.0004;
      ribbed.push(new THREE.Vector2(Math.min(R, bellyR - 0.0012 + bump), y));
    }
    ribbed.push(...profile.slice(6));
    const latheGeo = new THREE.LatheGeometry(ribbed, 44);
    const mat = new THREE.MeshStandardMaterial({
      map: bodyTex,
      roughness: 0.22,
      metalness: 0.02,
      envMapIntensity: 0.85,
    });
    const bodyMesh = new THREE.Mesh(latheGeo, mat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);
  } else {
    const latheGeo = new THREE.LatheGeometry(profile, 44);
    const mat = new THREE.MeshStandardMaterial({
      map: bodyTex,
      roughness: 0.24,
      metalness: 0.02,
      envMapIntensity: 0.85,
    });
    const bodyMesh = new THREE.Mesh(latheGeo, mat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Cream dipped-glaze upper band accent on terracotta latte mug
    const bandGeo = new THREE.CylinderGeometry(
      rimR * 1.002,
      bellyR * 1.003,
      H * 0.34,
      44,
      1,
      true
    );
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xe6d6be,
      roughness: 0.28,
      metalness: 0.02,
      envMapIntensity: 0.75,
    });
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.y = H - H * 0.17 - 0.002;
    group.add(bandMesh);
  }

  // Raw unglazed clay foot ring
  const clayFootMat = new THREE.MeshStandardMaterial({
    color: 0xc2aa8e,
    roughness: 0.88,
    metalness: 0.0,
  });
  const footRing = new THREE.Mesh(
    new THREE.TorusGeometry(footR - 0.001, 0.0025, 10, 32),
    clayFootMat
  );
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.0025;
  group.add(footRing);

  // Inner cream ceramic rim collar
  const innerRim = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR - wallT + 0.0005, rimR - wallT + 0.0005, 0.016, 36, 1, true),
    new THREE.MeshStandardMaterial({
      color: interiorColor,
      roughness: 0.20,
      side: THREE.BackSide,
    })
  );
  innerRim.position.y = H - 0.009;
  group.add(innerRim);

  // Coffee / Latte art crema disc tucked cleanly inside rim
  const coffeeRadius = rimR - wallT + 0.0008;
  const coffeeDisc = new THREE.Mesh(
    new THREE.CircleGeometry(coffeeRadius, 36),
    new THREE.MeshStandardMaterial({
      map: coffeeTopTex,
      roughness: 0.16,
      metalness: 0.02,
      envMapIntensity: 0.9,
    })
  );
  coffeeDisc.rotation.x = -Math.PI / 2;
  coffeeDisc.position.y = H - 0.0095;
  group.add(coffeeDisc);

  // Handle oriented strictly along handleAngleDeg and bounded within handleOuterRadius & Y span
  const angRad = ((spec.handleAngleDeg ?? 0) * Math.PI) / 180;
  const outerReach = (spec.handleOuterRadius ?? R + 0.015) - 0.0032; // leave space for tube radius
  const hyMin = spec.handleYMin ?? H * 0.26;
  const hyMax = spec.handleYMax ?? H * 0.80;
  const hMid = (hyMin + hyMax) * 0.5;
  const hSpan = hyMax - hyMin;

  const hCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(R - 0.002, hyMax - 0.006, 0),
    new THREE.Vector3(outerReach * 0.94, hyMax - 0.002, 0),
    new THREE.Vector3(outerReach, hMid + hSpan * 0.10, 0),
    new THREE.Vector3(outerReach * 0.96, hMid - hSpan * 0.22, 0),
    new THREE.Vector3(R - 0.002, hyMin + 0.006, 0),
  ]);
  const handleGeo = new THREE.TubeGeometry(hCurve, 24, 0.0032, 12, false);
  const handleMat = new THREE.MeshStandardMaterial({
    color: opts.handleColor ?? 0xf2e9dc,
    roughness: 0.24,
    metalness: 0.02,
    envMapIntensity: 0.8,
  });
  const handleMesh = new THREE.Mesh(handleGeo, handleMat);
  // Note: Three.js Y-rotation maps +X to (+cos(θ), 0, -sin(θ)); breakfastLayout atan2(dz, dx) uses +Z for +angle.
  handleMesh.rotation.y = -angRad;
  handleMesh.castShadow = true;
  handleMesh.receiveShadow = true;
  group.add(handleMesh);

  // Soft rising steam plume
  const steam = createSteamPlume(steamTex, H + 0.012, 0.016, 5, 0.088);
  group.add(steam.group);

  return { group, steam };
}

/**
 * Builds the retro cream-enamel & brushed-chrome 2-slice toaster with artisan golden toast slices.
 */
function buildRetroToaster(spec, tex) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);
  group.rotation.y = ((spec.rotationYDeg ?? 0) * Math.PI) / 180;

  const W = spec.size[0]; // 0.166
  const H = spec.size[1]; // 0.106
  const D = spec.size[2]; // 0.116

  const bodyH = H - 0.018; // leave top room for protruding golden toast slices
  const creamEnamelMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead8,
    roughness: 0.20,
    metalness: 0.04,
    envMapIntensity: 0.9,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8ec,
    roughness: 0.14,
    metalness: 0.92,
    envMapIntensity: 1.15,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262423,
    roughness: 0.58,
    metalness: 0.45,
  });
  const bakeliteMat = new THREE.MeshStandardMaterial({
    color: 0x1b1918,
    roughness: 0.30,
    metalness: 0.08,
  });
  const toastMat = new THREE.MeshStandardMaterial({
    map: tex.toastTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const crustMat = new THREE.MeshStandardMaterial({
    color: 0x7c431b,
    roughness: 0.92,
    metalness: 0.0,
  });

  // 4 rubber feet
  const footGeo = new THREE.CylinderGeometry(0.008, 0.009, 0.006, 16);
  for (const fx of [-W * 0.36, W * 0.36]) {
    for (const fz of [-D * 0.34, D * 0.34]) {
      const foot = new THREE.Mesh(footGeo, bakeliteMat);
      foot.position.set(fx, 0.003, fz);
      foot.castShadow = true;
      group.add(foot);
    }
  }

  // Brushed chrome base apron skirt
  const skirt = new THREE.Mesh(
    createRoundedBoxGeometry(W, 0.015, D, 0.016, 0.003),
    chromeMat
  );
  skirt.position.y = 0.011;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  group.add(skirt);

  // Cream enameled rounded main shell
  const body = new THREE.Mesh(
    createRoundedBoxGeometry(W - 0.004, bodyH - 0.010, D - 0.006, 0.022, 0.006),
    creamEnamelMat
  );
  body.position.y = 0.015 + (bodyH - 0.010) * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Chrome center decorative belt stripe wrapping around front & sides
  const belt = new THREE.Mesh(
    createRoundedBoxGeometry(W - 0.001, 0.007, D - 0.003, 0.020, 0.002),
    chromeMat
  );
  belt.position.y = 0.044;
  group.add(belt);

  // Top chrome surround plate with 2 dark toast slots + subtle amber heating element glow
  const topY = 0.015 + (bodyH - 0.010);
  const topCollar = new THREE.Mesh(
    createRoundedBoxGeometry(W - 0.036, 0.008, D - 0.032, 0.012, 0.003),
    chromeMat
  );
  topCollar.position.y = topY + 0.001;
  group.add(topCollar);

  const slotCoilMat = new THREE.MeshStandardMaterial({
    color: 0xff6e24,
    emissive: new THREE.Color(0xff5212),
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });

  const toastSlices = [];
  for (const sz of [-0.018, 0.018]) {
    const slotRecess = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.056, 0.006, 0.018),
      darkMetalMat
    );
    slotRecess.position.set(0, topY + 0.0035, sz);
    group.add(slotRecess);

    const coil = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.064, 0.002, 0.014),
      slotCoilMat
    );
    coil.position.set(0, topY + 0.0018, sz);
    group.add(coil);

    // Classic arched artisan toast slice protruding gently out of the slot
    const sliceGroup = new THREE.Group();
    const breadW = W - 0.066;
    const breadH = 0.046;
    const breadD = 0.009;
    const tShape = new THREE.Shape();
    tShape.moveTo(-breadW * 0.46, 0);
    tShape.lineTo(breadW * 0.46, 0);
    tShape.lineTo(breadW * 0.49, breadH * 0.62);
    tShape.quadraticCurveTo(breadW * 0.54, breadH * 0.94, breadW * 0.20, breadH * 0.98);
    tShape.quadraticCurveTo(0, breadH * 1.06, -breadW * 0.20, breadH * 0.98);
    tShape.quadraticCurveTo(-breadW * 0.54, breadH * 0.94, -breadW * 0.49, breadH * 0.62);
    tShape.closePath();

    const breadGeo = new THREE.ExtrudeGeometry(tShape, {
      depth: breadD,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.0014,
      bevelThickness: 0.0014,
    });
    breadGeo.center();

    // Normalize UVs onto [0,1] for toast texture on front/back faces
    const posAttr = breadGeo.attributes.position;
    const uvArr = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvArr[i * 2 + 0] = (posAttr.getX(i) + breadW * 0.55) / (breadW * 1.1);
      uvArr[i * 2 + 1] = (posAttr.getY(i) + breadH * 0.55) / (breadH * 1.1);
    }
    breadGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

    const breadMesh = new THREE.Mesh(breadGeo, [toastMat, crustMat]);
    breadMesh.castShadow = true;
    breadMesh.receiveShadow = true;
    sliceGroup.add(breadMesh);
    const baseSliceY = topY + 0.009;
    sliceGroup.position.set(sz > 0 ? 0.002 : -0.002, baseSliceY, sz);
    sliceGroup.rotation.z = sz > 0 ? -0.025 : 0.022;
    group.add(sliceGroup);
    toastSlices.push({ mesh: sliceGroup, baseY: baseSliceY });
  }

  // Front face numbered browning dial + chrome bezel + amber indicator LED
  const dialBezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.015, 0.006, 28),
    chromeMat
  );
  dialBezel.rotation.x = Math.PI / 2;
  dialBezel.position.set(0.036, 0.036, D * 0.5 - 0.001);
  group.add(dialBezel);

  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.012, 28),
    new THREE.MeshStandardMaterial({ map: tex.dialTex, roughness: 0.3 })
  );
  dialFace.position.set(0.036, 0.036, D * 0.5 + 0.0025);
  group.add(dialFace);

  const dialKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0055, 0.009, 18),
    bakeliteMat
  );
  dialKnob.rotation.x = Math.PI / 2;
  dialKnob.position.set(0.036, 0.036, D * 0.5 + 0.005);
  group.add(dialKnob);

  // Small chrome cancel button & amber power LED
  const cancelBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0055, 0.006, 0.006, 16),
    chromeMat
  );
  cancelBtn.rotation.x = Math.PI / 2;
  cancelBtn.position.set(-0.036, 0.036, D * 0.5 - 0.0005);
  group.add(cancelBtn);

  const amberLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0024, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffa638,
      emissive: new THREE.Color(0xff8c1a),
      emissiveIntensity: 1.1,
      roughness: 0.2,
    })
  );
  amberLed.position.set(-0.022, 0.036, D * 0.5 + 0.0008);
  group.add(amberLed);

  // Right-side chrome toast lever arm + black bakelite paddle handle (stays inside W=0.166)
  const leverSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.004, 0.048, 0.010),
    darkMetalMat
  );
  leverSlot.position.set(W * 0.5 - 0.004, 0.056, 0);
  group.add(leverSlot);

  const leverBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.005, 0.024),
    chromeMat
  );
  leverBar.position.set(W * 0.5 + 0.001, 0.064, 0);
  group.add(leverBar);

  const leverKnob = new THREE.Mesh(
    createRoundedBoxGeometry(0.010, 0.008, 0.030, 0.003, 0.0015),
    bakeliteMat
  );
  leverKnob.position.set(W * 0.5 + 0.006, 0.064, 0);
  leverKnob.castShadow = true;
  group.add(leverKnob);

  // Subtle recessed brand badge on front
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.006, 0.002),
    chromeMat
  );
  badge.position.set(0, 0.068, D * 0.5 - 0.001);
  group.add(badge);

  return { group, toastSlices };
}

/**
 * Generates a realistic glazed ceramic plate LatheGeometry with foot ring & flared rim.
 */
function createPlateGeometry(outerRadius, height = 0.013) {
  const r = outerRadius;
  const profile = [
    new THREE.Vector2(0.0, 0.001),
    new THREE.Vector2(r * 0.60, 0.001),
    new THREE.Vector2(r * 0.63, 0.0),
    new THREE.Vector2(r * 0.66, 0.0),
    new THREE.Vector2(r * 0.72, height * 0.25),
    new THREE.Vector2(r * 0.90, height * 0.78),
    new THREE.Vector2(r, height),
    new THREE.Vector2(r, height + 0.0022),
    new THREE.Vector2(r * 0.96, height + 0.0025),
    new THREE.Vector2(r * 0.74, height * 0.42),
    new THREE.Vector2(r * 0.58, height * 0.28),
    new THREE.Vector2(0.0, height * 0.26),
  ];
  return new THREE.LatheGeometry(profile, 44);
}

/**
 * Builds the tall east stack of 8 stoneware plates topped with a folded linen napkin & croissant.
 */
function buildEastPlateStack(spec, tex) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);

  const R = spec.radius; // 0.080
  const count = spec.plateCount ?? 8;
  const plateMats = [
    new THREE.MeshStandardMaterial({ map: tex.creamCeramicTex, roughness: 0.22, metalness: 0.02, envMapIntensity: 0.85 }),
    new THREE.MeshStandardMaterial({ map: tex.cobaltCeramicTex, roughness: 0.20, metalness: 0.02, envMapIntensity: 0.85 }),
    new THREE.MeshStandardMaterial({ map: tex.terracottaCeramicTex, roughness: 0.26, metalness: 0.02, envMapIntensity: 0.8 }),
    new THREE.MeshStandardMaterial({ map: tex.sageCeramicTex, roughness: 0.24, metalness: 0.02, envMapIntensity: 0.8 }),
  ];

  const plateGeo = createPlateGeometry(R, 0.013);
  const stepY = 0.0108;
  for (let i = 0; i < count; i++) {
    const plate = new THREE.Mesh(plateGeo, plateMats[i % plateMats.length]);
    plate.position.set(
      Math.sin(i * 1.7) * 0.0022,
      i * stepY,
      Math.cos(i * 2.1) * 0.0020
    );
    plate.rotation.y = i * 0.72;
    plate.castShadow = true;
    plate.receiveShadow = true;
    group.add(plate);
  }

  const topSurfaceY = (count - 1) * stepY + 0.004;

  // Folded sage linen napkin resting across top plate
  const napkinMat = new THREE.MeshStandardMaterial({
    color: 0x9ab09e,
    roughness: 0.90,
    metalness: 0.0,
  });
  const napkin = new THREE.Mesh(
    createRoundedBoxGeometry(0.082, 0.0045, 0.070, 0.008, 0.0018),
    napkinMat
  );
  napkin.position.set(0.0, topSurfaceY + 0.0025, 0.0);
  napkin.rotation.y = 0.34;
  napkin.castShadow = true;
  napkin.receiveShadow = true;
  group.add(napkin);

  // Curved golden flaky croissant built from overlapping tapered rolled pastry ridges
  const croissantGroup = new THREE.Group();
  const pastryMat = new THREE.MeshStandardMaterial({
    color: 0xc27226,
    roughness: 0.68,
    metalness: 0.0,
  });
  const pastryLightMat = new THREE.MeshStandardMaterial({
    color: 0xdc9844,
    roughness: 0.62,
    metalness: 0.0,
  });
  const segCount = 13;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1); // 0..1
    const ang = (t - 0.5) * Math.PI * 0.94;
    const arcR = 0.030;
    const taper = Math.pow(Math.sin(t * Math.PI), 0.72) * 0.76 + 0.24;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.0135 * taper, 14, 12),
      i % 2 === 0 ? pastryMat : pastryLightMat
    );
    puff.scale.set(0.95, 0.76, 1.18);
    puff.position.set(Math.sin(ang) * arcR, 0.0085 * taper, Math.cos(ang) * arcR - 0.020);
    puff.rotation.y = ang;
    puff.castShadow = true;
    puff.receiveShadow = true;
    croissantGroup.add(puff);
  }
  croissantGroup.position.set(0.0, topSurfaceY + 0.0045, 0.002);
  croissantGroup.rotation.y = -0.35;
  group.add(croissantGroup);

  return group;
}

/**
 * Builds the west stack of 5 ceramic side plates topped with a berry bowl.
 */
function buildWestPlateStack(spec, tex) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);

  const R = spec.radius; // 0.058
  const count = spec.plateCount ?? 5;
  const mats = [
    new THREE.MeshStandardMaterial({ map: tex.creamCeramicTex, roughness: 0.22, envMapIntensity: 0.85 }),
    new THREE.MeshStandardMaterial({ map: tex.terracottaCeramicTex, roughness: 0.25, envMapIntensity: 0.8 }),
    new THREE.MeshStandardMaterial({ map: tex.sageCeramicTex, roughness: 0.23, envMapIntensity: 0.8 }),
  ];

  const plateGeo = createPlateGeometry(R, 0.011);
  const stepY = 0.0092;
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(plateGeo, mats[i % mats.length]);
    p.position.set(Math.cos(i * 1.4) * 0.0014, i * stepY, Math.sin(i * 1.8) * 0.0014);
    p.rotation.y = i * 0.55;
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
  }

  // Small white glazed ceramic bowl perched on top with fresh berries
  const bowlBaseY = (count - 1) * stepY + 0.004;
  const bowlProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.022, 0.0),
    new THREE.Vector2(0.036, 0.014),
    new THREE.Vector2(0.042, 0.032),
    new THREE.Vector2(0.039, 0.033),
    new THREE.Vector2(0.032, 0.016),
    new THREE.Vector2(0.0, 0.006),
  ];
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry(bowlProfile, 32),
    mats[0]
  );
  bowl.position.y = bowlBaseY;
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  group.add(bowl);

  const blueberryMat = new THREE.MeshStandardMaterial({ color: 0x263259, roughness: 0.42, metalness: 0.05 });
  const strawberryMat = new THREE.MeshStandardMaterial({ color: 0xc22a27, roughness: 0.36, metalness: 0.02 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.72 });

  const berryOffsets = [
    [-0.014, 0.022, -0.008, 'straw'],
    [0.012, 0.023, -0.010, 'straw'],
    [0.002, 0.025, 0.010, 'straw'],
    [-0.010, 0.021, 0.014, 'blue'],
    [0.016, 0.021, 0.010, 'blue'],
    [0.0, 0.021, -0.016, 'blue'],
    [-0.020, 0.022, 0.004, 'blue'],
    [0.006, 0.027, 0.000, 'blue'],
    [-0.006, 0.028, -0.004, 'blue'],
  ];
  for (const [bx, by, bz, kind] of berryOffsets) {
    if (kind === 'straw') {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.015, 12), strawberryMat);
      s.position.set(bx, bowlBaseY + by, bz);
      s.rotation.set(Math.PI + 0.45 * (bz * 40), bx * 30, 0.35);
      s.castShadow = true;
      group.add(s);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.003, 6), leafMat);
      cap.position.set(bx, bowlBaseY + by + 0.006, bz);
      group.add(cap);
    } else {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 10, 10), blueberryMat);
      b.position.set(bx, bowlBaseY + by, bz);
      b.castShadow = true;
      group.add(b);
    }
  }

  return group;
}

/**
 * Builds the central breakfast plate setting on the linen placemat:
 * sunny-side-up fried egg, 2 wavy crispy bacon strips, and a golden toast triangle.
 */
function buildCenterBreakfastPlate(spec, tex) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);

  const R = spec.radius; // 0.068
  const plateMat = new THREE.MeshStandardMaterial({
    map: tex.cobaltCeramicTex,
    roughness: 0.20,
    metalness: 0.02,
    envMapIntensity: 0.85,
  });
  const plate = new THREE.Mesh(createPlateGeometry(R, 0.014), plateMat);
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  const foodY = 0.0058;

  // Organic wavy egg white
  const eggShape = new THREE.Shape();
  const eggPts = 28;
  for (let i = 0; i <= eggPts; i++) {
    const a = (i / eggPts) * Math.PI * 2;
    const wobble = 1.0 + Math.sin(a * 3.0 + 0.5) * 0.14 + Math.cos(a * 5.0) * 0.07;
    const ex = Math.cos(a) * 0.029 * wobble;
    const ey = Math.sin(a) * 0.025 * wobble;
    if (i === 0) eggShape.moveTo(ex, ey);
    else eggShape.lineTo(ex, ey);
  }
  const eggWhiteGeo = new THREE.ExtrudeGeometry(eggShape, {
    depth: 0.0028,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.0018,
    bevelThickness: 0.0014,
  });
  eggWhiteGeo.rotateX(-Math.PI / 2);
  const eggWhite = new THREE.Mesh(
    eggWhiteGeo,
    new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.34, metalness: 0.0 })
  );
  eggWhite.position.set(-0.014, foodY, 0.010);
  eggWhite.castShadow = true;
  eggWhite.receiveShadow = true;
  group.add(eggWhite);

  // Glossy golden sunny-side-up yolk dome
  const yolk = new THREE.Mesh(
    new THREE.SphereGeometry(0.011, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xf5a616, roughness: 0.14, metalness: 0.02, envMapIntensity: 0.9 })
  );
  yolk.scale.set(1.0, 0.58, 1.0);
  yolk.position.set(-0.011, foodY + 0.0038, 0.008);
  yolk.castShadow = true;
  group.add(yolk);

  // 2 crispy wavy bacon strips
  const baconMat = new THREE.MeshStandardMaterial({
    map: tex.baconTex,
    roughness: 0.58,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  for (let b = 0; b < 2; b++) {
    const bGeo = new THREE.PlaneGeometry(0.056, 0.015, 16, 2);
    const pos = bGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(x * 165.0 + b * 2.1) * 0.0028);
    }
    bGeo.computeVertexNormals();
    bGeo.rotateX(-Math.PI / 2);
    const strip = new THREE.Mesh(bGeo, baconMat);
    strip.position.set(0.014, foodY + 0.0035 + b * 0.003, -0.016 + b * 0.016);
    strip.rotation.y = 0.42 + b * 0.14;
    strip.castShadow = true;
    strip.receiveShadow = true;
    group.add(strip);
  }

  // Diagonal toasted bread half-triangle tucked on plate edge
  const toastShape = new THREE.Shape();
  toastShape.moveTo(-0.024, -0.018);
  toastShape.lineTo(0.026, -0.018);
  toastShape.lineTo(-0.022, 0.024);
  toastShape.closePath();
  const toastTriGeo = new THREE.ExtrudeGeometry(toastShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.001,
    bevelThickness: 0.001,
  });
  toastTriGeo.rotateX(-Math.PI / 2);
  const tTri = new THREE.Mesh(toastTriGeo, [
    new THREE.MeshStandardMaterial({ map: tex.toastTex, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x7c431b, roughness: 0.92 }),
  ]);
  tTri.position.set(-0.018, foodY + 0.0015, -0.016);
  tTri.rotation.set(0.10, -0.32, 0.06);
  tTri.castShadow = true;
  group.add(tTri);

  // Flanking brushed stainless-steel fork & butter knife on placemat
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde2,
    roughness: 0.18,
    metalness: 0.90,
    envMapIntensity: 1.0,
  });

  // Fork (left)
  const forkGroup = new THREE.Group();
  const fHandle = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.0022, 0.068), steelMat);
  fHandle.position.set(0, 0.0018, 0.016);
  forkGroup.add(fHandle);
  const fNeck = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0018, 0.006), steelMat);
  fNeck.position.set(0, 0.0020, -0.020);
  forkGroup.add(fNeck);
  for (let t = -1.5; t <= 1.5; t += 1) {
    const tine = new THREE.Mesh(new THREE.BoxGeometry(0.0013, 0.0014, 0.018), steelMat);
    tine.position.set(t * 0.0031, 0.0020, -0.032);
    forkGroup.add(tine);
  }
  forkGroup.position.set(-R - 0.016, 0.0, 0.005);
  forkGroup.rotation.y = 0.04;
  group.add(forkGroup);

  // Butter Knife (right)
  const knifeGroup = new THREE.Group();
  const kHandle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0028, 0.052), steelMat);
  kHandle.position.set(0, 0.0020, 0.024);
  knifeGroup.add(kHandle);
  const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.0082, 0.0012, 0.048), steelMat);
  kBlade.position.set(0, 0.0018, -0.024);
  knifeGroup.add(kBlade);
  knifeGroup.position.set(R + 0.014, 0.0, 0.004);
  knifeGroup.rotation.y = -0.04;
  group.add(knifeGroup);

  return group;
}

/**
 * Builds the center-right espresso cup & saucer on a round cork coaster with demitasse spoon & steam.
 */
function buildCenterEspressoCup(spec, tex) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);

  // Round cork coaster underneath
  const coaster = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.radius, spec.radius, 0.0032, 36),
    new THREE.MeshStandardMaterial({ color: 0xb08456, roughness: 0.92, metalness: 0.0 })
  );
  coaster.position.y = 0.0016;
  coaster.receiveShadow = true;
  coaster.castShadow = true;
  group.add(coaster);

  // Saucer
  const ceramicMat = new THREE.MeshStandardMaterial({
    map: tex.cobaltCeramicTex,
    roughness: 0.20,
    metalness: 0.02,
    envMapIntensity: 0.85,
  });
  const saucer = new THREE.Mesh(createPlateGeometry(0.040, 0.009), ceramicMat);
  saucer.position.y = 0.0032;
  saucer.castShadow = true;
  saucer.receiveShadow = true;
  group.add(saucer);

  // Demitasse cup body
  const cupProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.014, 0.0),
    new THREE.Vector2(0.020, 0.018),
    new THREE.Vector2(0.023, 0.044),
    new THREE.Vector2(0.021, 0.045),
    new THREE.Vector2(0.019, 0.042),
    new THREE.Vector2(0.016, 0.016),
    new THREE.Vector2(0.0, 0.008),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 32), ceramicMat);
  cup.position.y = 0.0062;
  cup.castShadow = true;
  cup.receiveShadow = true;
  group.add(cup);

  // Espresso crema top
  const crema = new THREE.Mesh(
    new THREE.CircleGeometry(0.0195, 28),
    new THREE.MeshStandardMaterial({ map: tex.espressoCremaTex, roughness: 0.14, envMapIntensity: 0.9 })
  );
  crema.rotation.x = -Math.PI / 2;
  crema.position.y = 0.043;
  group.add(crema);

  // Handle
  const hCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.021, 0.039, 0),
    new THREE.Vector3(0.032, 0.034, 0),
    new THREE.Vector3(0.031, 0.020, 0),
    new THREE.Vector3(0.019, 0.016, 0),
  ]);
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(hCurve, 16, 0.0024, 10, false),
    new THREE.MeshStandardMaterial({ color: 0xf4f0e7, roughness: 0.22 })
  );
  handle.rotation.y = -0.6;
  handle.castShadow = true;
  group.add(handle);

  // Small brass demitasse spoon resting on saucer
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b15e,
    roughness: 0.24,
    metalness: 0.88,
  });
  const sStem = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.0012, 0.042, 8), brassMat);
  sStem.rotation.z = Math.PI / 2;
  sStem.rotation.y = 0.55;
  sStem.position.set(0.012, 0.0115, 0.024);
  group.add(sStem);
  const sBowl = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 8), brassMat);
  sBowl.scale.set(1.3, 0.35, 0.9);
  sBowl.position.set(0.028, 0.0118, 0.014);
  group.add(sBowl);

  const steam = createSteamPlume(tex.steamTex, 0.052, 0.010, 4, 0.058);
  group.add(steam.group);

  return { group, steam };
}

/**
 * Builds the glass strawberry jam jar with pleated gingham cloth lid & twine tie.
 */
function buildJamJar(spec, tex) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);

  const R = spec.radius; // 0.026
  // Ruby-red strawberry jam core visible through clear glass wall
  const jamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.86, R * 0.86, 0.040, 28),
    new THREE.MeshStandardMaterial({
      color: 0x8d131a,
      roughness: 0.14,
      metalness: 0.02,
      emissive: new THREE.Color(0x280406),
      emissiveIntensity: 0.25,
    })
  );
  jamCore.position.y = 0.023;
  group.add(jamCore);

  // Outer clear glass jar shell
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.08,
    transparent: true,
    opacity: 0.34,
    envMapIntensity: 1.25,
  });
  const jarWall = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.96, R * 0.96, 0.050, 28),
    glassMat
  );
  jarWall.position.y = 0.025;
  jarWall.castShadow = true;
  group.add(jarWall);

  // Front printed paper label
  const labelGeo = new THREE.CylinderGeometry(
    R * 0.975,
    R * 0.975,
    0.026,
    24,
    1,
    true,
    -Math.PI * 0.35,
    Math.PI * 0.70
  );
  const label = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({ map: tex.jamLabelTex, roughness: 0.84 })
  );
  label.position.y = 0.025;
  group.add(label);

  // Pleated red gingham cloth lid cover
  const clothMat = new THREE.MeshStandardMaterial({
    map: tex.ginghamTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const lidTop = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.90, R * 1.04, 0.015, 24),
    clothMat
  );
  lidTop.position.y = 0.055;
  lidTop.castShadow = true;
  group.add(lidTop);

  // Natural hemp twine tie around jar neck
  const twine = new THREE.Mesh(
    new THREE.TorusGeometry(R * 0.89, 0.0018, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xc8aa78, roughness: 0.95 })
  );
  twine.rotation.x = Math.PI / 2;
  twine.position.y = 0.050;
  group.add(twine);

  return group;
}

/**
 * Builds the ceramic butter dish with pale golden butter stick & arched lid knob.
 */
function buildButterDish(spec, tex) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);
  group.rotation.y = ((spec.rotationYDeg ?? 0) * Math.PI) / 180;

  const [W, H, D] = spec.size;
  const ceramicMat = new THREE.MeshStandardMaterial({
    map: tex.creamCeramicTex,
    roughness: 0.22,
    metalness: 0.02,
    envMapIntensity: 0.85,
  });

  // Dish tray
  const tray = new THREE.Mesh(
    createRoundedBoxGeometry(W, 0.007, D, 0.008, 0.0015),
    ceramicMat
  );
  tray.position.y = 0.0035;
  tray.castShadow = true;
  tray.receiveShadow = true;
  group.add(tray);

  // Peek of pale yellow butter underneath
  const butter = new THREE.Mesh(
    new THREE.BoxGeometry(W * 0.68, 0.010, D * 0.56),
    new THREE.MeshStandardMaterial({ color: 0xf7e396, roughness: 0.38 })
  );
  butter.position.y = 0.010;
  group.add(butter);

  // Slightly ajar ceramic dome lid (shifted slightly back for storytelling charm)
  const lid = new THREE.Mesh(
    createRoundedBoxGeometry(W * 0.78, H - 0.012, D * 0.72, 0.008, 0.0025),
    ceramicMat
  );
  lid.position.set(0.002, 0.007 + (H - 0.012) * 0.5, -0.001);
  lid.castShadow = true;
  group.add(lid);

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.0048, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xc96a46, roughness: 0.26 })
  );
  knob.scale.set(1.3, 0.85, 0.9);
  knob.position.set(0.002, H - 0.003, -0.001);
  group.add(knob);

  return group;
}

/**
 * Builds the glass & brushed-brass French press coffee carafe behind Sector 3.
 */
function buildFrenchPress(spec) {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.center[0], spec.baseY, spec.center[2]);

  const R = spec.radius; // 0.038
  const H = spec.height; // 0.185

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a955,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.0,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x1e1d1c,
    roughness: 0.42,
    metalness: 0.15,
  });

  // Weighted base cradle
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R * 1.05, 0.016, 36), brassMat);
  base.position.y = 0.008;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Dark brewed coffee liquid inside carafe
  const coffeeLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.88, R * 0.88, H * 0.56, 32),
    new THREE.MeshStandardMaterial({ color: 0x24130a, roughness: 0.14, metalness: 0.05 })
  );
  coffeeLiquid.position.y = 0.016 + H * 0.28;
  group.add(coffeeLiquid);

  // Glass carafe body
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.94, R * 0.94, H - 0.048, 36),
    new THREE.MeshStandardMaterial({
      color: 0xfefefe,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.34,
      envMapIntensity: 1.25,
    })
  );
  glass.position.y = 0.016 + (H - 0.048) * 0.5;
  glass.castShadow = true;
  group.add(glass);

  // Brass frame bands & vertical cage struts
  for (const bandY of [0.056, 0.106, H - 0.036]) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(R * 0.985, R * 0.985, 0.007, 36, 1, true),
      brassMat
    );
    band.position.y = bandY;
    group.add(band);
  }
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + 0.4;
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0018, 0.0018, H - 0.044, 8),
      brassMat
    );
    strut.position.set(Math.cos(a) * R * 0.99, 0.016 + (H - 0.044) * 0.5, Math.sin(a) * R * 0.99);
    group.add(strut);
  }

  // Dome brass lid
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.96, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.48),
    brassMat
  );
  lid.scale.set(1, 0.48, 1);
  lid.position.y = H - 0.036;
  lid.castShadow = true;
  group.add(lid);

  // Plunger rod & black knob
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.028, 10), brassMat);
  rod.position.y = H - 0.016;
  group.add(rod);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 12), blackMat);
  knob.scale.set(1.0, 0.72, 1.0);
  knob.position.y = H - 0.003;
  knob.castShadow = true;
  group.add(knob);

  // Curved side handle pointing toward -X (away from track)
  const hCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-R * 0.98, H - 0.052, 0),
    new THREE.Vector3(-R * 1.48, H - 0.062, 0),
    new THREE.Vector3(-R * 1.46, 0.052, 0),
    new THREE.Vector3(-R * 0.98, 0.052, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 20, 0.0042, 10, false), blackMat);
  handle.castShadow = true;
  group.add(handle);

  return group;
}

/**
 * Builds the warm butcher-block oak countertop, cream Shaker base cabinets,
 * brass cup pulls, and two tucked oak breakfast bar stools.
 */
function buildBreakfastCounterBase(tex) {
  const counterGroup = new THREE.Group();
  counterGroup.name = 'BreakfastCounterStructure';

  const { width, depth, thickness } = COUNTER_DIMENSIONS;

  const woodTopMat = new THREE.MeshStandardMaterial({
    map: tex.butcherBlockTex,
    bumpMap: tex.butcherBlockBumpTex,
    bumpScale: 0.0025,
    roughnessMap: tex.butcherBlockRoughTex,
    roughness: 0.54,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });

  // Butcher-block countertop (top face strictly at Y = 0.0)
  const slabGeo = createRoundedBoxGeometry(width, thickness, depth, 0.006, 0.0035);
  const slab = new THREE.Mesh(slabGeo, woodTopMat);
  slab.position.set(0, -thickness * 0.5, 0);
  slab.receiveShadow = true;
  slab.castShadow = true;
  counterGroup.add(slab);

  // Clean flat top plane to guarantee crisp UV mapping and zero bevel distortion under track
  const topSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.006, depth - 0.006),
    woodTopMat
  );
  topSurface.rotation.x = -Math.PI / 2;
  topSurface.position.set(0, -0.0001, 0);
  topSurface.receiveShadow = true;
  counterGroup.add(topSurface);

  // Cream painted Shaker cabinetry tucked underneath counter overhang
  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0xeae1d2,
    roughness: 0.62,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xddd3c2,
    roughness: 0.65,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c4a,
    roughness: 0.28,
    metalness: 0.85,
  });

  const cabH = 0.776;
  const cabD = depth - 0.14; // generous front seating overhang
  const cabCenterZ = -0.07;
  const cabCenterY = -thickness - cabH * 0.5;

  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.06, cabH, cabD),
    cabinetMat
  );
  cabBody.position.set(0, cabCenterY, cabCenterZ);
  cabBody.receiveShadow = true;
  cabBody.castShadow = true;
  counterGroup.add(cabBody);

  // Two Shaker recessed cabinet door fronts & brass cup pulls on front side
  for (const dx of [-0.30, 0.30]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.016), trimMat);
    panel.position.set(dx, cabCenterY - 0.04, cabCenterZ + cabD * 0.5 + 0.006);
    counterGroup.add(panel);

    const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.016), trimMat);
    drawer.position.set(dx, -thickness - 0.095, cabCenterZ + cabD * 0.5 + 0.006);
    counterGroup.add(drawer);

    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.018), brassMat);
    pull.position.set(dx, -thickness - 0.095, cabCenterZ + cabD * 0.5 + 0.020);
    counterGroup.add(pull);
  }

  // Toe-kick base plinth resting on kitchen floor (Y = -0.82m)
  const toeKick = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.08, 0.085, cabD - 0.06),
    new THREE.MeshStandardMaterial({ color: 0x3b332c, roughness: 0.78 })
  );
  toeKick.position.set(0, -0.777, cabCenterZ - 0.02);
  counterGroup.add(toeKick);

  // Two oak & brass breakfast bar stools tucked subtly under front overhang
  const stoolWoodMat = new THREE.MeshStandardMaterial({ color: 0xb98958, roughness: 0.58 });
  for (const sx of [-0.34, 0.34]) {
    const stool = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.135, 0.028, 28), stoolWoodMat);
    seat.position.y = -0.22;
    seat.castShadow = true;
    stool.add(seat);

    for (let l = 0; l < 4; l++) {
      const a = (l / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.61, 10), stoolWoodMat);
      leg.position.set(Math.cos(a) * 0.095, -0.515, Math.sin(a) * 0.095);
      leg.rotation.z = -Math.cos(a) * 0.08;
      leg.rotation.x = Math.sin(a) * 0.08;
      stool.add(leg);
    }
    const footrest = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.0055, 8, 24), brassMat);
    footrest.rotation.x = Math.PI / 2;
    footrest.position.y = -0.60;
    stool.add(footrest);

    stool.position.set(sx, 0, depth * 0.5 + 0.01);
    counterGroup.add(stool);
  }

  return counterGroup;
}

/**
 * Rebuilds the entire diorama as a sunlit Morning Breakfast Counter where the
 * coaster track loops cleanly around steaming coffee mugs, a retro toaster,
 * and stacks of glazed ceramic breakfast plates.
 */
export function buildProceduralDeskDiorama(/* manifest */) {
  const tex = getBreakfastTextures();
  const root = new THREE.Group();
  root.name = 'MorningBreakfastCounterRoot';

  const nightGlowGroup = new THREE.Group();
  nightGlowGroup.name = 'BreakfastSteamAndAccentGroup';
  const contactShadowGroup = new THREE.Group();
  contactShadowGroup.name = 'BreakfastContactShadowGroup';
  const steamPlumes = [];
  let toastSlices = [];

  // 1. Butcher-block oak countertop, cream Shaker base cabinets, and oak bar stools
  const counterBase = buildBreakfastCounterBase(tex);
  root.add(counterBase);

  // 2. Woven striped linen placemat in the central courtyard
  const placemat = new THREE.Mesh(
    createRoundedBoxGeometry(PLACEMAT_SPEC.width, PLACEMAT_SPEC.height, PLACEMAT_SPEC.depth, 0.008, 0.0005),
    new THREE.MeshStandardMaterial({
      map: tex.placematTex,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  placemat.position.set(PLACEMAT_SPEC.center[0], PLACEMAT_SPEC.center[1], PLACEMAT_SPEC.center[2]);
  placemat.receiveShadow = true;
  root.add(placemat);

  // 3. Sector 2 Helix: Terracotta & Cream Latte Mug with rosetta art + rising steam
  const mugWestSpec = getPropSpec('coffee_mug_west');
  const mugWest = buildLatteMug(
    mugWestSpec,
    tex.terracottaCeramicTex,
    0xf5ede0,
    tex.latteRosettaTex,
    tex.steamTex,
    { handleColor: 0xf4ece0 }
  );
  root.add(mugWest.group);
  steamPlumes.push(mugWest.steam);
  function addAo(x, z, rx, rz, y = 0.0008, op = 0.32) {
    const ao = createContactShadowDisc(rx, rz, y, op);
    ao.position.x = x;
    ao.position.z = z;
    contactShadowGroup.add(ao);
  }
  addAo(mugWestSpec.center[0], mugWestSpec.center[2], 0.044, 0.044, 0.0008, 0.35);

  // 4. Sector 4 Corkscrew: Tall Sage-Green Ribbed Diner Mug with heart art + rising steam
  const mugEastSpec = getPropSpec('coffee_mug_east');
  const mugEast = buildLatteMug(
    mugEastSpec,
    tex.sageCeramicTex,
    0xf4efe5,
    tex.latteHeartTex,
    tex.steamTex,
    { ribbed: true, handleColor: 0x7e9c88 }
  );
  root.add(mugEast.group);
  steamPlumes.push(mugEast.steam);
  addAo(mugEastSpec.center[0], mugEastSpec.center[2], 0.046, 0.046, 0.0008, 0.36);

  // 5. Sector 1 Arch: Retro Cream & Chrome 2-Slice Toaster with golden toast slices
  const toasterSpec = getPropSpec('retro_toaster');
  const toaster = buildRetroToaster(toasterSpec, tex);
  root.add(toaster.group);
  toastSlices = toaster.toastSlices;
  addAo(toasterSpec.center[0], toasterSpec.center[2], 0.105, 0.082, 0.0008, 0.38);

  // 6. Sector 5 C-Curve: Tall Stack of 8 Glazed Breakfast Plates + napkin & croissant
  const stackEastSpec = getPropSpec('plate_stack_east');
  root.add(buildEastPlateStack(stackEastSpec, tex));
  addAo(stackEastSpec.center[0], stackEastSpec.center[2], 0.095, 0.095, 0.0008, 0.34);

  // 7. Back-Left: Stack of 5 Ceramic Side Plates + Berry Bowl
  const stackWestSpec = getPropSpec('plate_stack_west');
  root.add(buildWestPlateStack(stackWestSpec, tex));
  addAo(stackWestSpec.center[0], stackWestSpec.center[2], 0.072, 0.072, 0.0008, 0.32);

  // 8. Central Breakfast Plate + sunny-side-up egg + bacon + toast + cutlery
  const plateCenterSpec = getPropSpec('breakfast_plate_center');
  root.add(buildCenterBreakfastPlate(plateCenterSpec, tex));
  addAo(plateCenterSpec.center[0], plateCenterSpec.center[2], 0.078, 0.078, 0.0026, 0.24);

  // 9. Center-Right Espresso Cup & Saucer on cork coaster + spoon + steam
  const espressoSpec = getPropSpec('espresso_cup_center');
  const espresso = buildCenterEspressoCup(espressoSpec, tex);
  root.add(espresso.group);
  steamPlumes.push(espresso.steam);
  addAo(espressoSpec.center[0], espressoSpec.center[2], 0.052, 0.052, 0.0026, 0.25);

  // 10. Glass Strawberry Jam Jar with red gingham cloth lid
  const jamSpec = getPropSpec('jam_jar');
  root.add(buildJamJar(jamSpec, tex));
  addAo(jamSpec.center[0], jamSpec.center[2], 0.032, 0.032, 0.0026, 0.28);

  // 11. Covered Ceramic Butter Dish
  const butterSpec = getPropSpec('butter_dish');
  root.add(buildButterDish(butterSpec, tex));
  addAo(butterSpec.center[0], butterSpec.center[2], 0.042, 0.030, 0.0026, 0.24);

  // 12. Glass & Brass French Press Coffee Carafe behind Sector 3 bridge
  const pressSpec = getPropSpec('french_press');
  root.add(buildFrenchPress(pressSpec));
  addAo(pressSpec.center[0], pressSpec.center[2], 0.050, 0.050, 0.0008, 0.36);

  root.add(contactShadowGroup);
  root.add(nightGlowGroup);

  const contactShadowPlane = contactShadowGroup.children[0] || null;
  const dummyLedRing = new THREE.Mesh(
    new THREE.RingGeometry(0.001, 0.002, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  dummyLedRing.visible = false;

  /**
   * Animates rising coffee steam plumes and a subtle warm toast breathing bob.
   */
  function updateProps(elapsedTime = 0) {
    for (const plume of steamPlumes) {
      for (const w of plume.wisps) {
        const cycle = (elapsedTime * w.speed + w.phase) % 1.0;
        const fade = Math.sin(cycle * Math.PI);
        w.sprite.position.y = w.originY + cycle * w.heightSpan;
        w.sprite.position.x = Math.sin(elapsedTime * 0.7 + w.driftAngle + cycle * 4.0) * (0.005 + cycle * 0.011);
        w.sprite.position.z = Math.cos(elapsedTime * 0.55 + w.driftAngle + cycle * 3.2) * (0.004 + cycle * 0.008);
        const s = w.baseRadius * (1.5 + cycle * 2.4);
        w.sprite.scale.set(s, s * 1.18, 1);
        w.mat.opacity = fade * 0.24;
      }
    }

    for (let i = 0; i < toastSlices.length; i++) {
      const sl = toastSlices[i];
      sl.mesh.position.y = sl.baseY + Math.sin(elapsedTime * 1.2 + i * 1.6) * 0.0006;
    }
  }

  return {
    root,
    nightGlowGroup,
    contactShadowGroup,
    contactShadowPlane,
    micBlueLedRing: dummyLedRing,
    glbMicLedMaterials: [],
    goldenWindowMaterials: [],
    calibrateDeskPropsGlb: () => {},
    updateLightingMaterials: () => {},
    setMonitorHighScoresVisible: () => {},
    updateProps,
  };
}
