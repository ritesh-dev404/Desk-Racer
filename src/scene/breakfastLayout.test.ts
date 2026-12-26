import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BREAKFAST_PROPS,
  COUNTER_DIMENSIONS,
  computeTrackClearance,
  computePropPairSeparation,
} from './breakfastLayout.js';

const splinePath = path.resolve('public/assets/data/track_spline.json');
const splineData = JSON.parse(fs.readFileSync(splinePath, 'utf8'));
const trackHalfWidth = (splineData.track_width_m || 0.022) * 0.5;

test('all breakfast props clear the coaster track spline safely', () => {
  for (const prop of BREAKFAST_PROPS) {
    const result = computeTrackClearance(prop, splineData.samples, trackHalfWidth);
    assert.ok(
      result.minClearanceM >= 0.002,
      `${prop.id} too close to track sample ${result.closestSampleIndex}: ${(result.minClearanceM * 1000).toFixed(2)}mm`
    );
  }
});

test('all breakfast props sit grounded flush on the counter or placemat within counter bounds', () => {
  const halfW = COUNTER_DIMENSIONS.width * 0.5;
  const halfD = COUNTER_DIMENSIONS.depth * 0.5;
  for (const prop of BREAKFAST_PROPS) {
    assert.ok(prop.baseY >= 0.0 && prop.baseY <= 0.005, `${prop.id} baseY ${prop.baseY} not grounded`);
    assert.ok(Math.abs(prop.center[0]) < halfW - 0.02, `${prop.id} X outside counter`);
    assert.ok(Math.abs(prop.center[2]) < halfD - 0.02, `${prop.id} Z outside counter`);
  }
});

test('no two breakfast props overlap horizontally', () => {
  for (let i = 0; i < BREAKFAST_PROPS.length; i++) {
    for (let j = i + 1; j < BREAKFAST_PROPS.length; j++) {
      const a = BREAKFAST_PROPS[i];
      const b = BREAKFAST_PROPS[j];
      const sep = computePropPairSeparation(a, b);
      assert.ok(
        sep >= 0.002,
        `Overlap between ${a.id} and ${b.id}: ${(sep * 1000).toFixed(2)}mm`
      );
    }
  }
});
