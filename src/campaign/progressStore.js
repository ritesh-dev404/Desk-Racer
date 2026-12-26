/**
 * Persistent progress store backed by localStorage (with injectable storage for tests).
 * Tracks unlocked levels (1–50), completed levels (green tick), 1–3 stars,
 * best score per level, coins wallet, unlocked/selected car, and selected map.
 */
import { CARS, LEVELS, MAPS } from './campaignData.js';

export const PROGRESS_STORAGE_KEY = 'desk_racer_campaign_v1';

export function createDefaultProgress() {
  return {
    version: 1,
    coins: 0,
    unlockedLevel: 1,
    selectedLevel: 1,
    selectedCarId: CARS[0].id,
    unlockedCarIds: [CARS[0].id],
    selectedMapId: MAPS[0].id,
    completedLevels: {}, // { [levelNum]: { stars, bestScore, bestTimeSec, completed: true } }
    totalDistanceM: 0,
    bestScoreOverall: 0,
  };
}

function getDefaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted iframes
  }
  return null;
}

export function normalizeProgress(raw) {
  const base = createDefaultProgress();
  if (!raw || typeof raw !== 'object') return base;

  const unlockedLevel = Math.max(1, Math.min(LEVELS.length, Math.round(Number(raw.unlockedLevel) || 1)));
  const selectedLevel = Math.max(1, Math.min(unlockedLevel, Math.round(Number(raw.selectedLevel) || 1)));
  const validCarIds = new Set(CARS.map((c) => c.id));
  const unlockedCarIds = Array.isArray(raw.unlockedCarIds)
    ? [...new Set([CARS[0].id, ...raw.unlockedCarIds.filter((id) => validCarIds.has(id))])]
    : [CARS[0].id];
  const selectedCarId = unlockedCarIds.includes(raw.selectedCarId) ? raw.selectedCarId : CARS[0].id;
  const validMapIds = new Set(MAPS.map((m) => m.id));
  const selectedMapId = validMapIds.has(raw.selectedMapId) ? raw.selectedMapId : MAPS[0].id;

  const completedLevels = {};
  if (raw.completedLevels && typeof raw.completedLevels === 'object') {
    for (const [k, v] of Object.entries(raw.completedLevels)) {
      const lvl = Number(k);
      if (lvl >= 1 && lvl <= LEVELS.length && v && typeof v === 'object') {
        completedLevels[lvl] = {
          completed: true,
          stars: Math.max(1, Math.min(3, Math.round(Number(v.stars) || 1))),
          bestScore: Math.max(0, Math.round(Number(v.bestScore) || 0)),
          bestTimeSec: Math.max(0, Number(v.bestTimeSec) || 0),
        };
      }
    }
  }

  return {
    version: 1,
    coins: Math.max(0, Math.round(Number(raw.coins) || 0)),
    unlockedLevel,
    selectedLevel,
    selectedCarId,
    unlockedCarIds,
    selectedMapId,
    completedLevels,
    totalDistanceM: Math.max(0, Math.round(Number(raw.totalDistanceM) || 0)),
    bestScoreOverall: Math.max(0, Math.round(Number(raw.bestScoreOverall) || 0)),
  };
}

export function loadProgress(storage = getDefaultStorage()) {
  if (!storage) return createDefaultProgress();
  try {
    const rawStr = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!rawStr) return createDefaultProgress();
    return normalizeProgress(JSON.parse(rawStr));
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress, storage = getDefaultStorage()) {
  const clean = normalizeProgress(progress);
  if (!storage) return clean;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota errors
  }
  return clean;
}

export function isLevelUnlocked(progress, levelNum) {
  return levelNum >= 1 && levelNum <= LEVELS.length && levelNum <= (progress?.unlockedLevel || 1);
}

export function isLevelCompleted(progress, levelNum) {
  return Boolean(progress?.completedLevels?.[levelNum]?.completed);
}

export function isMapUnlocked(progress, mapConfig) {
  if (!mapConfig) return false;
  return (progress?.unlockedLevel || 1) >= (mapConfig.unlockLevel || 1);
}

export function getTotalStars(progress) {
  if (!progress?.completedLevels) return 0;
  return Object.values(progress.completedLevels).reduce((sum, entry) => sum + (entry?.stars || 0), 0);
}

export function getCompletedCount(progress) {
  if (!progress?.completedLevels) return 0;
  return Object.values(progress.completedLevels).filter((e) => e?.completed).length;
}

/**
 * Records a completed level run, unlocks the next level, updates best score/time/stars,
 * awards coins, and persists to storage.
 */
export function recordLevelCompletion(progress, { levelNum, score, stars, elapsedSec, coinsEarned, distanceM }, storage = getDefaultStorage()) {
  const next = normalizeProgress(progress);
  const clampedLevel = Math.max(1, Math.min(LEVELS.length, Math.round(levelNum)));
  const prevEntry = next.completedLevels[clampedLevel];
  const safeStars = Math.max(1, Math.min(3, Math.round(stars || 1)));
  const safeScore = Math.max(0, Math.round(score || 0));
  const safeTime = Math.max(0, Number(elapsedSec) || 0);

  next.completedLevels[clampedLevel] = {
    completed: true,
    stars: Math.max(prevEntry?.stars || 0, safeStars),
    bestScore: Math.max(prevEntry?.bestScore || 0, safeScore),
    bestTimeSec: prevEntry?.bestTimeSec ? Math.min(prevEntry.bestTimeSec, safeTime) : safeTime,
  };

  const newlyUnlocked = clampedLevel < LEVELS.length && next.unlockedLevel <= clampedLevel;
  if (newlyUnlocked) {
    next.unlockedLevel = clampedLevel + 1;
  }
  next.coins += Math.max(0, Math.round(coinsEarned || 0));
  next.totalDistanceM += Math.max(0, Math.round(distanceM || 0));
  next.bestScoreOverall = Math.max(next.bestScoreOverall, safeScore);
  next.selectedLevel = Math.min(LEVELS.length, clampedLevel < LEVELS.length ? clampedLevel + 1 : clampedLevel);

  saveProgress(next, storage);
  return { progress: next, isNewUnlock: newlyUnlocked, isNewBest: safeScore > (prevEntry?.bestScore || 0) };
}

/**
 * Records coins/distance/best score from an unfinished/game-over run so players keep what they earned.
 */
export function recordRunPartial(progress, { coinsCollected = 0, distanceM = 0, score = 0 }, storage = getDefaultStorage()) {
  const next = normalizeProgress(progress);
  next.coins += Math.max(0, Math.round(coinsCollected * 5));
  next.totalDistanceM += Math.max(0, Math.round(distanceM));
  next.bestScoreOverall = Math.max(next.bestScoreOverall, Math.round(score));
  saveProgress(next, storage);
  return next;
}

export function purchaseOrSelectCar(progress, carId, storage = getDefaultStorage()) {
  const car = CARS.find((c) => c.id === carId);
  if (!car) return { ok: false, reason: 'unknown_car', progress };
  const next = normalizeProgress(progress);
  if (next.unlockedCarIds.includes(carId)) {
    next.selectedCarId = carId;
    saveProgress(next, storage);
    return { ok: true, purchased: false, progress: next };
  }
  if (next.coins < car.price) {
    return { ok: false, reason: 'insufficient_coins', needed: car.price - next.coins, progress: next };
  }
  next.coins -= car.price;
  next.unlockedCarIds.push(carId);
  next.selectedCarId = carId;
  saveProgress(next, storage);
  return { ok: true, purchased: true, progress: next };
}
