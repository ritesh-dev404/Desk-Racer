import {
  CARS,
  LEVELS,
  MAPS,
  calculateLevelRewards,
  calculateStars,
  getCarById,
  getLevelByNumber,
  getMapById,
} from './campaignData.js';
import {
  getCompletedCount,
  getTotalStars,
  isLevelCompleted,
  isLevelUnlocked,
  isMapUnlocked,
  loadProgress,
  purchaseOrSelectCar,
  recordLevelCompletion,
  recordRunPartial,
  saveProgress,
} from './progressStore.js';
import { createCampaignEngine } from './CampaignEngine.js';

const CAMERA_LABELS = {
  1: 'CHASE',
  2: 'BUMPER',
  3: 'HOOD',
  4: 'DRONE',
};

const WEATHER_ICONS = {
  clear: '☀',
  rain: '🌧',
  snow: '❄',
  dust: '💨',
};

function renderStarsHtml(count, total = 3) {
  let html = '';
  for (let i = 1; i <= total; i++) {
    html += `<span class="camp-star ${i <= count ? 'is-lit' : ''}">★</span>`;
  }
  return html;
}

function buildMarkup() {
  return `
    <div id="camp-root" class="camp-root hidden" aria-live="polite">
      <div id="camp-hit-flash" class="camp-hit-flash hidden"></div>

      <!-- 1. MODERN HOME SCREEN -->
      <section id="camp-home" class="camp-screen camp-home">
        <div class="camp-home-panel">
          <div class="camp-eyebrow">${LEVELS.length} LEVELS · 10 MAPS · 6 CARS</div>
          <h1 class="camp-hero-title">DESK RACER</h1>
          <div class="camp-wallet-strip">
            <div class="camp-stat-chip"><span class="camp-chip-icon">🪙</span><span id="camp-home-coins">0</span> COINS</div>
            <div class="camp-stat-chip"><span class="camp-chip-icon">★</span><span id="camp-home-stars">0</span>/${LEVELS.length * 3}</div>
            <div class="camp-stat-chip"><span class="camp-chip-icon">🏁</span><span id="camp-home-done">0</span>/${LEVELS.length}</div>
          </div>

          <button id="camp-btn-play" class="camp-cta-primary" type="button">
            <span id="camp-btn-play-label">PLAY LEVEL 1</span>
            <span class="camp-cta-arrow">▶</span>
          </button>

          <div class="camp-home-nav-grid">
            <button id="camp-btn-levels" class="camp-nav-card" type="button">
              <span class="camp-nav-icon">🏁</span>
              <span class="camp-nav-title">LEVELS</span>
              <span class="camp-nav-sub">1 – ${LEVELS.length} Campaign</span>
            </button>
            <button id="camp-btn-maps" class="camp-nav-card" type="button">
              <span class="camp-nav-icon">🗺</span>
              <span class="camp-nav-title">MAPS</span>
              <span class="camp-nav-sub">10 Environments</span>
            </button>
            <button id="camp-btn-garage" class="camp-nav-card" type="button">
              <span class="camp-nav-icon">🏎</span>
              <span class="camp-nav-title">GARAGE</span>
              <span id="camp-nav-car-name" class="camp-nav-sub">Apex GT-1</span>
            </button>
            <button id="camp-btn-classic" class="camp-nav-card camp-nav-classic" type="button">
              <span class="camp-nav-icon">☕</span>
              <span class="camp-nav-title">CLASSIC</span>
              <span class="camp-nav-sub">Breakfast Circuit</span>
            </button>
          </div>
          <div class="camp-controls-hint">
            <span><kbd>W/↑</kbd> GAS</span>
            <span><kbd>A/D</kbd> STEER</span>
            <span><kbd>S/↓</kbd> BRAKE</span>
            <span><kbd>SHIFT</kbd> NITRO</span>
            <span><kbd>C</kbd> CAM</span>
            <span><kbd>P</kbd> PAUSE</span>
          </div>
        </div>
      </section>

      <!-- 2. LEVEL SELECT SCREEN (1–50) -->
      <section id="camp-levels" class="camp-screen camp-overlay hidden">
        <div class="camp-modal-shell camp-modal-wide">
          <div class="camp-modal-header">
            <div>
              <div class="camp-eyebrow">CAMPAIGN PROGRESSION · <span id="camp-levels-done-meta">0/${LEVELS.length} DONE</span></div>
              <h2 class="camp-modal-title">SELECT LEVEL (1–${LEVELS.length})</h2>
            </div>
            <button id="camp-levels-back" class="camp-btn-ghost" type="button">← HOME</button>
          </div>
          <div id="camp-level-tabs" class="camp-level-tabs" role="tablist" aria-label="Level Chapters">
            <button class="camp-tab-btn is-active" type="button" data-chapter="all">ALL (${LEVELS.length})</button>
            <button class="camp-tab-btn" type="button" data-chapter="1">1–10 ROOKIE</button>
            <button class="camp-tab-btn" type="button" data-chapter="2">11–20 EXPERT</button>
            <button class="camp-tab-btn" type="button" data-chapter="3">21–30 PRO</button>
            <button class="camp-tab-btn" type="button" data-chapter="4">31–40 MASTER</button>
            <button class="camp-tab-btn" type="button" data-chapter="5">41–50 LEGEND</button>
          </div>
          <div id="camp-levels-grid" class="camp-levels-grid"></div>
        </div>
      </section>

      <!-- 3. MAP SELECT SCREEN (10) -->
      <section id="camp-maps" class="camp-screen camp-overlay hidden">
        <div class="camp-modal-shell camp-modal-wide">
          <div class="camp-modal-header">
            <div>
              <div class="camp-eyebrow">WORLD ENVIRONMENTS</div>
              <h2 class="camp-modal-title">SELECT MAP (10)</h2>
            </div>
            <button id="camp-maps-back" class="camp-btn-ghost" type="button">← HOME</button>
          </div>
          <div id="camp-maps-grid" class="camp-maps-grid"></div>
        </div>
      </section>

      <!-- 4. CAR GARAGE SCREEN (6) -->
      <section id="camp-garage" class="camp-screen camp-overlay hidden">
        <div class="camp-modal-shell camp-modal-wide">
          <div class="camp-modal-header">
            <div>
              <div class="camp-eyebrow">YOUR WALLET: <span id="camp-garage-coins">0</span> COINS</div>
              <h2 class="camp-modal-title">CAR GARAGE</h2>
            </div>
            <button id="camp-garage-back" class="camp-btn-ghost" type="button">← HOME</button>
          </div>
          <div id="camp-garage-grid" class="camp-garage-grid"></div>
        </div>
      </section>

      <!-- 5. ACTIVE RACING HUD -->
      <section id="camp-hud" class="camp-hud hidden">
        <div class="camp-hud-top">
          <div class="camp-hud-badge">
            <div id="camp-hud-level" class="camp-hud-level">LVL 1 · BEGINNER ROAD</div>
            <div id="camp-hud-map" class="camp-hud-map">Modern City</div>
            <div id="camp-hud-integrity" class="camp-hud-integrity" aria-label="Car Integrity"></div>
          </div>

          <div class="camp-hud-center">
            <div class="camp-progress-label">
              <span id="camp-hud-dist">0</span> / <span id="camp-hud-target">700</span> m
            </div>
            <div class="camp-progress-track">
              <div id="camp-hud-progress-fill" class="camp-progress-fill"></div>
            </div>
          </div>

          <div class="camp-hud-right">
            <div class="camp-hud-metrics">
              <div class="camp-metric"><span>SCORE</span><strong id="camp-hud-score">0</strong></div>
              <div class="camp-metric"><span>🪙</span><strong id="camp-hud-coins">0</strong></div>
            </div>
            <div class="camp-hud-actions">
              <button id="camp-hud-cam" class="camp-icon-btn" type="button" title="Camera Angle (C)">CAM</button>
              <button id="camp-hud-sound" class="camp-icon-btn" type="button" title="Toggle Sound (M)">🔇</button>
              <button id="camp-hud-pause" class="camp-icon-btn" type="button" title="Pause (P)">⏸</button>
            </div>
          </div>
        </div>

        <div id="camp-countdown" class="camp-countdown hidden">3</div>

        <div class="camp-hud-bottom">
          <div class="camp-nitro-box">
            <div class="camp-nitro-label">NITRO <kbd>SHIFT</kbd></div>
            <div class="camp-nitro-track">
              <div id="camp-nitro-fill" class="camp-nitro-fill"></div>
            </div>
          </div>

          <div class="camp-speedo">
            <div id="camp-speed-val" class="camp-speed-val">0</div>
            <div class="camp-speed-unit">KM/H</div>
          </div>
        </div>

        <!-- Mobile Touch Controls -->
        <div id="camp-touch-controls" class="camp-touch-controls">
          <div class="camp-touch-cluster">
            <button class="camp-touch-btn" data-ctrl="left" type="button" aria-label="Steer Left">◀</button>
            <button class="camp-touch-btn" data-ctrl="right" type="button" aria-label="Steer Right">▶</button>
          </div>
          <div class="camp-touch-cluster">
            <button class="camp-touch-btn camp-touch-nitro" data-ctrl="nitro" type="button" aria-label="Nitro Boost">⚡</button>
            <button class="camp-touch-btn camp-touch-brake" data-ctrl="backward" type="button" aria-label="Brake">■</button>
            <button class="camp-touch-btn camp-touch-gas" data-ctrl="forward" type="button" aria-label="Accelerate">▲</button>
          </div>
        </div>
      </section>

      <!-- 6. PAUSE MENU -->
      <section id="camp-pause" class="camp-screen camp-overlay hidden">
        <div class="camp-modal-shell camp-modal-sm">
          <div class="camp-eyebrow">RACE PAUSED</div>
          <h2 class="camp-modal-title">PAUSED</h2>
          <div class="camp-modal-actions">
            <button id="camp-pause-resume" class="camp-cta-primary" type="button">RESUME</button>
            <button id="camp-pause-restart" class="camp-btn-secondary" type="button">RESTART LEVEL</button>
            <button id="camp-pause-levels" class="camp-btn-ghost" type="button">LEVEL SELECT</button>
            <button id="camp-pause-menu" class="camp-btn-ghost" type="button">MAIN MENU</button>
          </div>
        </div>
      </section>

      <!-- 7. GAME OVER SCREEN -->
      <section id="camp-gameover" class="camp-screen camp-overlay hidden">
        <div class="camp-modal-shell camp-modal-sm camp-modal-danger">
          <div class="camp-eyebrow">RACE ENDED</div>
          <h2 class="camp-modal-title">GAME OVER</h2>
          <div class="camp-result-stats">
            <div><span>DISTANCE</span><strong id="camp-go-dist">0 m</strong></div>
            <div><span>SCORE</span><strong id="camp-go-score">0</strong></div>
            <div><span>COINS SAVED</span><strong id="camp-go-coins">0</strong></div>
          </div>
          <div class="camp-modal-actions">
            <button id="camp-go-restart" class="camp-cta-primary" type="button">RESTART LEVEL</button>
            <button id="camp-go-levels" class="camp-btn-secondary" type="button">LEVEL SELECT</button>
            <button id="camp-go-menu" class="camp-btn-ghost" type="button">MAIN MENU</button>
          </div>
        </div>
      </section>

      <!-- 8. VICTORY / LEVEL COMPLETED SCREEN -->
      <section id="camp-victory" class="camp-screen camp-overlay hidden">
        <div class="camp-modal-shell camp-modal-sm camp-modal-win">
          <div id="camp-vic-eyebrow" class="camp-eyebrow">LEVEL COMPLETE!</div>
          <h2 id="camp-vic-title" class="camp-modal-title">VICTORY</h2>
          <div id="camp-vic-stars" class="camp-vic-stars"></div>
          <div id="camp-vic-unlock" class="camp-unlock-pill hidden">🔓 NEXT LEVEL UNLOCKED</div>
          <div class="camp-result-stats">
            <div><span>SCORE</span><strong id="camp-vic-score">0</strong></div>
            <div><span>BEST SCORE</span><strong id="camp-vic-best">0</strong></div>
            <div><span>TIME</span><strong id="camp-vic-time">0.0s</strong></div>
            <div><span>COINS</span><strong id="camp-vic-coins">+0</strong></div>
          </div>
          <div class="camp-modal-actions">
            <button id="camp-vic-next" class="camp-cta-primary" type="button">NEXT LEVEL ▶</button>
            <button id="camp-vic-restart" class="camp-btn-secondary" type="button">RESTART LEVEL</button>
            <button id="camp-vic-menu" class="camp-btn-ghost" type="button">MAIN MENU</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

export function initCampaignUI(bridge) {
  if (!bridge || !bridge.renderer) return null;

  const wrapper = document.createElement('div');
  wrapper.innerHTML = buildMarkup();
  const rootEl = wrapper.firstElementChild;
  document.body.appendChild(rootEl);

  let progress = loadProgress();
  let modeActive = false;
  let lastMapOverrideId = null;

  const el = (id) => document.getElementById(id);
  const screens = {
    home: el('camp-home'),
    levels: el('camp-levels'),
    maps: el('camp-maps'),
    garage: el('camp-garage'),
    hud: el('camp-hud'),
    pause: el('camp-pause'),
    gameover: el('camp-gameover'),
    victory: el('camp-victory'),
  };

  const engine = createCampaignEngine({
    renderer: bridge.renderer,
    environment: bridge.environment,
    isSoftwareGl: bridge.isSoftwareGl,
    afterDraw: bridge.afterDraw,
    callbacks: {
      onCountdown(text) {
        const node = el('camp-countdown');
        if (!node) return;
        if (!text) {
          node.classList.add('hidden');
        } else {
          node.textContent = text;
          node.classList.remove('hidden');
        }
      },
      onHitFlash() {
        const fl = el('camp-hit-flash');
        if (!fl) return;
        fl.classList.remove('hidden');
        setTimeout(() => fl.classList.add('hidden'), 210);
      },
      onHudUpdate(st) {
        el('camp-hud-level').textContent = `${st.level.isBoss ? 'BOSS ' : ''}LVL ${st.level.level} · ${st.level.title.toUpperCase()}`;
        el('camp-hud-map').textContent = `${WEATHER_ICONS[st.map.weather] || ''} ${st.map.name} · ${st.level.roadFeature}`;
        el('camp-hud-dist').textContent = String(st.distM);
        el('camp-hud-target').textContent = String(st.totalDistanceM);
        el('camp-hud-progress-fill').style.width = `${Math.min(100, (st.distM / Math.max(1, st.totalDistanceM)) * 100)}%`;
        el('camp-hud-score').textContent = String(st.score);
        el('camp-hud-coins').textContent = String(st.coinsCollected);
        el('camp-speed-val').textContent = String(st.speedKmh);
        const nitroFill = el('camp-nitro-fill');
        nitroFill.style.width = `${st.nitroFuel}%`;
        nitroFill.classList.toggle('is-boosting', st.isBoosting);
        el('camp-hud-cam').textContent = CAMERA_LABELS[st.cameraMode] || 'CAM';

        let shields = '';
        for (let i = 0; i < st.maxIntegrity; i++) {
          shields += `<span class="camp-shield ${i < st.integrity ? 'is-full' : ''}">♥</span>`;
        }
        el('camp-hud-integrity').innerHTML = shields;
      },
      onGameOver(res) {
        progress = recordRunPartial(progress, {
          coinsCollected: res.coinsCollected,
          distanceM: res.distanceM,
          score: res.score,
        });
        el('camp-go-dist').textContent = `${res.distanceM} / ${res.totalDistanceM} m`;
        el('camp-go-score').textContent = String(res.score);
        el('camp-go-coins').textContent = `+${res.coinsCollected * 5}`;
        showScreen('gameover');
        document.body.dataset.state = 'campaign-gameover';
      },
      onVictory(res) {
        const stars = calculateStars(res);
        const rewards = calculateLevelRewards({ ...res, stars });
        const saved = recordLevelCompletion(progress, {
          levelNum: res.levelConfig.level,
          score: rewards.score,
          stars,
          elapsedSec: res.elapsedSec,
          coinsEarned: rewards.coinsEarned,
          distanceM: res.distanceM,
        });
        progress = saved.progress;
        const entry = progress.completedLevels[res.levelConfig.level];

        el('camp-vic-eyebrow').textContent = res.levelConfig.isBoss
          ? (res.levelConfig.level >= LEVELS.length ? 'FINAL BOSS DEFEATED!' : `BOSS ${res.levelConfig.level} DEFEATED!`)
          : `LEVEL ${res.levelConfig.level} COMPLETE`;
        el('camp-vic-title').textContent = res.levelConfig.isBoss
          ? (res.levelConfig.level >= LEVELS.length ? 'GRAND CHAMPION!' : 'BOSS CLEARED!')
          : 'VICTORY';
        el('camp-vic-stars').innerHTML = renderStarsHtml(stars);
        el('camp-vic-score').textContent = String(rewards.score);
        el('camp-vic-best').textContent = String(entry?.bestScore || rewards.score);
        el('camp-vic-time').textContent = `${res.elapsedSec.toFixed(1)}s`;
        el('camp-vic-coins').textContent = `+${rewards.coinsEarned}`;
        el('camp-vic-unlock').classList.toggle('hidden', !saved.isNewUnlock);

        const nextBtn = el('camp-vic-next');
        if (res.levelConfig.level >= LEVELS.length) {
          nextBtn.textContent = 'REPLAY BOSS ↺';
        } else {
          nextBtn.textContent = `NEXT LEVEL (${res.levelConfig.level + 1}) ▶`;
        }
        showScreen('victory');
        document.body.dataset.state = 'campaign-victory';
      },
    },
  });

  function showScreen(name) {
    Object.entries(screens).forEach(([k, node]) => {
      if (!node) return;
      node.classList.toggle('hidden', k !== name);
    });
  }

  function refreshHome() {
    el('camp-home-coins').textContent = String(progress.coins);
    el('camp-home-stars').textContent = String(getTotalStars(progress));
    el('camp-home-done').textContent = String(getCompletedCount(progress));
    const nextLvl = getLevelByNumber(progress.unlockedLevel);
    el('camp-btn-play-label').textContent = `PLAY LEVEL ${nextLvl.level}`;
    const car = getCarById(progress.selectedCarId);
    el('camp-nav-car-name').textContent = car.name;
  }

  let activeChapter = 'all';

  function bindChapterTabs() {
    const tabsWrap = el('camp-level-tabs');
    if (!tabsWrap) return;
    tabsWrap.querySelectorAll('[data-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeChapter = btn.dataset.chapter || 'all';
        tabsWrap.querySelectorAll('[data-chapter]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.chapter === activeChapter);
        });
        renderLevelsGrid();
      });
    });
  }
  bindChapterTabs();

  function renderLevelsGrid() {
    const grid = el('camp-levels-grid');
    const meta = el('camp-levels-done-meta');
    if (meta) {
      meta.textContent = `${getCompletedCount(progress)}/${LEVELS.length} DONE · ${getTotalStars(progress)}/${LEVELS.length * 3} ★`;
    }
    const filtered = activeChapter === 'all'
      ? LEVELS
      : LEVELS.filter((lvl) => {
          const ch = Number(activeChapter);
          const minL = (ch - 1) * 10 + 1;
          const maxL = ch * 10;
          return lvl.level >= minL && lvl.level <= maxL;
        });

    grid.innerHTML = filtered.map((lvl) => {
      const unlocked = isLevelUnlocked(progress, lvl.level);
      const completed = isLevelCompleted(progress, lvl.level);
      const entry = progress.completedLevels[lvl.level];
      const map = getMapById(lvl.mapId);
      return `
        <button
          class="camp-level-card ${unlocked ? 'is-unlocked' : 'is-locked'} ${completed ? 'is-completed' : ''} ${lvl.isBoss ? 'is-boss' : ''}"
          type="button"
          data-level="${lvl.level}"
          ${unlocked ? '' : 'disabled'}
        >
          <div class="camp-level-bar" style="background: ${map.swatch};"></div>
          <div class="camp-level-top">
            <span class="camp-level-num">LVL ${lvl.level}</span>
            ${completed ? '<span class="camp-tick" title="Completed">✓</span>' : (!unlocked ? '<span class="camp-lock" title="Locked">🔒</span>' : `<span class="camp-diff-pill diff-${lvl.diffTier}">${lvl.difficulty}</span>`)}
          </div>
          <div class="camp-level-name">${lvl.title}</div>
          <div class="camp-level-meta">${map.name} · ${lvl.distanceM}m</div>
          <div class="camp-level-foot">
            <span class="camp-level-stars">${completed ? renderStarsHtml(entry.stars) : (unlocked ? '☆☆☆' : 'LOCKED')}</span>
            ${completed ? `<span class="camp-level-best">${entry.bestScore}</span>` : `<span class="camp-level-reward">+${lvl.coinReward}</span>`}
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = Number(btn.dataset.level);
        if (!isLevelUnlocked(progress, lvl)) return;
        startRace(lvl, null);
      });
    });
  }

  function renderMapsGrid() {
    const grid = el('camp-maps-grid');
    grid.innerHTML = MAPS.map((m) => {
      const unlocked = isMapUnlocked(progress, m);
      return `
        <div class="camp-map-card ${unlocked ? 'is-unlocked' : 'is-locked'}">
          <div class="camp-map-preview" style="background: ${m.swatch};">
            <span class="camp-map-weather">${WEATHER_ICONS[m.weather] || ''}</span>
            <span class="camp-map-idx">MAP ${m.index}</span>
          </div>
          <div class="camp-map-body">
            <div class="camp-map-title">${m.name}</div>
            <div class="camp-map-sub">${m.subtitle}</div>
            <div class="camp-map-tag">${m.roadType}</div>
            <button
              class="camp-map-play-btn"
              type="button"
              data-map="${m.id}"
              ${unlocked ? '' : 'disabled'}
            >
              ${unlocked ? 'RACE MAP ▶' : `🔒 UNLOCK LVL ${m.unlockLevel}`}
            </button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mapId = btn.dataset.map;
        const map = getMapById(mapId);
        if (!isMapUnlocked(progress, map)) return;
        progress.selectedMapId = mapId;
        saveProgress(progress);
        startRace(map.unlockLevel, mapId);
      });
    });
  }

  function renderGarageGrid() {
    el('camp-garage-coins').textContent = String(progress.coins);
    const grid = el('camp-garage-grid');
    grid.innerHTML = CARS.map((c) => {
      const owned = progress.unlockedCarIds.includes(c.id);
      const selected = progress.selectedCarId === c.id;
      const bodyHex = `#${c.bodyColor.toString(16).padStart(6, '0')}`;
      const accHex = `#${c.accentColor.toString(16).padStart(6, '0')}`;
      return `
        <div class="camp-car-card ${selected ? 'is-selected' : ''}">
          <div class="camp-car-swatch" style="background: linear-gradient(135deg, ${bodyHex} 0%, ${bodyHex} 58%, ${accHex} 100%);">
            <span class="camp-car-style">${c.style.toUpperCase()}</span>
          </div>
          <div class="camp-car-name">${c.name}</div>
          <div class="camp-car-tagline">${c.tagline}</div>
          <div class="camp-stat-bars">
            <div><span>SPEED</span><div class="camp-bar"><i style="width:${c.stats.speed}%"></i></div></div>
            <div><span>GRIP</span><div class="camp-bar"><i style="width:${c.stats.handling}%"></i></div></div>
            <div><span>NITRO</span><div class="camp-bar"><i style="width:${c.stats.nitro}%"></i></div></div>
            <div><span>ARMOR</span><div class="camp-bar"><i style="width:${c.stats.armor}%"></i></div></div>
          </div>
          <button
            class="camp-car-action ${selected ? 'is-equipped' : ''}"
            type="button"
            data-car="${c.id}"
            ${!owned && progress.coins < c.price ? 'disabled' : ''}
          >
            ${selected ? '✓ EQUIPPED' : (owned ? 'EQUIP CAR' : `BUY · 🪙 ${c.price}`)}
          </button>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-car]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = purchaseOrSelectCar(progress, btn.dataset.car);
        if (res.ok) {
          progress = res.progress;
          renderGarageGrid();
          refreshHome();
          engine.previewLevel(progress.unlockedLevel, null, progress.selectedCarId);
        }
      });
    });
  }

  function startRace(levelNum, mapOverrideId = null) {
    lastMapOverrideId = mapOverrideId;
    progress.selectedLevel = levelNum;
    saveProgress(progress);
    showScreen('hud');
    document.body.dataset.state = 'campaign-playing';
    engine.startRace(levelNum, mapOverrideId, progress.selectedCarId);
  }

  function enterCampaignHome() {
    modeActive = true;
    bridge.pauseClassic();
    rootEl.classList.remove('hidden');
    document.body.classList.add('in-campaign-mode');
    refreshHome();
    showScreen('home');
    document.body.dataset.state = 'campaign-home';
    engine.previewLevel(progress.unlockedLevel, null, progress.selectedCarId);
  }

  function enterClassicCircuit() {
    modeActive = false;
    engine.stop();
    rootEl.classList.add('hidden');
    document.body.classList.remove('in-campaign-mode');
    bridge.resumeClassic();
  }

  // Wire buttons
  el('camp-btn-play').addEventListener('click', () => startRace(progress.unlockedLevel, null));
  el('camp-btn-levels').addEventListener('click', () => {
    renderLevelsGrid();
    showScreen('levels');
  });
  el('camp-btn-maps').addEventListener('click', () => {
    renderMapsGrid();
    showScreen('maps');
  });
  el('camp-btn-garage').addEventListener('click', () => {
    renderGarageGrid();
    showScreen('garage');
  });
  el('camp-btn-classic').addEventListener('click', enterClassicCircuit);

  el('camp-levels-back').addEventListener('click', () => {
    refreshHome();
    showScreen('home');
  });
  el('camp-maps-back').addEventListener('click', () => {
    refreshHome();
    showScreen('home');
  });
  el('camp-garage-back').addEventListener('click', () => {
    refreshHome();
    showScreen('home');
  });

  // HUD controls
  el('camp-hud-pause').addEventListener('click', () => {
    engine.pause();
    showScreen('pause');
  });
  el('camp-hud-cam').addEventListener('click', () => engine.cycleCamera());
  el('camp-hud-sound').addEventListener('click', () => {
    const nextMuted = !engine.isMuted();
    engine.setMuted(nextMuted);
    el('camp-hud-sound').textContent = nextMuted ? '🔇' : '🔊';
  });

  // Pause actions
  el('camp-pause-resume').addEventListener('click', () => {
    showScreen('hud');
    engine.resume();
  });
  el('camp-pause-restart').addEventListener('click', () =>
    startRace(engine.getActiveLevel().level, lastMapOverrideId)
  );
  el('camp-pause-levels').addEventListener('click', () => {
    engine.previewLevel(progress.unlockedLevel, null, progress.selectedCarId);
    renderLevelsGrid();
    showScreen('levels');
  });
  el('camp-pause-menu').addEventListener('click', enterCampaignHome);

  // Game Over actions
  el('camp-go-restart').addEventListener('click', () =>
    startRace(engine.getActiveLevel().level, lastMapOverrideId)
  );
  el('camp-go-levels').addEventListener('click', () => {
    engine.previewLevel(progress.unlockedLevel, null, progress.selectedCarId);
    renderLevelsGrid();
    showScreen('levels');
  });
  el('camp-go-menu').addEventListener('click', enterCampaignHome);

  // Victory actions
  el('camp-vic-next').addEventListener('click', () => {
    const cur = engine.getActiveLevel().level;
    const next = cur >= LEVELS.length ? cur : cur + 1;
    startRace(next, null);
  });
  el('camp-vic-restart').addEventListener('click', () =>
    startRace(engine.getActiveLevel().level, lastMapOverrideId)
  );
  el('camp-vic-menu').addEventListener('click', enterCampaignHome);

  // Keyboard controls (only active in Campaign Mode!)
  const KEY_MAP = {
    KeyW: 'forward', ArrowUp: 'forward',
    KeyS: 'backward', ArrowDown: 'backward',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'nitro', ShiftRight: 'nitro', Space: 'nitro',
  };

  window.addEventListener('keydown', (e) => {
    if (!modeActive) return;
    if (e.code in KEY_MAP) {
      e.preventDefault();
      engine.setInput(KEY_MAP[e.code], true);
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      const ph = engine.getPhase();
      if (ph === 'racing') {
        engine.pause();
        showScreen('pause');
      } else if (ph === 'paused') {
        showScreen('hud');
        engine.resume();
      }
    } else if (e.code === 'KeyC') {
      engine.cycleCamera();
    } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
      engine.setCameraMode(Number(e.code.replace('Digit', '')));
    } else if (e.code === 'KeyM') {
      const nextMuted = !engine.isMuted();
      engine.setMuted(nextMuted);
      el('camp-hud-sound').textContent = nextMuted ? '🔇' : '🔊';
    }
  });

  window.addEventListener('keyup', (e) => {
    if (!modeActive) return;
    if (e.code in KEY_MAP) {
      engine.setInput(KEY_MAP[e.code], false);
    }
  });

  // Mobile Touch Controls
  rootEl.querySelectorAll('[data-ctrl]').forEach((btn) => {
    const ctrl = btn.dataset.ctrl;
    const press = (e) => {
      e.preventDefault();
      btn.classList.add('is-pressed');
      engine.setInput(ctrl, true);
    };
    const release = (e) => {
      e.preventDefault();
      btn.classList.remove('is-pressed');
      engine.setInput(ctrl, false);
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  });

  // URL parameter shortcuts (?mode=campaign&level=N&autostart=1&screen=levels|maps|garage)
  const params = new URLSearchParams(window.location.search);
  const wantCampaign = params.get('mode') === 'campaign';
  if (wantCampaign) {
    enterCampaignHome();
    const reqScreen = params.get('screen');
    const reqLvl = Number(params.get('level') || 0);
    if (reqScreen === 'levels') {
      renderLevelsGrid();
      showScreen('levels');
    } else if (reqScreen === 'maps') {
      renderMapsGrid();
      showScreen('maps');
    } else if (reqScreen === 'garage') {
      renderGarageGrid();
      showScreen('garage');
    } else if (reqLvl >= 1 && params.get('autostart') === '1') {
      startRace(Math.min(LEVELS.length, reqLvl), params.get('map') || null);
    } else if (reqLvl >= 1) {
      engine.previewLevel(Math.min(LEVELS.length, reqLvl), params.get('map') || null, progress.selectedCarId);
    }
  }

  return {
    openCampaign: enterCampaignHome,
    openLevels() {
      enterCampaignHome();
      renderLevelsGrid();
      showScreen('levels');
    },
    openMaps() {
      enterCampaignHome();
      renderMapsGrid();
      showScreen('maps');
    },
    openGarage() {
      enterCampaignHome();
      renderGarageGrid();
      showScreen('garage');
    },
    openClassic: enterClassicCircuit,
  };
}
