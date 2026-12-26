/**
 * Single source of truth for the Morning Breakfast Counter miniature diorama layout.
 * Coordinate system: 1.0 unit = 1.0 meter, countertop top surface at Y = 0.0.
 * Pure JS module (no Three.js imports) so layout clearances are unit-testable in Node.
 */

export const COUNTER_DIMENSIONS = {
  width: 1.28,
  depth: 0.72,
  thickness: 0.044,
  topY: 0.0,
  backsplashZ: -0.36,
};

export const BREAKFAST_PROPS = [
  {
    id: 'coffee_mug_west',
    name: 'Terracotta & Cream Morning Latte Mug (Sector 2 Helix)',
    shape: 'cylinder',
    center: [-0.158, 0.0, -0.114],
    radius: 0.032,
    height: 0.116,
    baseY: 0.0,
    handleAngleDeg: 52,
    handleOuterRadius: 0.047,
    handleYMin: 0.025,
    handleYMax: 0.098,
    sector: 2,
    steam: true,
    handleHalfArcDeg: 16,
  },
  {
    id: 'coffee_mug_east',
    name: 'Tall Sage-Green Ceramic Diner Mug (Sector 4 Corkscrew)',
    shape: 'cylinder',
    center: [0.354, 0.0, -0.095],
    radius: 0.032,
    height: 0.184,
    baseY: 0.0,
    handleAngleDeg: 132,
    handleOuterRadius: 0.048,
    handleYMin: 0.088,
    handleYMax: 0.168,
    sector: 4,
    steam: true,
    handleHalfArcDeg: 16,
  },
  {
    id: 'retro_toaster',
    name: 'Retro Cream & Chrome 2-Slice Toaster (Sector 1 Arch)',
    shape: 'box',
    center: [-0.362, 0.0, 0.096],
    // Footprint width (X) x height (Y) x depth (Z)
    size: [0.166, 0.106, 0.116],
    rotationYDeg: 14,
    baseY: 0.0,
    sector: 1,
  },
  {
    id: 'plate_stack_east',
    name: 'Tall Stack of Glazed Breakfast Plates (Sector 5 Curve)',
    shape: 'cylinder',
    center: [0.274, 0.0, 0.120],
    radius: 0.080,
    height: 0.116,
    baseY: 0.0,
    sector: 5,
    plateCount: 8,
  },
  {
    id: 'plate_stack_west',
    name: 'Stack of Ceramic Side Plates & Berry Bowl (Back-Left)',
    shape: 'cylinder',
    center: [-0.365, 0.0, -0.145],
    radius: 0.058,
    height: 0.086,
    baseY: 0.0,
    sector: 1,
    plateCount: 5,
  },
  {
    id: 'breakfast_plate_center',
    name: 'Breakfast Plate with Sunny-Side-Up Egg, Bacon & Toast',
    shape: 'cylinder',
    center: [-0.038, 0.002, 0.122],
    radius: 0.068,
    height: 0.022,
    baseY: 0.002,
    sector: 6,
  },
  {
    id: 'espresso_cup_center',
    name: 'Cobalt-Rim Espresso Cup & Saucer on Cork Coaster',
    shape: 'cylinder',
    center: [0.098, 0.002, 0.118],
    radius: 0.044,
    height: 0.056,
    baseY: 0.002,
    sector: 6,
    steam: true,
  },
  {
    id: 'jam_jar',
    name: 'Glass Strawberry Jam Jar with Gingham Lid',
    shape: 'cylinder',
    center: [-0.168, 0.002, 0.122],
    radius: 0.026,
    height: 0.064,
    baseY: 0.002,
    sector: 6,
  },
  {
    id: 'butter_dish',
    name: 'Ceramic Covered Butter Dish',
    shape: 'box',
    center: [-0.165, 0.002, 0.052],
    size: [0.062, 0.030, 0.040],
    rotationYDeg: -8,
    baseY: 0.002,
    sector: 6,
  },
  {
    id: 'french_press',
    name: 'Glass & Brass French Press Coffee Carafe',
    shape: 'cylinder',
    center: [0.095, 0.0, -0.228],
    radius: 0.038,
    height: 0.185,
    baseY: 0.0,
    sector: 3,
  },
];

export const PLACEMAT_SPEC = {
  center: [-0.025, 0.001, 0.120],
  width: 0.34,
  depth: 0.195,
  height: 0.002,
};

