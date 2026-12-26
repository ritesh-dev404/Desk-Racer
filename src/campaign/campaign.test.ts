import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS,
  MAPS,
  CARS,
  calculateStars,
  calculateLevelRewards,
  computeDifficultyIndex,
  sampleRoadCenter,
  getRoadSectionType,
} from './campaignData.js';
import {
  createDefaultProgress,
  loadProgress,
  recordLevelCompletion,
  purchaseOrSelectCar,
  isLevelUnlocked,
  isLevelCompleted,
  getTotalStars,
} from './progressStore.js';

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('defines all 50 progressive levels across all 10 unique maps and 6 cars', () => {
  assert.equal(LEVELS.length, 50);
  assert.equal(MAPS.length, 10);
  assert.equal(CARS.length, 6);

  const mapIds = new Set(MAPS.map((m) => m.id));
  const usedMaps = new Set();
  for (let i = 0; i < LEVELS.length; i++) {
    const lvl = LEVELS[i];
    assert.equal(lvl.level, i + 1);
    assert.ok(mapIds.has(lvl.mapId), `Level ${lvl.level} references valid map ${lvl.mapId}`);
    usedMaps.add(lvl.mapId);
    assert.ok(lvl.distanceM >= 600);
    assert.ok(lvl.targetSpeedKmh >= 150);
    assert.ok(lvl.roadWidth >= 8.6, `Level ${lvl.level} roadWidth remains cleanly drivable`);
    assert.ok(lvl.coinReward > 0);
    if (i > 0) {
      assert.ok(
        lvl.targetSpeedKmh > LEVELS[i - 1].targetSpeedKmh,
        `Level ${lvl.level} speed increases over Level ${lvl.level - 1}`
      );
      assert.ok(
        lvl.distanceM >= LEVELS[i - 1].distanceM,
        `Level ${lvl.level} distance is non-decreasing over Level ${lvl.level - 1}`
      );
    }
  }
  assert.equal(usedMaps.size, 10, 'Every single one of the 10 maps is used across the campaign');

  // Boss milestones at Levels 20, 30, 40, and Final Boss Level 50
  assert.equal(LEVELS[19].isBoss, true, 'Level 20 is Boss Arena I');
  assert.equal(LEVELS[29].isBoss, true, 'Level 30 is Boss Arena II');
  assert.equal(LEVELS[39].isBoss, true, 'Level 40 is Boss Arena III');
  assert.equal(LEVELS[49].isBoss, true, 'Level 50 is the Final Boss level');

  // Verify overall difficulty ramps across chapters and across boss milestones
  assert.ok(computeDifficultyIndex(LEVELS[0]) < computeDifficultyIndex(LEVELS[4]));
  assert.ok(computeDifficultyIndex(LEVELS[4]) < computeDifficultyIndex(LEVELS[9]));
  assert.ok(computeDifficultyIndex(LEVELS[9]) < computeDifficultyIndex(LEVELS[14]));
  assert.ok(computeDifficultyIndex(LEVELS[14]) < computeDifficultyIndex(LEVELS[20]));
  assert.ok(computeDifficultyIndex(LEVELS[20]) < computeDifficultyIndex(LEVELS[30]));
  assert.ok(computeDifficultyIndex(LEVELS[30]) < computeDifficultyIndex(LEVELS[40]));
  assert.ok(computeDifficultyIndex(LEVELS[19]) < computeDifficultyIndex(LEVELS[29]));
  assert.ok(computeDifficultyIndex(LEVELS[29]) < computeDifficultyIndex(LEVELS[39]));
  assert.ok(computeDifficultyIndex(LEVELS[39]) < computeDifficultyIndex(LEVELS[49]));
});

test('road curve and section math are smooth and deterministic', () => {
  const lvl1 = LEVELS[0];
  const lvl50 = LEVELS[49];
  // Start straight is completely flat/straight
  const start = sampleRoadCenter(0, lvl50);
  assert.equal(start.x, 0);
  assert.equal(start.y, 0);

  // Mid-track has greater lateral deviation on harder levels
  let maxAbs1 = 0;
  let maxAbs50 = 0;
  for (let d = 60; d < 650; d += 10) {
    maxAbs1 = Math.max(maxAbs1, Math.abs(sampleRoadCenter(d, lvl1).x));
    maxAbs50 = Math.max(maxAbs50, Math.abs(sampleRoadCenter(d, lvl50).x));
  }
  assert.ok(maxAbs50 > maxAbs1 * 3, 'Level 50 roads curve dramatically more than Level 1');
  assert.equal(getRoadSectionType(lvl50.distanceM * 0.3, lvl50), 'bridge');
  assert.equal(getRoadSectionType(lvl50.distanceM * 0.65, lvl50), 'tunnel');
});

test('level unlock progression, green-tick completion, stars, rewards, and car unlocks persist cleanly', () => {
  const storage = makeMemoryStorage();
  let prog = createDefaultProgress();
  assert.equal(isLevelUnlocked(prog, 1), true);
  assert.equal(isLevelUnlocked(prog, 2), false);
  assert.equal(isLevelCompleted(prog, 1), false);

  const stars = calculateStars({
    remainingIntegrity: 3,
    maxIntegrity: 3,
    elapsedSec: 32,
    levelConfig: LEVELS[0],
    coinsCollected: 12,
    coinsAvailable: 14,
  });
  assert.equal(stars, 3);

  const rewards = calculateLevelRewards({
    levelConfig: LEVELS[0],
    elapsedSec: 32,
    coinsCollected: 12,
    stars,
    maxCombo: 4,
    distanceM: LEVELS[0].distanceM,
  });
  assert.ok(rewards.score > 2000);
  assert.ok(rewards.coinsEarned > 150);

  const res = recordLevelCompletion(
    prog,
    {
      levelNum: 1,
      score: rewards.score,
      stars,
      elapsedSec: 32,
      coinsEarned: 300,
      distanceM: LEVELS[0].distanceM,
    },
    storage
  );
  assert.equal(res.isNewUnlock, true);
  assert.equal(res.isNewBest, true);

  // Reload from storage and verify persistence
  prog = loadProgress(storage);
  assert.equal(isLevelCompleted(prog, 1), true);
  assert.equal(isLevelUnlocked(prog, 2), true);
  assert.equal(isLevelUnlocked(prog, 3), false);
  assert.equal(getTotalStars(prog), 3);

  // Purchase second car (price 250) with 300 coins
  const buyFail = purchaseOrSelectCar(prog, 'solar_boss', storage);
  assert.equal(buyFail.ok, false);
  const buyOk = purchaseOrSelectCar(prog, 'street_gt', storage);
  assert.equal(buyOk.ok, true);
  assert.equal(buyOk.purchased, true);
  assert.equal(buyOk.progress.coins, 50);
  assert.equal(buyOk.progress.selectedCarId, 'street_gt');
});
