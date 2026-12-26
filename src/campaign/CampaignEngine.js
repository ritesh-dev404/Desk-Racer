import * as THREE from 'three';
import {
  getCarById,
  getLevelByNumber,
  getMapById,
  getRoadSectionType,
  sampleRoadCenter,
  sampleRoadSlopeX,
} from './campaignData.js';
import {
  createBuildingFacadeTexture,
  createCheckeredTexture,
  createGroundTexture,
  createRoadTexture,
  createSkyGradientTexture,
} from './CampaignTextures.js';
import {
  buildCoin,
  buildGantry,
  buildObstacle,
  buildPlayerCar,
  buildSceneryProp,
  buildStreetlight,
  buildTrafficVehicle,
} from './CampaignModels.js';
import { createCampaignAudio } from './CampaignAudio.js';

function disposeObject3D(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

function makeRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Self-contained 3D Highway & Circuit Racing Engine for Levels 1–20 & Maps 1–10.
 * Shares the host app's single WebGLRenderer to avoid duplicate WebGL contexts.
 */
export function createCampaignEngine({ renderer, environment, isSoftwareGl, afterDraw, callbacks }) {
  const scene = new THREE.Scene();
  if (environment) {
    scene.environment = environment;
    scene.environmentIntensity = 0.72;
  }
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / Math.max(1, window.innerHeight), 0.2, 420);
  const audio = createCampaignAudio();
  let carHeadlight = null;

  let running = false;
  let paused = false;
  let rafId = 0;
  let lastFrameMs = 0;
  let phase = 'idle'; // 'idle' | 'preview' | 'countdown' | 'racing' | 'paused' | 'victory' | 'gameover'
  let countdownTimer = 0;
  let lastCountdownInt = 4;

  let activeLevel = getLevelByNumber(1);
  let activeMap = getMapById(activeLevel.mapId);
  let activeCar = getCarById('apex_f1');
  let cameraMode = 1; // 1: Chase, 2: Low, 3: Hood, 4: Drone

  // World containers
  let worldGroup = null;
  let playerObj = null;
  let weatherPoints = null;
  let weatherMode = 'clear';
  let bossDrone = null;

  // Dynamic gameplay lists
  let trafficItems = [];
  let obstacleItems = [];
  let coinItems = [];

  // Input state
  const input = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    nitro: false,
  };

  // Race telemetry
  let distM = 0;
  let lateralX = 0; // relative to road centerline
  let lateralVel = 0;
  let speedMps = 0;
  let nitroFuel = 100;
  let isBoosting = false;
  let integrity = 3;
  let maxIntegrity = 3;
  let invulnTimer = 0;
  let shakeMag = 0;
  let elapsedSec = 0;
  let score = 0;
  let coinsCollected = 0;
  let coinsTotal = 0;
  let coinCombo = 0;
  let maxCombo = 1;
  let coinComboTimer = 0;
  let previewAngle = 0;
  let hudAccum = 0;
  let nitroBeeped = false;

  function clearWorld() {
    if (worldGroup) {
      scene.remove(worldGroup);
      disposeObject3D(worldGroup);
      worldGroup = null;
    }
    trafficItems = [];
    obstacleItems = [];
    coinItems = [];
    playerObj = null;
    weatherPoints = null;
    bossDrone = null;
  }

  /**
   * Constructs the curved road ribbon mesh + left/right barriers + bridges + tunnels.
   */
  function buildRoadGeometry(levelCfg, mapCfg, parent) {
    const startDist = -42;
    const total = levelCfg.distanceM;
    const width = levelCfg.roadWidth;
    const halfW = width * 0.5;
    const segLen = 6;
    const extraTail = 110;
    const maxDist = total + extraTail;
    const steps = Math.ceil((maxDist - startDist) / segLen);

    const positions = [];
    const uvs = [];
    const indices = [];

    const bPositionsL = [];
    const bPositionsR = [];
    const bIndices = [];

    for (let i = 0; i <= steps; i++) {
      const d = Math.min(maxDist, startDist + i * segLen);
      const c = d <= 0 ? { x: 0, y: 0 } : sampleRoadCenter(d, levelCfg);
      const z = -d;
      positions.push(c.x - halfW, c.y, z);
      positions.push(c.x + halfW, c.y, z);
      const v = (d - startDist) / 16;
      uvs.push(0, v);
      uvs.push(1, v);

      // Barriers slightly raised along edges
      const bOff = halfW + 0.35;
      bPositionsL.push(c.x - bOff, c.y, z, c.x - bOff, c.y + 0.92, z);
      bPositionsR.push(c.x + bOff, c.y, z, c.x + bOff, c.y + 0.92, z);

      if (i < steps) {
        const idx = i * 2;
        indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
        bIndices.push(idx, idx + 2, idx + 1, idx + 1, idx + 2, idx + 3);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const roadTex = createRoadTexture(mapCfg);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: mapCfg.weather === 'rain' ? 0.25 : 0.78,
      metalness: mapCfg.weather === 'rain' ? 0.35 : 0.08,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    parent.add(roadMesh);

    // Barriers
    const bMatL = new THREE.MeshStandardMaterial({
      color: mapCfg.palette.barrierA,
      emissive: mapCfg.palette.timeOfDay === 'night' || mapCfg.id === 'futuristic_track' ? mapCfg.palette.barrierA : 0x000000,
      emissiveIntensity: mapCfg.id === 'futuristic_track' ? 0.55 : 0.2,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const bMatR = new THREE.MeshStandardMaterial({
      color: mapCfg.palette.barrierB,
      emissive: mapCfg.id === 'futuristic_track' || mapCfg.id === 'night_city' ? mapCfg.palette.barrierB : 0x000000,
      emissiveIntensity: mapCfg.id === 'futuristic_track' ? 0.55 : 0.2,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const barGeoL = new THREE.BufferGeometry();
    barGeoL.setAttribute('position', new THREE.Float32BufferAttribute(bPositionsL, 3));
    barGeoL.setIndex(bIndices);
    barGeoL.computeVertexNormals();
    const barGeoR = new THREE.BufferGeometry();
    barGeoR.setAttribute('position', new THREE.Float32BufferAttribute(bPositionsR, 3));
    barGeoR.setIndex(bIndices);
    barGeoR.computeVertexNormals();
    parent.add(new THREE.Mesh(barGeoL, bMatL), new THREE.Mesh(barGeoR, bMatR));

    // Ground plane extending beyond the road & horizon fog
    const groundTex = createGroundTexture(mapCfg);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(540, maxDist + 320), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -1.65, -(maxDist * 0.5));
    ground.receiveShadow = true;
    parent.add(ground);

    // Coastal ocean sheet on Beach Road
    if (mapCfg.id === 'beach_road') {
      const seaMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.18,
        metalness: 0.55,
      });
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, maxDist + 240), seaMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(140, -1.1, -(maxDist * 0.5));
      parent.add(sea);
    }

    // Bridge trusses & tunnel arches
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.72 });
    const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, side: THREE.DoubleSide });
    const tunnelLightMat = new THREE.MeshBasicMaterial({ color: mapCfg.id === 'futuristic_track' ? 0x00e5ff : 0xfde68a });

    for (let d = 24; d < total; d += 18) {
      const sec = getRoadSectionType(d, levelCfg);
      if (sec === 'standard') continue;
      const c = sampleRoadCenter(d, levelCfg);
      const slope = sampleRoadSlopeX(d, levelCfg);
      const yaw = Math.atan(slope);

      if (sec === 'bridge') {
        const truss = new THREE.Group();
        truss.position.set(c.x, c.y, -d);
        truss.rotation.y = -yaw;
        for (const sx of [-halfW - 0.8, halfW + 0.8]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.65), bridgeMat);
          post.position.set(sx, 2.5, 0);
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 6.0, 0.95), bridgeMat);
          pillar.position.set(sx, -3.0, 0);
          truss.add(post, pillar);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 2.2, 0.42, 0.55), bridgeMat);
        beam.position.set(0, 5.1, 0);
        truss.add(beam);
        parent.add(truss);
      } else if (sec === 'tunnel') {
        const arch = new THREE.Group();
        arch.position.set(c.x, c.y, -d);
        arch.rotation.y = -yaw;
        const shell = new THREE.Mesh(
          new THREE.CylinderGeometry(halfW + 1.4, halfW + 1.4, 18.2, 16, 1, true, 0, Math.PI),
          tunnelMat
        );
        shell.rotation.z = Math.PI / 2;
        shell.rotation.x = Math.PI / 2;
        shell.position.y = 0.0;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 10), tunnelLightMat);
        strip.position.y = halfW + 1.05;
        arch.add(shell, strip);
        parent.add(arch);
      }
    }

    // Start & Finish Gantries (start gantry 12m ahead for open sightline!)
    const checkeredTex = createCheckeredTexture();
    const startGantry = buildGantry(width, checkeredTex, 0x22c55e);
    const sc = sampleRoadCenter(12, levelCfg);
    startGantry.position.set(sc.x, sc.y + 0.5, -12);
    parent.add(startGantry);

    // Start line checkered stripe right under player
    const startLine = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 2.8),
      new THREE.MeshBasicMaterial({ map: checkeredTex })
    );
    startLine.rotation.x = -Math.PI / 2;
    startLine.position.set(0, 0.06, -1.5);
    parent.add(startLine);

    const finishGantry = buildGantry(width, checkeredTex, 0xff4500);
    const fc = sampleRoadCenter(total, levelCfg);
    finishGantry.position.set(fc.x, fc.y + 0.5, -total);
    parent.add(finishGantry);

    // Finish line stripe painted on road
    const finishLine = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 3.6),
      new THREE.MeshBasicMaterial({ map: checkeredTex })
    );
    finishLine.rotation.x = -Math.PI / 2;
    finishLine.position.set(fc.x, fc.y + 0.06, -total);
    parent.add(finishLine);
  }

  function buildSceneryAndLighting(levelCfg, mapCfg, parent) {
    const pal = mapCfg.palette;
    scene.background = new THREE.Color(pal.skyTop);
    scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);

    // Enclosing Sky Dome
    const skyTex = createSkyGradientTexture(mapCfg);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(320, 20, 14),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    skyDome.name = 'SkyDome';
    parent.add(skyDome);

    // Lighting rig (balanced ambient + strong sun + soft fill so cars & roads stay crisp day and night!)
    const isNight = pal.timeOfDay === 'night';
    const hemi = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, isNight ? pal.ambientInt * 1.45 : pal.ambientInt * 1.15);
    const dir = new THREE.DirectionalLight(pal.sun, isNight ? pal.sunInt * 1.45 : pal.sunInt * 1.1);
    dir.position.set(35, 65, 35);
    const amb = new THREE.AmbientLight(isNight ? 0x6b84c7 : 0xffffff, isNight ? 0.48 : 0.32);
    parent.add(hemi, dir, amb);

    // Dynamic headlight beam illuminating road ahead (stronger at night / rain)
    carHeadlight = new THREE.PointLight(isNight ? 0xdbeafe : 0xffffff, isNight ? 65 : 18, isNight ? 56 : 24, 1.3);
    carHeadlight.position.set(0, 2.4, -10);
    parent.add(carHeadlight);

    // Biome roadside props & streetlights
    const rng = makeRng(levelCfg.level * 101 + mapCfg.index * 37);
    const facadeTex = createBuildingFacadeTexture(
      pal.timeOfDay === 'night',
      `#${new THREE.Color(pal.accent).getHexString()}`
    );
    const total = levelCfg.distanceM;
    const halfW = levelCfg.roadWidth * 0.5;
    const spacing = isSoftwareGl ? 34 : 24;

    for (let d = 14; d < total + 60; d += spacing) {
      const c = sampleRoadCenter(d, levelCfg);
      const sec = getRoadSectionType(d, levelCfg);
      if (sec === 'tunnel') continue;

      for (const side of [-1, 1]) {
        // Don't place heavy scenery inside ocean on Beach right side
        if (mapCfg.id === 'beach_road' && side === 1 && sec === 'bridge') continue;
        const propOffset = halfW + 6.5 + rng() * 14;
        const prop = buildSceneryProp(mapCfg.propStyle, Math.floor(d + (side > 0 ? 7 : 0)), facadeTex, pal.accent);
        const s = 0.85 + rng() * 0.45;
        prop.scale.set(s, s, s);
        prop.position.set(c.x + side * propOffset, -1.6, -d);
        prop.rotation.y = rng() * Math.PI * 2;
        parent.add(prop);
      }

      // Streetlights every other segment
      if (Math.round(d / spacing) % 2 === 0 && sec !== 'bridge') {
        const lightColor = mapCfg.id === 'futuristic_track' ? 0x00e5ff : 0xfff3c4;
        const slR = buildStreetlight(lightColor, true);
        slR.position.set(c.x + halfW + 1.1, c.y, -d);
        const slL = buildStreetlight(lightColor, false);
        slL.position.set(c.x - halfW - 1.1, c.y, -d);
        parent.add(slR, slL);
      }
    }

    // Weather particles (Rain / Snow / Dust)
    weatherMode = mapCfg.weather;
    if (weatherMode !== 'clear') {
      const count = isSoftwareGl ? 180 : 420;
      const pts = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pts[i * 3] = (rng() - 0.5) * 44;
        pts[i * 3 + 1] = rng() * 24;
        pts[i * 3 + 2] = (rng() - 0.5) * 70;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const pCol = weatherMode === 'snow' ? 0xffffff : (weatherMode === 'rain' ? 0xbae6fd : 0xfcd34d);
      const pMat = new THREE.PointsMaterial({
        color: pCol,
        size: weatherMode === 'rain' ? 0.42 : 0.44,
        transparent: true,
        opacity: weatherMode === 'rain' ? 0.85 : 0.85,
      });
      weatherPoints = new THREE.Points(pGeo, pMat);
      parent.add(weatherPoints);
    }
  }

  function populateEntities(levelCfg, mapCfg, parent) {
    const rng = makeRng(levelCfg.level * 509 + 19);
    const total = levelCfg.distanceM;
    const halfW = levelCfg.roadWidth * 0.5;
    const laneOffset = halfW * 0.56;
    const lanes = [-laneOffset, 0, laneOffset];

    // Traffic vehicles
    const trafficGap = Math.max(26, 76 - levelCfg.trafficDensity * 48);
    const types = ['sedan', 'suv', 'truck', 'sport'];
    let tIdx = 0;
    for (let d = 55; d < total - 35; d += trafficGap + rng() * 20) {
      const lane = lanes[Math.floor(rng() * lanes.length)];
      const kind = types[tIdx % types.length];
      const built = buildTrafficVehicle(kind, tIdx++);
      const c = sampleRoadCenter(d, levelCfg);
      built.group.position.set(c.x + lane, c.y, -d);
      parent.add(built.group);
      trafficItems.push({
        group: built.group,
        d,
        laneX: lane,
        speedMps: 11 + rng() * 9 + levelCfg.diffTier * 1.4,
        halfW: built.halfW,
        halfL: built.halfL,
        hit: false,
      });
    }

    // Obstacles (static & moving lateral barriers / lasers)
    const obsGap = Math.max(32, 92 - levelCfg.obstacleDensity * 56);
    const obsKinds = levelCfg.isBoss || mapCfg.id === 'futuristic_track'
      ? ['barrier', 'cones', 'laser', 'barrel']
      : ['cones', 'barrier', 'barrel'];
    for (let d = 48; d < total - 30; d += obsGap + rng() * 18) {
      const isMoving = rng() < levelCfg.movingObstacleRatio;
      const kind = isMoving && levelCfg.diffTier >= 5 ? 'laser' : obsKinds[Math.floor(rng() * obsKinds.length)];
      const built = buildObstacle(kind, mapCfg.palette.accent);
      const baseLane = lanes[Math.floor(rng() * lanes.length)];
      const c = sampleRoadCenter(d, levelCfg);
      built.group.position.set(c.x + baseLane, c.y, -d);
      parent.add(built.group);
      obstacleItems.push({
        group: built.group,
        d,
        baseLaneX: baseLane,
        laneX: baseLane,
        isMoving,
        moveAmp: Math.max(1.8, halfW - built.halfW - 0.6),
        moveSpeed: 1.2 + rng() * 1.4 + levelCfg.diffTier * 0.16,
        phase: rng() * Math.PI * 2,
        halfW: built.halfW,
        halfL: built.halfL,
        hit: false,
      });
    }

    // Spinning collectible coins along curved sightlines
    const coinSpacing = 44;
    for (let d = 32; d < total - 20; d += coinSpacing) {
      const lane = lanes[Math.floor(rng() * lanes.length)];
      const count = 2 + Math.floor(rng() * 2);
      for (let k = 0; k < count; k++) {
        const cd = d + k * 5.2;
        if (cd >= total - 15) break;
        const coin = buildCoin();
        const c = sampleRoadCenter(cd, levelCfg);
        coin.position.set(c.x + lane, c.y + 1.15, -cd);
        parent.add(coin);
        coinItems.push({ group: coin, d: cd, laneX: lane, collected: false });
      }
    }
    coinsTotal = coinItems.length;

    // Boss Pace Drone on milestone & Final Boss levels (20, 30, 40, 50)
    if (levelCfg.isBoss) {
      const built = buildTrafficVehicle('sport', 6);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(2.5, 0.16, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0xff4500 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 1.4;
      built.group.add(halo);
      built.group.scale.set(1.25, 1.25, 1.25);
      parent.add(built.group);
      bossDrone = { group: built.group, d: 35, laneX: 0 };
    }
  }

  function loadLevel(levelNum, mapOverrideId = null, carId = null, mode = 'preview') {
    clearWorld();
    activeLevel = getLevelByNumber(levelNum);
    activeMap = getMapById(mapOverrideId || activeLevel.mapId);
    if (carId) activeCar = getCarById(carId);

    worldGroup = new THREE.Group();
    worldGroup.name = `CampaignWorld_L${activeLevel.level}`;
    buildSceneryAndLighting(activeLevel, activeMap, worldGroup);
    buildRoadGeometry(activeLevel, activeMap, worldGroup);
    populateEntities(activeLevel, activeMap, worldGroup);

    playerObj = buildPlayerCar(activeCar);
    const c0 = sampleRoadCenter(0, activeLevel);
    playerObj.root.position.set(c0.x, c0.y, 0);
    worldGroup.add(playerObj.root);

    scene.add(worldGroup);

    // Reset race state
    distM = 0;
    lateralX = 0;
    lateralVel = 0;
    speedMps = 0;
    nitroFuel = 100;
    isBoosting = false;
    maxIntegrity = activeCar.maxIntegrity || 3;
    integrity = maxIntegrity;
    invulnTimer = 0;
    shakeMag = 0;
    elapsedSec = 0;
    score = 0;
    coinsCollected = 0;
    coinCombo = 0;
    maxCombo = 1;
    coinComboTimer = 0;
    paused = false;
    input.forward = input.backward = input.left = input.right = input.nitro = false;

    if (mode === 'start') {
      phase = 'countdown';
      countdownTimer = 2.6;
      lastCountdownInt = 4;
      callbacks?.onCountdown?.('3');
      // Snap camera cleanly behind the car on frame 0 so countdown view never dips low
      camera.position.set(c0.x, c0.y + 4.4, 9.2);
      camera.lookAt(c0.x, c0.y + 1.4, -18);
    } else {
      phase = 'preview';
      callbacks?.onCountdown?.('');
      camera.position.set(c0.x + 12, c0.y + 6.5, 14);
      camera.lookAt(c0.x, c0.y + 1.2, -14);
    }
    emitHud(true);
  }

  function updateWeather(dt, centerPos) {
    if (!weatherPoints) return;
    weatherPoints.position.set(centerPos.x, centerPos.y, centerPos.z - 22);
    const arr = weatherPoints.geometry.attributes.position.array;
    const fall = weatherMode === 'rain' ? 32 : (weatherMode === 'snow' ? 6.5 : 2.5);
    const drift = weatherMode === 'dust' ? 8.0 : 1.2;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= fall * dt;
      arr[i] += drift * dt * (weatherMode === 'rain' ? 0.2 : 1);
      if (arr[i + 1] < -2) arr[i + 1] = 22;
      if (arr[i] > 22) arr[i] = -22;
    }
    weatherPoints.geometry.attributes.position.needsUpdate = true;
  }

  function updateCamera(dt, carWorldX, carWorldY, carWorldZ, roadYaw) {
    const sky = worldGroup?.getObjectByName('SkyDome');
    if (sky) sky.position.set(carWorldX, carWorldY, carWorldZ);

    if (phase === 'preview') {
      previewAngle += dt * 0.25;
      const px = carWorldX + Math.sin(previewAngle) * 14;
      const pz = carWorldZ + Math.cos(previewAngle) * 15;
      camera.position.set(px, carWorldY + 6.5, pz);
      camera.lookAt(carWorldX, carWorldY + 1.2, carWorldZ - 14);
      camera.fov = THREE.MathUtils.lerp(camera.fov, 60, 0.1);
      camera.updateProjectionMatrix();
      return;
    }

    const speedRatio = Math.min(1.4, speedMps / Math.max(15, activeLevel.targetSpeedKmh / 3.6));
    const targetFov = 60 + speedRatio * 14 + (isBoosting ? 9 : 0);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6));
    camera.updateProjectionMatrix();

    let camX = carWorldX;
    let camY = carWorldY + 4.4;
    let camZ = carWorldZ + 9.2;
    let lookX = carWorldX;
    let lookY = carWorldY + 1.4;
    let lookZ = carWorldZ - 18;

    if (cameraMode === 2) {
      // Low bumper chase
      camY = carWorldY + 1.8;
      camZ = carWorldZ + 5.0;
      lookY = carWorldY + 1.1;
      lookZ = carWorldZ - 26;
    } else if (cameraMode === 3) {
      // Hood / Cockpit POV
      camY = carWorldY + 1.55;
      camZ = carWorldZ - 0.15;
      lookY = carWorldY + 1.35;
      lookZ = carWorldZ - 32;
    } else if (cameraMode === 4) {
      // High Drone overview
      camX = carWorldX * 0.85;
      camY = carWorldY + 12.5;
      camZ = carWorldZ + 17.5;
      lookZ = carWorldZ - 16;
    }

    const shakeX = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag : 0;
    const shakeY = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag * 0.6 : 0;
    shakeMag = Math.max(0, shakeMag - dt * 2.8);

    camera.position.set(
      THREE.MathUtils.lerp(camera.position.x, camX + Math.sin(roadYaw) * 2.0, Math.min(1, dt * 9)) + shakeX,
      THREE.MathUtils.lerp(camera.position.y, camY, Math.min(1, dt * 8)) + shakeY,
      camZ
    );
    camera.lookAt(lookX, lookY, lookZ);
  }

  function stepEntities(dt, tSec) {
    const roadHalf = activeLevel.roadWidth * 0.5;
    const playerHalfW = 1.0;
    const playerHalfL = 2.15;

    // Move & check traffic
    for (const tr of trafficItems) {
      tr.d += tr.speedMps * dt;
      if (tr.d > activeLevel.distanceM + 20) tr.d = activeLevel.distanceM + 25;
      const tc = sampleRoadCenter(tr.d, activeLevel);
      const tSlope = sampleRoadSlopeX(tr.d, activeLevel);
      tr.group.position.set(tc.x + tr.laneX, tc.y, -tr.d);
      tr.group.rotation.y = -Math.atan(tSlope);

      if (phase === 'racing' && !tr.hit && invulnTimer <= 0) {
        const dz = Math.abs(tr.d - distM);
        const dx = Math.abs(tr.laneX - lateralX);
        if (dz < tr.halfL + playerHalfL && dx < tr.halfW + playerHalfW) {
          tr.hit = true;
          handleCollision();
        }
      }
    }

    // Move & check obstacles
    for (const ob of obstacleItems) {
      if (ob.isMoving) {
        ob.laneX = Math.sin(tSec * ob.moveSpeed + ob.phase) * ob.moveAmp;
      } else {
        ob.laneX = ob.baseLaneX;
      }
      const oc = sampleRoadCenter(ob.d, activeLevel);
      ob.group.position.set(oc.x + ob.laneX, oc.y, -ob.d);

      if (phase === 'racing' && !ob.hit && invulnTimer <= 0) {
        const dz = Math.abs(ob.d - distM);
        const dx = Math.abs(ob.laneX - lateralX);
        if (dz < ob.halfL + playerHalfL && dx < ob.halfW + playerHalfW) {
          ob.hit = true;
          ob.group.visible = false;
          handleCollision();
        }
      }
    }

    // Spin & collect coins
    for (const cn of coinItems) {
      if (cn.collected) continue;
      cn.group.rotation.y += dt * 3.2;
      if (phase === 'racing') {
        const dz = Math.abs(cn.d - distM);
        const dx = Math.abs(cn.laneX - lateralX);
        if (dz < 2.8 && dx < Math.min(roadHalf, 1.95)) {
          cn.collected = true;
          cn.group.visible = false;
          coinsCollected += 1;
          coinCombo = coinComboTimer > 0 ? Math.min(8, coinCombo + 1) : 1;
          maxCombo = Math.max(maxCombo, coinCombo);
          coinComboTimer = 2.6;
          score += 50 * coinCombo;
          nitroFuel = Math.min(100, nitroFuel + 6);
          audio.playCoin();
        }
      }
    }

    // Boss Pace Drone runs dynamically ahead on Boss levels (20, 30, 40, 50)
    if (bossDrone) {
      bossDrone.d = Math.min(activeLevel.distanceM - 4, Math.max(distM + 18, bossDrone.d + (activeLevel.targetSpeedKmh / 3.6) * 0.86 * dt));
      bossDrone.laneX = Math.sin(tSec * 1.45) * (roadHalf * 0.55);
      const bc = sampleRoadCenter(bossDrone.d, activeLevel);
      bossDrone.group.position.set(bc.x + bossDrone.laneX, bc.y + Math.sin(tSec * 3) * 0.15, -bossDrone.d);
    }
  }

  function handleCollision() {
    integrity = Math.max(0, integrity - 1);
    invulnTimer = 1.6;
    shakeMag = 0.85;
    speedMps *= 0.52;
    coinCombo = 0;
    audio.playHit();
    callbacks?.onHitFlash?.();
    if (integrity <= 0) {
      phase = 'gameover';
      audio.updateEngine(0, false, false);
      audio.playGameOver();
      callbacks?.onGameOver?.({
        levelNum: activeLevel.level,
        distanceM: Math.round(distM),
        totalDistanceM: activeLevel.distanceM,
        coinsCollected,
        score: Math.round(score),
        elapsedSec,
      });
    }
  }

  function emitHud(force = false) {
    if (!force && hudAccum < 0.06) return;
    hudAccum = 0;
    callbacks?.onHudUpdate?.({
      phase,
      level: activeLevel,
      map: activeMap,
      car: activeCar,
      speedKmh: Math.round(speedMps * 3.6),
      distM: Math.round(Math.min(distM, activeLevel.distanceM)),
      totalDistanceM: activeLevel.distanceM,
      nitroFuel: Math.round(nitroFuel),
      isBoosting,
      integrity,
      maxIntegrity,
      score: Math.round(score),
      coinsCollected,
      coinsTotal,
      elapsedSec,
      cameraMode,
    });
  }

  function tick(nowMs) {
    if (!running) return;
    const rawDt = lastFrameMs ? (nowMs - lastFrameMs) / 1000 : 1 / 60;
    lastFrameMs = nowMs;
    const dt = Math.min(0.05, Math.max(0.004, rawDt));
    const tSec = nowMs * 0.001;
    hudAccum += dt;

    if (phase === 'countdown') {
      countdownTimer -= dt;
      const num = Math.ceil(countdownTimer);
      if (num !== lastCountdownInt) {
        lastCountdownInt = num;
        if (num >= 1) {
          callbacks?.onCountdown?.(String(num));
          audio.playCountdown(false);
        } else {
          callbacks?.onCountdown?.('GO!');
          audio.playCountdown(true);
        }
      }
      if (countdownTimer <= -0.35) {
        phase = 'racing';
        callbacks?.onCountdown?.('');
      }
    }

    if (phase === 'racing') {
      elapsedSec += dt;
      invulnTimer = Math.max(0, invulnTimer - dt);
      coinComboTimer = Math.max(0, coinComboTimer - dt);

      const baseTopMps = (activeLevel.targetSpeedKmh / 3.6) * activeCar.topSpeedBonus;
      const wantNitro = input.nitro && nitroFuel > 2 && !input.backward;
      if (wantNitro && !nitroBeeped) {
        nitroBeeped = true;
        audio.playNitro();
      } else if (!wantNitro) {
        nitroBeeped = false;
      }
      isBoosting = wantNitro;
      if (isBoosting) {
        nitroFuel = Math.max(0, nitroFuel - dt * (34 / activeCar.nitroBonus));
      } else {
        nitroFuel = Math.min(100, nitroFuel + dt * 9.5);
      }

      const maxMps = isBoosting ? baseTopMps * 1.28 : baseTopMps;
      const accelRate = (26 + activeLevel.diffTier * 1.8) * activeCar.accelBonus * (isBoosting ? 1.55 : 1);
      if (input.forward || isBoosting) {
        speedMps = Math.min(maxMps, speedMps + accelRate * dt);
      } else if (input.backward) {
        speedMps = Math.max(0, speedMps - 52 * dt);
      } else {
        // Gentle automatic forward cruise so mobile/first-time players stay moving smoothly
        const coast = Math.max(0, speedMps - 14 * dt);
        speedMps = coast;
      }

      // Smooth lateral steering
      const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const steerStrength = (12.5 + activeLevel.diffTier * 0.45) * activeCar.handlingBonus;
      const grip = activeMap.weather === 'snow' || activeMap.weather === 'rain' ? 6.2 : 10.5;
      lateralVel = THREE.MathUtils.lerp(lateralVel, steerDir * steerStrength, Math.min(1, dt * grip));
      lateralX += lateralVel * dt;

      const maxLat = activeLevel.roadWidth * 0.5 - 1.15;
      if (Math.abs(lateralX) > maxLat) {
        lateralX = Math.sign(lateralX) * maxLat;
        lateralVel *= -0.2;
        speedMps *= 0.96;
      }

      distM += speedMps * dt;
      score += speedMps * dt * 2.5 * (isBoosting ? 1.4 : 1);

      // Audio engine tone
      audio.updateEngine(Math.min(1, speedMps / Math.max(10, baseTopMps)), isBoosting, true);

      // Check finish line victory!
      if (distM >= activeLevel.distanceM) {
        distM = activeLevel.distanceM;
        phase = 'victory';
        audio.updateEngine(0, false, false);
        audio.playVictory();
        callbacks?.onVictory?.({
          levelConfig: activeLevel,
          elapsedSec,
          remainingIntegrity: integrity,
          maxIntegrity,
          coinsCollected,
          coinsAvailable: coinsTotal,
          maxCombo,
          distanceM: activeLevel.distanceM,
        });
      }
    } else {
      audio.updateEngine(0, false, false);
    }

    // Update player car transform & visuals
    const rc = sampleRoadCenter(distM, activeLevel);
    const slope = sampleRoadSlopeX(distM, activeLevel);
    const roadYaw = Math.atan(slope);
    const carX = rc.x + lateralX;
    const carY = rc.y;
    const carZ = -distM;

    if (carHeadlight) {
      carHeadlight.position.set(carX, carY + 2.6, carZ - 11);
    }

    if (playerObj) {
      playerObj.root.position.set(carX, carY, carZ);
      const steerLean = THREE.MathUtils.clamp(-lateralVel * 0.022, -0.24, 0.24);
      playerObj.root.rotation.y = -roadYaw + steerLean * 0.45;
      playerObj.root.rotation.z = steerLean * 0.35;

      // Wheel spin
      for (const w of playerObj.wheels) {
        w.rotation.x -= speedMps * dt * 1.4;
      }
      // Nitro flames
      for (const f of playerObj.nitroFlames) {
        f.visible = isBoosting;
        if (isBoosting) {
          const s = 0.85 + Math.random() * 0.45;
          f.scale.set(1, s, 1);
        }
      }
      // Shield blink on invulnerability
      playerObj.shieldRing.visible = invulnTimer > 0 && Math.floor(invulnTimer * 12) % 2 === 0;
    }

    if (phase !== 'paused') {
      stepEntities(dt, tSec);
    }
    updateWeather(phase === 'paused' ? 0 : dt, { x: carX, y: carY, z: carZ });
    updateCamera(dt, carX, carY, carZ, roadYaw);

    renderer.render(scene, camera);
    emitHud(false);

    if (isSoftwareGl && typeof afterDraw === 'function') {
      afterDraw().then(() => {
        if (running) rafId = requestAnimationFrame(tick);
      });
    } else {
      rafId = requestAnimationFrame(tick);
    }
  }

  function handleResize() {
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  return {
    start(levelNum = 1, mapOverrideId = null, carId = null, startImmediately = false) {
      window.addEventListener('resize', handleResize);
      handleResize();
      loadLevel(levelNum, mapOverrideId, carId, startImmediately ? 'start' : 'preview');
      if (!running) {
        running = true;
        lastFrameMs = 0;
        rafId = requestAnimationFrame(tick);
      }
    },
    stop() {
      running = false;
      phase = 'idle';
      cancelAnimationFrame(rafId);
      audio.updateEngine(0, false, false);
      window.removeEventListener('resize', handleResize);
      clearWorld();
    },
    startRace(levelNum, mapOverrideId = null, carId = null) {
      this.start(levelNum, mapOverrideId, carId, true);
    },
    previewLevel(levelNum, mapOverrideId = null, carId = null) {
      this.start(levelNum, mapOverrideId, carId, false);
    },
    pause() {
      if (phase === 'racing') {
        phase = 'paused';
        paused = true;
        audio.updateEngine(0, false, false);
        emitHud(true);
      }
    },
    resume() {
      if (phase === 'paused') {
        phase = 'racing';
        paused = false;
        emitHud(true);
      }
    },
    isPaused() {
      return paused;
    },
    getPhase() {
      return phase;
    },
    setInput(key, val) {
      if (key in input) input[key] = Boolean(val);
    },
    setCameraMode(m) {
      cameraMode = ((Number(m) - 1 + 4) % 4) + 1;
      emitHud(true);
      return cameraMode;
    },
    cycleCamera() {
      return this.setCameraMode((cameraMode % 4) + 1);
    },
    setMuted(isMuted) {
      audio.setMuted(isMuted);
    },
    isMuted() {
      return audio.isMuted();
    },
    getActiveLevel() {
      return activeLevel;
    },
    getActiveMap() {
      return activeMap;
    },
    getActiveCar() {
      return activeCar;
    },
  };
}
