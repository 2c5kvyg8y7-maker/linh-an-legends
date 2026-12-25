import { STANCES, type HudSnapshot, type StanceId } from '../types.ts';

export interface HudCallbacks {
  onPlay: () => void;
  onRestart: () => void;
  onSelectStance: (stance: StanceId) => void;
  onToggleTouch: () => void;
  onToggleMute: () => void;
}

export class GameHud {
  private readonly root: HTMLElement;
  private readonly speedLinesEl: HTMLElement;
  private readonly damageVigEl: HTMLElement;
  private readonly cb: HudCallbacks;

  private crestEl!: HTMLElement;
  private stanceNameEl!: HTMLElement;
  private stanceWeaponEl!: HTMLElement;
  private hpFillEl!: HTMLElement;
  private tierNameEl!: HTMLElement;
  private tierSubEl!: HTMLElement;
  private bossHudEl!: HTMLElement;
  private bossNameEl!: HTMLElement;
  private bossFillEl!: HTMLElement;
  private flowBoxEl!: HTMLElement;
  private flowCountEl!: HTMLElement;
  private flowRankEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private grappleEl!: HTMLElement;
  private touchToggleBtn!: HTMLElement;
  private muteBtn!: HTMLElement;
  private specialCdEl!: HTMLElement;
  private stanceSlotEls: HTMLElement[] = [];

  private titleOverlay!: HTMLElement;
  private loadingText!: HTMLElement;
  private playBtn!: HTMLButtonElement;
  private endOverlay!: HTMLElement;
  private endTitle!: HTMLElement;
  private endSub!: HTMLElement;
  private endStats!: HTMLElement;

  public touchElements!: {
    joyZone: HTMLElement;
    joyBase: HTMLElement;
    joyKnob: HTMLElement;
    lookZone: HTMLElement;
    attackBtn: HTMLElement;
    specialBtn: HTMLElement;
    jumpBtn: HTMLElement;
    dashBtn: HTMLElement;
  };

  constructor(root: HTMLElement, cb: HudCallbacks) {
    this.root = root;
    this.cb = cb;
    this.speedLinesEl = document.getElementById('speed-lines')!;
    this.damageVigEl = document.getElementById('damage-vignette')!;
    this.render();
  }

