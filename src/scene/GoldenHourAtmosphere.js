import * as THREE from 'three';
import { calibrateTrackCoasterGlb } from './CoasterTrackBuilder.js';

/**
 * Creates the V3.0/V4.0 Golden-Hour Window Sunlight (3200K, #ffb84d -> #ffe8a3),
 * 10 Overlapping Diagonal Volumetric Sunbeam Shafts + 4 Striated God-Ray Curtains,
 * Multi-Light Warm Golden-Hour Illumination (Window Bounce, Golden Fill, Keyboard Cyan Backlight),
 * 2,000 Floating Golden Dust Motes with bokeh sparkle shader,
 * and Vivid Electric-Blue (#1e6bff) Microphone Spot/Aura Lighting with Zero Specular Orbs.
 */
export function buildGoldenHourAtmosphere(scene) {
  const atmosphereGroup = new THREE.Group();
  atmosphereGroup.name = 'GoldenHourAtmosphere';

  // -------------------------------------------------------------------------
  // 1. BRIGHT SUNLIT MORNING KITCHEN DAYLIGHT
  //    Default sunScale = 1.15x (Warm Golden Morning Sun), defaultLampScale = 0.45x (Pendant Fill)
  // -------------------------------------------------------------------------
  const defaultSunScale = 1.15;
  const defaultLampScale = 0.45;

  const hemiLight = new THREE.HemisphereLight(
    0xcbe2ff,
    0x8c633b,
    0.46 + 0.08 * defaultSunScale
  );
  atmosphereGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffdca8, 1.55 * defaultSunScale);
  // Angled from upper-left rear morning kitchen window (~38° diagonal across counter)
  sunLight.position.set(-0.78, 0.92, -0.45);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 0.08;
  sunLight.shadow.camera.far = 3.2;
  sunLight.shadow.camera.left = -0.72;
  sunLight.shadow.camera.right = 0.72;
  sunLight.shadow.camera.top = 0.56;
  sunLight.shadow.camera.bottom = -0.48;
  sunLight.shadow.bias = -0.00018;
  sunLight.shadow.normalBias = 0.0008;
  sunLight.shadow.radius = 1.5;
  sunLight.shadow.autoUpdate = false;
  sunLight.shadow.needsUpdate = true;
  sunLight.visible = defaultSunScale > 0.005;
  atmosphereGroup.add(sunLight);

  // Soft cool-morning window bounce fill from upper-left
  const windowGlowLight = new THREE.PointLight(
    0xdff0ff,
    0.26 * defaultSunScale,
    2.6,
    1.4
  );
  windowGlowLight.position.set(-0.55, 0.58, -0.22);
  windowGlowLight.visible = defaultSunScale > 0.005;
  atmosphereGroup.add(windowGlowLight);

  // Warm Front-Left Fill Light bouncing off cream cabinets
  const goldenFillLight = new THREE.DirectionalLight(
    0xffebd0,
    0.20 * defaultSunScale
  );
  goldenFillLight.position.set(-0.45, 0.58, 0.65);
  goldenFillLight.visible = defaultSunScale > 0.005;
  atmosphereGroup.add(goldenFillLight);

  // Soft right-side counter bounce rim
  const rimLight = new THREE.DirectionalLight(0xffe1b8, 0.16 * defaultSunScale);
  rimLight.position.set(0.65, 0.55, 0.42);
  rimLight.visible = defaultSunScale > 0.005;
  atmosphereGroup.add(rimLight);
  const roomFillLight = rimLight;

  // Overhead warm brass pendant fill (gentle ambient accent)
  const lampTarget = new THREE.Object3D();
  lampTarget.position.set(0.0, 0.0, 0.04);
  atmosphereGroup.add(lampTarget);

  const lampKeyLight = new THREE.SpotLight(
    0xffdda8,
    0.36 * defaultLampScale,
    2.4,
    Math.PI * 0.44,
    0.85,
    1.4
  );
  lampKeyLight.position.set(0.28, 0.74, 0.02);
  lampKeyLight.target = lampTarget;
  lampKeyLight.castShadow = false;
  atmosphereGroup.add(lampKeyLight);

  // Subtle warm pendant bulb aura
  const lampGlowPoint = new THREE.PointLight(0xffe2b0, 0.14 * defaultLampScale, 1.2, 1.6);
  lampGlowPoint.position.set(-0.28, 0.72, 0.02);
  atmosphereGroup.add(lampGlowPoint);

  // Disable old cyberpunk cyan keyboard RGB backlight
  const kbBacklight = new THREE.PointLight(0xfff0d4, 0.0, 0.2, 2.0);
  kbBacklight.position.set(-0.161, 0.018, 0.118);
  kbBacklight.visible = false;
  atmosphereGroup.add(kbBacklight);

  // -------------------------------------------------------------------------
  // 2. LOCALIZED ELECTRIC-BLUE MICROPHONE LED RING GLOW (#1868ff)
  // -------------------------------------------------------------------------
  const micPos = new THREE.Vector3(-0.025, 0.105, -0.045);

  // Zeroed/short-range point light (distance = 0.09, intensity = 0.0) so no blue dot reflects on the monitor screen!
  // Marked visible = false so Three.js excludes it from the per-pixel PBR point-light loop.
  const micPointLight = new THREE.PointLight(0x1e6bff, 0.0, 0.09, 1.8);
  micPointLight.position.copy(micPos);
  micPointLight.visible = false;
  atmosphereGroup.add(micPointLight);

  const micSpotTarget = new THREE.Object3D();
  micSpotTarget.position.set(-0.015, 0.0, -0.025);
  atmosphereGroup.add(micSpotTarget);

  const micSpotLight = new THREE.SpotLight(
    0x1868ff,
    0.0,
    0.28,
    Math.PI * 0.36,
    0.85,
    1.5
  );
  micSpotLight.position.copy(micPos);
  micSpotLight.target = micSpotTarget;
  micSpotLight.visible = false;
  atmosphereGroup.add(micSpotLight);

  // Disabled micAuraCone (kept as hidden/zero-opacity reference so no translucent blue cone floats on the desk)
  const micAuraUniforms = {
    uColor: { value: new THREE.Color(0x1e6bff) },
    uIntensity: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const micAuraMat = new THREE.MeshBasicMaterial({
    color: 0x1e6bff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const micAuraCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.01, 0.01, 8, 1, true),
    micAuraMat
  );
  micAuraCone.position.set(-0.025, 0.048, -0.038);
  micAuraCone.visible = false;

  // -------------------------------------------------------------------------
  // 3. 3D VOLUMETRIC GOLDEN-HOUR WINDOW SUNBEAM SHAFTS & STRIATED GOD-RAY CURTAINS
  //    10 rich diagonal golden-hour shafts (rTop: 0.055..0.095, rBot: 0.16..0.26,
  //    baseOpacity: 0.042..0.065) streaming from upper-left/rear window at ~38°
  //    down and to the right, PLUS 4 wide soft diagonal god-ray planes!
  // -------------------------------------------------------------------------
  const sunbeamUniforms = {
    uColorWarm: { value: new THREE.Color(0xffb84d) },
    uColorCore: { value: new THREE.Color(0xffe8a3) },
    uIntensity: { value: defaultSunScale },
    uTime: { value: 0.0 },
  };

  function createSunbeamConeMaterial(baseOpacity) {
    const compensatedOpacity = baseOpacity * 1.62;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColorWarm: sunbeamUniforms.uColorWarm,
        uColorCore: sunbeamUniforms.uColorCore,
        uIntensity: sunbeamUniforms.uIntensity,
        uTime: sunbeamUniforms.uTime,
        uBaseOpacity: { value: compensatedOpacity },
      },
      transparent: true,
      opacity: compensatedOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vec4 mvPos = viewMatrix * worldPos;
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorWarm;
        uniform vec3 uColorCore;
        uniform float uIntensity;
        uniform float uTime;
        uniform float uBaseOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        void main() {
          // Soft radial cylinder edge falloff + smooth top/bottom longitudinal fade
          float fresnel = pow(max(0.0, abs(dot(vNormal, vViewDir))), 1.55);
          float longiFade = smoothstep(0.0, 0.20, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
          // Diagonal 38-degree venetian/window light ray striations
          float diagCoord = vWorldPos.x * 0.788 + vWorldPos.y * 0.615;
          float bands = 0.76 + 0.24 * sin(diagCoord * 34.0 + uTime * 0.35)
                             + 0.12 * sin(diagCoord * 78.0 - uTime * 0.22);
          float effIntensity = pow(max(0.0, uIntensity), 0.92);
          float alpha = clamp(fresnel * longiFade * bands * uBaseOpacity * effIntensity, 0.0, 0.62);
          vec3 col = mix(uColorWarm, uColorCore, clamp(fresnel * 0.52 + (1.0 - vUv.y) * 0.25, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    mat.userData.baseOpacity = baseOpacity;
    return mat;
  }

  function createGodRayCurtainMaterial(baseOpacity, phaseOffset = 0.0) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColorWarm: sunbeamUniforms.uColorWarm,
        uColorCore: sunbeamUniforms.uColorCore,
        uIntensity: sunbeamUniforms.uIntensity,
        uTime: sunbeamUniforms.uTime,
        uBaseOpacity: { value: baseOpacity },
        uPhase: { value: phaseOffset },
      },
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorWarm;
        uniform vec3 uColorCore;
        uniform float uIntensity;
        uniform float uTime;
        uniform float uBaseOpacity;
        uniform float uPhase;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          // Soft 4-edge vignette so the plane blends seamlessly into the room air
          float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.18, vUv.x);
          float edgeY = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
          float envelope = edgeX * edgeY;

          // Diagonal ~38° ray coordinate perpendicular to the upper-left -> lower-right sun vector
          // Ray travel direction: (+0.62, -0.78), perpendicular axis: (+0.78, +0.62)
          float rayPerp = vWorldPos.x * 0.788 + vWorldPos.y * 0.615 + uPhase;
          float rayAlong = (vWorldPos.x * 0.615 - vWorldPos.y * 0.788);

          // Multi-layered striated golden-hour god-rays matching media_1789990164702.jpg
          float s1 = 0.5 + 0.5 * sin(rayPerp * 26.0 + uTime * 0.18);
          float s2 = 0.5 + 0.5 * sin(rayPerp * 58.0 - 1.4 + uTime * 0.11);
          float s3 = 0.5 + 0.5 * sin(rayPerp * 112.0 + 2.7);
          float striations = pow(s1, 1.6) * 0.55 + pow(s2, 2.2) * 0.32 + pow(s3, 3.0) * 0.18;

          // Brighter near upper-left window origin, gently attenuating down-and-right
          float sourceBoost = smoothstep(0.55, -0.45, rayAlong) * 0.65 + 0.35;
          float effIntensity = pow(max(0.0, uIntensity), 0.90);
          float alpha = clamp(envelope * (0.28 + 0.72 * striations) * sourceBoost * uBaseOpacity * effIntensity, 0.0, 0.58);

          vec3 col = mix(uColorWarm, uColorCore, clamp(striations * 0.65 + sourceBoost * 0.25, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    mat.userData.baseOpacity = baseOpacity;
    return mat;
  }

  const sunbeamGroup = new THREE.Group();
  sunbeamGroup.name = 'VolumetricSunbeams';
  const sunbeamsGroup = sunbeamGroup;

  // 10 rich, overlapping diagonal golden-hour sunbeam shafts (rTop: 0.055..0.095, rBot: 0.16..0.26,
  // baseOpacity: 0.042..0.065) streaming from upper-left / rear window (X in [-0.42..+0.38],
  // Y in [0.52..0.68], Z in [-0.46..-0.38]) at ~38° diagonal angle down-and-right across the desk!
  const beamConfigs = [
    { from: [-0.46, 0.68, -0.42], to: [0.02, 0.02, 0.08], rTop: 0.075, rBot: 0.21, opacity: 0.065 },
    { from: [-0.26, 0.66, -0.44], to: [0.22, 0.02, 0.08], rTop: 0.085, rBot: 0.23, opacity: 0.058 },
    { from: [-0.04, 0.64, -0.44], to: [0.40, 0.03, 0.06], rTop: 0.082, rBot: 0.22, opacity: 0.050 },
    { from: [-0.36, 0.56, -0.38], to: [0.06, 0.01, 0.18], rTop: 0.065, rBot: 0.18, opacity: 0.046 },
  ];

  for (const cfg of beamConfigs) {
    const pStart = new THREE.Vector3(...cfg.from);
    const pEnd = new THREE.Vector3(...cfg.to);
    const dir = new THREE.Vector3().subVectors(pEnd, pStart);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);

    const coneGeo = new THREE.CylinderGeometry(cfg.rTop, cfg.rBot, len, 28, 1, true);
    const coneMat = createSunbeamConeMaterial(cfg.opacity);
    const beamMesh = new THREE.Mesh(coneGeo, coneMat);
    beamMesh.position.copy(mid);
    beamMesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      dir.clone().normalize()
    );
    sunbeamGroup.add(beamMesh);
  }

  // 4 wide soft diagonal volumetric god-ray planes behind and across the desk
  // recreating the striated diagonal golden light rays on the left wall & across monitor/lamp
  const curtainConfigs = [
    {
      pos: [-0.14, 0.34, -0.34],
      size: [1.20, 0.68],
      rot: [0.0, 0.06, 0.0],
      opacity: 0.054,
      phase: 0.0,
    },
    {
      pos: [0.04, 0.28, -0.16],
      size: [1.14, 0.58],
      rot: [0.06, 0.02, 0.0],
      opacity: 0.042,
      phase: 1.4,
    },
  ];

  const godRayCurtainGroup = new THREE.Group();
  godRayCurtainGroup.name = 'GodRayCurtainPlanesGroup';
  for (const cCfg of curtainConfigs) {
    const planeGeo = new THREE.PlaneGeometry(cCfg.size[0], cCfg.size[1], 1, 1);
    const planeMat = createGodRayCurtainMaterial(cCfg.opacity, cCfg.phase);
    const planeMesh = new THREE.Mesh(planeGeo, planeMat);
    planeMesh.position.set(...cCfg.pos);
    planeMesh.rotation.set(...cCfg.rot);
    godRayCurtainGroup.add(planeMesh);
  }
  sunbeamGroup.add(godRayCurtainGroup);

  atmosphereGroup.add(sunbeamGroup);

  // -------------------------------------------------------------------------
  // 4. FLOATING GOLDEN MORNING MOTES
  // -------------------------------------------------------------------------
  const moteCount = 450;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  const moteScales = new Float32Array(moteCount);

  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3 + 0] = (Math.random() - 0.5) * 1.14;
    motePositions[i * 3 + 1] = 0.01 + Math.random() * 0.54;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.64;
    motePhases[i] = Math.random() * Math.PI * 2.0;
    moteScales[i] = 0.65 + Math.random() * 1.65;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScales, 1));

  const moteUniforms = {
    uTime: { value: 0.0 },
    uIntensity: { value: defaultSunScale },
    uOpacity: { value: 0.44 },
    uMicPos: { value: micPos },
  };

  const moteMat = new THREE.ShaderMaterial({
    uniforms: moteUniforms,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aScale;
      uniform float uTime;
      uniform vec3 uMicPos;
      varying float vTwinkle;
      varying float vBlueBlend;
      void main() {
        vec3 pos = position;
        // Gentle golden-hour convection drift
        pos.x += sin(uTime * 0.32 + aPhase) * 0.012;
        pos.y += cos(uTime * 0.24 + aPhase * 1.3) * 0.009;
        pos.z += sin(uTime * 0.29 + aPhase * 0.7) * 0.011;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float distToMic = length(pos - uMicPos);
        vBlueBlend = smoothstep(0.18, 0.03, distToMic);
        vTwinkle = 0.45 + 0.55 * sin(uTime * 2.1 + aPhase * 3.0);

        gl_PointSize = clamp((13.5 * aScale) / max(0.14, -mvPosition.z), 1.2, 8.5);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform float uOpacity;
      varying float vTwinkle;
      varying float vBlueBlend;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Soft circular bokeh disc falloff
        float bokeh = smoothstep(0.5, 0.08, d);
        vec3 goldCol = vec3(0.98, 0.78, 0.44);
        vec3 blueCol = vec3(0.22, 0.58, 0.96);
        vec3 col = mix(goldCol, blueCol, vBlueBlend);

        float alpha = bokeh * vTwinkle * uOpacity * clamp(uIntensity * 0.65, 0.0, 2.2);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const dustPoints = new THREE.Points(moteGeo, moteMat);
  dustPoints.name = 'GoldenDustMotes2000';
  atmosphereGroup.add(dustPoints);

  scene.add(atmosphereGroup);

  // Warm sunlit morning kitchen background & matching atmospheric haze
  const bgMorningLow = new THREE.Color(0xdccfb9);
  const bgMorningSun = new THREE.Color(0xebe2d5);
  const bgMorningBright = new THREE.Color(0xf4ece0);
  const tmpBgColor = new THREE.Color();

  let lastSunScale = -1;
  let lastLampScale = -1;
  let lastMicScale = -1;

  function requestShadowMapUpdate() {
    if (sunLight.visible) sunLight.shadow.needsUpdate = true;
  }

  function updateAtmosphere(
    elapsedTime,
    settings = {},
    renderer = null,
    bloomPass = null,
    targetScene = scene,
    diorama = null
  ) {
    const sunScale = settings.sunIntensity ?? settings.sunbeamIntensity ?? defaultSunScale;
    const lampScale = settings.lampIntensity ?? defaultLampScale;
    const micScale = 0.0;
    const hasSun = sunScale > 0.005;

    sunbeamGroup.visible = hasSun;
    if (hasSun) {
      sunbeamUniforms.uTime.value = elapsedTime;
      sunbeamUniforms.uIntensity.value = sunScale * 0.32;
    }

    const showMotes = (settings.showDustMotes ?? true) && hasSun;
    dustPoints.visible = showMotes;
    if (showMotes) {
      moteUniforms.uTime.value = elapsedTime;
      moteUniforms.uIntensity.value = sunScale * 0.65;
    }

    const lightingChanged =
      Math.abs(sunScale - lastSunScale) > 1e-5 ||
      Math.abs(lampScale - lastLampScale) > 1e-5 ||
      Math.abs(micScale - lastMicScale) > 1e-5;

    if (lightingChanged) {
      const prevHasSun = lastSunScale > 0.005;
      lastSunScale = sunScale;
      lastLampScale = lampScale;
      lastMicScale = micScale;

      sunLight.visible = hasSun;
      windowGlowLight.visible = hasSun;
      goldenFillLight.visible = hasSun;
      rimLight.visible = hasSun;
      if (hasSun && !prevHasSun) {
        sunLight.shadow.needsUpdate = true;
      }

      sunLight.intensity = 1.55 * sunScale;
      hemiLight.intensity = 0.46 + 0.08 * sunScale;
      hemiLight.color.setHex(0xcbe2ff);
      hemiLight.groundColor.setHex(0x8c633b);
      windowGlowLight.intensity = 0.26 * sunScale;
      goldenFillLight.intensity = 0.20 * sunScale;
      rimLight.intensity = 0.16 * sunScale;
      lampKeyLight.intensity = 0.36 * lampScale;
      lampGlowPoint.intensity = 0.14 * lampScale;
      kbBacklight.intensity = 0.0;
      kbBacklight.visible = false;

      micAuraCone.visible = false;
      micAuraMat.opacity = 0.0;
      micAuraUniforms.uIntensity.value = 0.0;

      micPointLight.intensity = 0.0;
      micPointLight.visible = false;
      micSpotLight.intensity = 0.0;
      micSpotLight.visible = false;

      if (renderer) {
        renderer.toneMappingExposure = 0.84 + 0.05 * Math.min(2.0, sunScale);
      }

      const activeScene = targetScene || scene;
      if (activeScene) {
        if (sunScale <= 1.15) {
          const t = THREE.MathUtils.clamp(sunScale / 1.15, 0.0, 1.0);
          tmpBgColor.lerpColors(bgMorningLow, bgMorningSun, t);
        } else {
          const t = THREE.MathUtils.clamp((sunScale - 1.15) / 2.5, 0.0, 1.0);
          tmpBgColor.lerpColors(bgMorningSun, bgMorningBright, t);
        }
        if (activeScene.background && activeScene.background.isColor) {
          activeScene.background.copy(tmpBgColor);
        } else {
          activeScene.background = tmpBgColor.clone();
        }
        if (activeScene.fog) {
          if (activeScene.fog.color) {
            activeScene.fog.color.copy(tmpBgColor);
          }
          if (activeScene.fog.density !== undefined) {
            activeScene.fog.density = 0.032;
          }
        }
      }

      if (diorama && typeof diorama.updateLightingMaterials === 'function') {
        diorama.updateLightingMaterials(sunScale, lampScale);
      }
    } else if (renderer) {
      renderer.toneMappingExposure = 0.84 + 0.05 * Math.min(2.0, sunScale);
    }

    if (bloomPass) {
      bloomPass.strength = settings.bloomStrength ?? 0.04;
      bloomPass.radius = 0.22;
      bloomPass.threshold = 1.18;
    }
  }

  // Run initial calibration immediately
  updateAtmosphere(0.0, { sunIntensity: defaultSunScale, lampIntensity: defaultLampScale, showDustMotes: true }, null, null, scene, null);

  return {
    atmosphereGroup,
    sunLight,
    hemiLight,
    windowGlowLight,
    goldenFillLight,
    kbBacklight,
    rimLight,
    roomFillLight,
    lampKeyLight,
    lampGlowPoint,
    micPointLight,
    micSpotLight,
    micAuraCone,
    sunbeamGroup,
    sunbeamsGroup,
    godRayCurtainGroup,
    dustPoints,
    requestShadowMapUpdate,
    updateAtmosphere,
    update: updateAtmosphere,
  };
}