function signedAngleDiffDeg(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

/**
 * Computes minimum horizontal clearance (meters) from a breakfast prop to all
 * track spline samples overlapping its vertical span.
 * Positive values indicate safe separation; negative values indicate overlap.
 */
export function computeTrackClearance(prop, splineSamples, trackHalfWidth = 0.011) {
  let minClearance = Infinity;
  let closestSampleIndex = -1;
  let closestDist = Infinity;

  const [cx, , cz] = prop.center;
  const yMin = prop.baseY - 0.005;
  const yMax = prop.baseY + (prop.height ?? prop.size[1]) + 0.012;

  for (const s of splineSamples) {
    const [sx, sy, sz] = s.position;
    if (sy < yMin || sy > yMax) continue;

    let surfaceDist;
    if (prop.shape === 'cylinder') {
      const dx = sx - cx;
      const dz = sz - cz;
      const radial = Math.hypot(dx, dz);
      let effectiveRadius = prop.radius;

      // Include mug handle projection inside its angular wedge & vertical span
      if (prop.handleOuterRadius && prop.handleAngleDeg !== undefined) {
        const hyMin = prop.handleYMin ?? prop.baseY;
        const hyMax = prop.handleYMax ?? (prop.baseY + prop.height);
        if (sy >= hyMin - 0.004 && sy <= hyMax + 0.004) {
          const angDeg = (Math.atan2(dz, dx) * 180) / Math.PI;
          if (Math.abs(signedAngleDiffDeg(angDeg, prop.handleAngleDeg)) <= (prop.handleHalfArcDeg ?? 16)) {
            effectiveRadius = Math.max(effectiveRadius, prop.handleOuterRadius);
          }
        }
      }
      surfaceDist = radial - effectiveRadius - trackHalfWidth;
    } else {
      // Oriented 2D box distance in XZ plane
      const rad = -((prop.rotationYDeg || 0) * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const dx = sx - cx;
      const dz = sz - cz;
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      const hx = prop.size[0] * 0.5;
      const hz = prop.size[2] * 0.5;
      const qx = Math.max(Math.abs(lx) - hx, 0);
      const qz = Math.max(Math.abs(lz) - hz, 0);
      const outside = Math.hypot(qx, qz);
      const inside = Math.min(Math.max(Math.abs(lx) - hx, Math.abs(lz) - hz), 0);
      surfaceDist = outside + inside - trackHalfWidth;
    }

    if (surfaceDist < minClearance) {
      minClearance = surfaceDist;
      closestSampleIndex = s.index;
      closestDist = surfaceDist;
    }
  }

  return {
    propId: prop.id,
    minClearanceM: closestDist === Infinity ? 1.0 : minClearance,
    closestSampleIndex,
  };
}

/**
 * Returns the approximate horizontal bounding radius of a prop in XZ plane for overlap checks.
 */
export function getPropFootprintRadius(prop) {
  if (prop.shape === 'cylinder') {
    return prop.radius;
  }
  return Math.hypot(prop.size[0] * 0.5, prop.size[2] * 0.5);
}

/**
 * Checks horizontal footprint separation between two props (meters).
 * Positive value = separated; negative value = overlap.
 */
export function computePropPairSeparation(a, b) {
  const dx = a.center[0] - b.center[0];
  const dz = a.center[2] - b.center[2];
  return Math.hypot(dx, dz) - (getPropFootprintRadius(a) + getPropFootprintRadius(b));
}

/**
 * Returns the countertop-relative manifest JSON object compatible with KartPhysicsController.
 */
export function getBreakfastManifest() {
  return {
    scale_system: {
      unit: 'meters (1.0 unit = 1000 mm)',
      desk_top_y: 0.0,
      kart_scale_ratio: '1:87 HO Micro-Coaster Scale',
      track_width_m: 0.022,
      curb_width_m: 0.0025,
      kart_dimensions_m: {
        length: 0.018,
        width: 0.012,
        height: 0.008,
      },
    },
    desk_objects: [
      {
        id: 'breakfast_counter_top',
        name: 'Warm Butcher-Block Honey Oak Breakfast Counter',
        center_xyz: [0.0, -COUNTER_DIMENSIONS.thickness * 0.5, 0.0],
        dimensions_wdh: [COUNTER_DIMENSIONS.width, COUNTER_DIMENSIONS.depth, COUNTER_DIMENSIONS.thickness],
        top_surface_y: 0.0,
      },
      ...BREAKFAST_PROPS.map((p) => {
        if (p.shape === 'cylinder') {
          return {
            id: p.id,
            name: p.name,
            center_xyz: p.center,
            dimensions_wdh: [p.radius * 2, p.radius * 2, p.height],
            radius_m: p.radius,
          };
        }
        return {
          id: p.id,
          name: p.name,
          center_xyz: p.center,
          dimensions_wdh: [p.size[0], p.size[2], p.size[1]],
          rotation_y_deg: p.rotationYDeg || 0,
        };
      }),
    ],
  };
}