  private render(): void {
    const slotsHtml = STANCES.map(
      (s) => `
        <button class="stance-slot" data-stance="${s.id}" style="--slot-color:${s.color}" aria-label="${s.name}">
          <span class="key">${s.key}</span>
          <span class="icon">${s.icon}</span>
          <span class="label">${s.shortName}</span>
        </button>
      `,
    ).join('');

    this.root.innerHTML = `
      <div class="crosshair" aria-hidden="true"></div>
      <div class="grapple-reticle" id="grapple-reticle" aria-hidden="true"></div>

      <div class="hud-top">
        <div class="hud-player">
          <div class="stance-badge">
            <div class="stance-crest" id="stance-crest">🎋</div>
            <div class="stance-text">
              <div class="stance-name" id="stance-name">Thanh Giong</div>
              <div class="stance-weapon" id="stance-weapon">Ivory Bamboo</div>
            </div>
          </div>
          <div class="hp-bar-wrap"><div class="hp-bar-fill" id="hp-fill"></div></div>
          <div class="tier-chip">
            <span id="tier-name">Lower Village</span>
            <span class="sub" id="tier-sub">Foes: 0</span>
          </div>
        </div>

        <div class="hud-right">
          <div class="hud-actions">
            <button class="icon-btn" id="btn-touch-toggle" title="Toggle Touch/Desktop">Mode</button>
            <button class="icon-btn" id="btn-mute" title="Toggle Sound">SFX ON</button>
            <button class="icon-btn" id="btn-restart" title="Instant Restart">↻ Reset</button>
          </div>
          <div class="flow-box" id="flow-box">
            <div class="flow-count" id="flow-count">0x</div>
            <div class="flow-rank" id="flow-rank">FLOW</div>
          </div>
        </div>
      </div>

      <div class="boss-hud" id="boss-hud">
        <div class="boss-name" id="boss-name">CHAN TINH SOVEREIGN</div>
        <div class="boss-bar-wrap"><div class="boss-bar-fill" id="boss-fill"></div></div>
      </div>

      <div class="toast-banner" id="toast-banner"></div>

      <div class="desktop-hint">
        WASD Move · Shift Dash · Space Jump/Wall-Run · LMB Attack · RMB/E Special · 1-4 / Scroll Stance
      </div>

      <div class="stance-bar" id="stance-bar">${slotsHtml}</div>

      <!-- Mobile Touch Controls -->
      <div class="touch-ui" id="touch-ui">
        <div class="joy-zone" id="joy-zone"></div>
        <div class="look-zone" id="look-zone"></div>
        <div class="joy-base" id="joy-base">
          <div class="joy-sprint-ring"></div>
          <div class="joy-knob" id="joy-knob"></div>
        </div>
        <div class="action-cluster">
          <button class="t-btn t-btn-dash" id="t-btn-dash" aria-label="Dash or Slide">
            <span class="ico">💨</span>
            <span class="lbl">Dash</span>
          </button>
          <button class="t-btn t-btn-attack" id="t-btn-attack" aria-label="Attack">
            <span class="ico">⚔️</span>
            <span class="lbl">Attack</span>
          </button>
          <button class="t-btn t-btn-special" id="t-btn-special" aria-label="Special">
            <span class="ico">✨</span>
            <span class="lbl">Skill</span>
            <div class="cooldown-ring" id="special-cd"></div>
          </button>
          <button class="t-btn t-btn-jump" id="t-btn-jump" aria-label="Jump">
            <span class="ico">⬆️</span>
            <span class="lbl">Jump</span>
          </button>
        </div>
      </div>

      <!-- Rotate prompt for portrait mobile -->
      <div class="rotate-prompt" id="rotate-prompt">
        <div class="rotate-icon">📱</div>
        <div class="hero-subtitle">Landscape Recommended</div>
        <div style="font-size:13px;opacity:0.8;max-width:280px;">Rotate your phone for the widest view and thumb controls.</div>
        <button class="icon-btn" id="btn-dismiss-rotate">Play in Portrait</button>
      </div>

      <!-- Title Overlay -->
      <div class="overlay" id="title-overlay">
        <h1 class="hero-title">LINH AN</h1>
        <p class="hero-subtitle">Legends of Dai Viet</p>
        <div class="stance-preview-row">
          <span class="stance-pill"><strong>1</strong> Thanh Giong · Vault</span>
          <span class="stance-pill"><strong>2</strong> An Duong Vuong · Grapple</span>
          <span class="stance-pill"><strong>3</strong> Son Tinh · Pillar</span>
          <span class="stance-pill"><strong>4</strong> Tran Hung Dao · Blink</span>
        </div>
        <button class="cta-btn" id="btn-play" disabled>Loading...</button>
        <div class="loading-line" id="loading-text">Summoning Dai Viet assets...</div>
      </div>

      <!-- Victory / Defeat Overlay -->
      <div class="overlay hidden" id="end-overlay">
        <h1 class="hero-title" id="end-title">VICTORY</h1>
        <p class="hero-subtitle" id="end-sub">Mount Tan Vien is Saved</p>
        <div class="stats-row" id="end-stats"></div>
        <button class="cta-btn" id="btn-play-again">Play Again</button>
      </div>
    `;

    this.crestEl = document.getElementById('stance-crest')!;
    this.stanceNameEl = document.getElementById('stance-name')!;
    this.stanceWeaponEl = document.getElementById('stance-weapon')!;
    this.hpFillEl = document.getElementById('hp-fill')!;
    this.tierNameEl = document.getElementById('tier-name')!;
    this.tierSubEl = document.getElementById('tier-sub')!;
    this.bossHudEl = document.getElementById('boss-hud')!;
    this.bossNameEl = document.getElementById('boss-name')!;
    this.bossFillEl = document.getElementById('boss-fill')!;
    this.flowBoxEl = document.getElementById('flow-box')!;
    this.flowCountEl = document.getElementById('flow-count')!;
    this.flowRankEl = document.getElementById('flow-rank')!;
    this.toastEl = document.getElementById('toast-banner')!;
    this.grappleEl = document.getElementById('grapple-reticle')!;
    this.touchToggleBtn = document.getElementById('btn-touch-toggle')!;
    this.muteBtn = document.getElementById('btn-mute')!;
    this.specialCdEl = document.getElementById('special-cd')!;
    this.stanceSlotEls = Array.from(this.root.querySelectorAll('.stance-slot'));

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.loadingText = document.getElementById('loading-text')!;
    this.playBtn = document.getElementById('btn-play') as HTMLButtonElement;
    this.endOverlay = document.getElementById('end-overlay')!;
    this.endTitle = document.getElementById('end-title')!;
    this.endSub = document.getElementById('end-sub')!;
    this.endStats = document.getElementById('end-stats')!;

    this.touchElements = {
      joyZone: document.getElementById('joy-zone')!,
      joyBase: document.getElementById('joy-base')!,
      joyKnob: document.getElementById('joy-knob')!,
      lookZone: document.getElementById('look-zone')!,
      attackBtn: document.getElementById('t-btn-attack')!,
      specialBtn: document.getElementById('t-btn-special')!,
      jumpBtn: document.getElementById('t-btn-jump')!,
      dashBtn: document.getElementById('t-btn-dash')!,
    };

    // Wire events
    this.playBtn.addEventListener('click', () => this.cb.onPlay());
    document.getElementById('btn-play-again')?.addEventListener('click', () => this.cb.onRestart());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.cb.onRestart());
    this.touchToggleBtn.addEventListener('click', () => this.cb.onToggleTouch());
    this.muteBtn.addEventListener('click', () => this.cb.onToggleMute());
    document.getElementById('btn-dismiss-rotate')?.addEventListener('click', () => {
      document.body.classList.add('dismiss-rotate');
    });

    this.stanceSlotEls.forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = Number(el.dataset.stance) as StanceId;
        this.cb.onSelectStance(id);
      });
    });
  }

  public setLoadingProgress(label: string, pct: number): void {
    this.loadingText.textContent = `${label} · ${Math.round(pct * 100)}%`;
  }

  public setReady(loaded: number, fallbacks: number): void {
    this.playBtn.disabled = false;
    this.playBtn.textContent = 'Enter Battle';
    this.loadingText.textContent =
      fallbacks > 0
        ? `Ready (${loaded} CC0 assets loaded, ${fallbacks} procedural)`
        : `Ready · ${loaded} CC0 3D models & PBR textures loaded`;
  }

  public updateEffects(speedLines: number, damageFlash: number): void {
    this.speedLinesEl.style.opacity = String(Math.min(1, speedLines));
    this.damageVigEl.style.opacity = String(Math.min(1, damageFlash));
  }

  public update(snap: HudSnapshot): void {
    const stance = STANCES[snap.stance];
    this.crestEl.textContent = stance.icon;
    this.crestEl.style.background = stance.color;
    this.stanceNameEl.textContent = stance.name;
    this.stanceWeaponEl.textContent = `${stance.weapon} · ${stance.specialName}`;
    this.hpFillEl.style.width = `${Math.max(0, (snap.hp / snap.maxHp) * 100)}%`;
    this.tierNameEl.textContent = snap.tierName;
    this.tierSubEl.textContent = snap.tierSub;

    this.stanceSlotEls.forEach((el, idx) => {
      el.classList.toggle('active', idx === snap.stance);
    });

    // Touch / Mute icons
    this.touchToggleBtn.textContent = snap.touchMode ? 'Touch' : 'Keys';
    this.touchToggleBtn.classList.toggle('active', snap.touchMode);
    this.muteBtn.textContent = snap.muted ? 'MUTED' : 'SFX ON';

    // Special cooldown ring on mobile
    if (snap.specialCooldownRatio > 0.01) {
      this.specialCdEl.style.display = 'grid';
      this.specialCdEl.textContent = snap.specialCooldownSec.toFixed(1);
    } else {
      this.specialCdEl.style.display = 'none';
    }

    // Flow combo
    if (snap.combo >= 2) {
      this.flowBoxEl.classList.add('visible');
      this.flowCountEl.textContent = `${snap.combo}x`;
      this.flowRankEl.textContent = snap.comboRank;
    } else {
      this.flowBoxEl.classList.remove('visible');
    }

    // Boss bar
    if (snap.bossActive) {
      this.bossHudEl.style.display = 'flex';
      this.bossNameEl.textContent = snap.bossName;
      this.bossFillEl.style.width = `${Math.max(0, (snap.bossHp / snap.bossMaxHp) * 100)}%`;
    } else {
      this.bossHudEl.style.display = 'none';
    }

    // Grapple lock indicator
    if (snap.grappleScreenPos) {
      this.grappleEl.style.display = 'block';
      this.grappleEl.style.left = `${snap.grappleScreenPos.x}px`;
      this.grappleEl.style.top = `${snap.grappleScreenPos.y}px`;
    } else {
      this.grappleEl.style.display = 'none';
    }

    // Toast
    if (snap.toast) {
      this.toastEl.textContent = snap.toast;
      this.toastEl.classList.add('show');
    } else {
      this.toastEl.classList.remove('show');
    }

    // Overlays
    this.titleOverlay.classList.toggle('hidden', snap.mode !== 'loading' && snap.mode !== 'title');
    if (snap.mode === 'victory' || snap.mode === 'defeat') {
      this.endOverlay.classList.remove('hidden');
      this.endTitle.textContent = snap.mode === 'victory' ? 'VICTORY' : 'FALLEN';
      this.endSub.textContent =
        snap.mode === 'victory'
          ? 'The Legend of Dai Viet Lives On'
          : 'Rise Again, Spirit Warrior';
      this.endStats.innerHTML = `
        <div class="stat-item"><span class="val">${snap.score}</span><span class="lbl">Score</span></div>
        <div class="stat-item"><span class="val">${snap.bestCombo}x</span><span class="lbl">Best Flow</span></div>
        <div class="stat-item"><span class="val">${snap.drumsStruck}</span><span class="lbl">Drums</span></div>
      `;
    } else {
      this.endOverlay.classList.add('hidden');
    }
  }
}
