import type { StanceId } from '../types.ts';

export interface InputState {
  moveX: number; // -1 left .. +1 right
  moveY: number; // -1 back .. +1 forward
  sprint: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  attackPressed: boolean;
  specialPressed: boolean;
  stanceSelect: StanceId | null;
}

/**
 * Dual-mode input manager supporting Desktop (WASD + Mouse PointerLock + Scroll + 1-4)
 * and Mobile Touch (virtual floating joystick w/ auto-sprint, look drag zone, action cluster).
 */
export class InputManager {
  public touchMode: boolean;
  private keys = new Set<string>();
  private lookDX = 0;
  private lookDY = 0;
  private queuedJump = false;
  private queuedDash = false;
  private queuedAttack = false;
  private queuedSpecial = false;
  private queuedStance: StanceId | null = null;
  private jumpHeldKey = false;
  private jumpHeldTouch = false;
  private stanceIndex: StanceId = 0;

  // Virtual joystick state
  private joyX = 0;
  private joyY = 0;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyMaxRadius = 48;

  // Look drag state
  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;

  private joyBaseEl: HTMLElement | null = null;
  private joyKnobEl: HTMLElement | null = null;
  private canvas: HTMLCanvasElement;
  private onUnlockAudio: () => void;
  private onTouchModeChange?: (isTouch: boolean) => void;
  private isPlaying = () => false;

  constructor(
    canvas: HTMLCanvasElement,
    onUnlockAudio: () => void,
    onTouchModeChange?: (isTouch: boolean) => void,
  ) {
    this.canvas = canvas;
    this.onUnlockAudio = onUnlockAudio;
    this.onTouchModeChange = onTouchModeChange;
    this.touchMode = this.detectTouchDevice();
    this.applyTouchClass();
    this.bindDesktopEvents();
  }

  private detectTouchDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
    );
  }

  public setPlayingChecker(fn: () => boolean): void {
    this.isPlaying = fn;
  }

  public setCurrentStance(s: StanceId): void {
    this.stanceIndex = s;
  }

  public setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
    this.applyTouchClass();
    if (enabled && document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    this.onTouchModeChange?.(enabled);
  }

  public toggleTouchMode(): boolean {
    this.setTouchMode(!this.touchMode);
    return this.touchMode;
  }

  private applyTouchClass(): void {
    document.body.classList.toggle('touch-mode', this.touchMode);
  }

  public bindTouchElements(els: {
    joyZone: HTMLElement;
    joyBase: HTMLElement;
    joyKnob: HTMLElement;
    lookZone: HTMLElement;
    attackBtn: HTMLElement;
    specialBtn: HTMLElement;
    jumpBtn: HTMLElement;
    dashBtn: HTMLElement;
  }): void {
    this.joyBaseEl = els.joyBase;
    this.joyKnobEl = els.joyKnob;

    // Floating virtual joystick
    els.joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onUnlockAudio();
      if (this.joyPointerId !== null) return;
      this.joyPointerId = e.pointerId;
      els.joyZone.setPointerCapture?.(e.pointerId);
      this.joyOriginX = e.clientX;
      this.joyOriginY = e.clientY;
      els.joyBase.style.left = `${e.clientX}px`;
      els.joyBase.style.top = `${e.clientY}px`;
      els.joyBase.style.bottom = 'auto';
      els.joyBase.classList.add('active');
      this.updateJoystick(e.clientX, e.clientY);
    });

    const moveJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    };
    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyX = 0;
      this.joyY = 0;
      els.joyBase.classList.remove('active', 'sprinting');
      if (this.joyKnobEl) {
        this.joyKnobEl.style.transform = 'translate(-50%, -50%)';
      }
      // Return joystick to resting corner subtly
      els.joyBase.style.left = '';
      els.joyBase.style.top = '';
      els.joyBase.style.bottom = '';
    };
    els.joyZone.addEventListener('pointermove', moveJoy);
    els.joyZone.addEventListener('pointerup', endJoy);
    els.joyZone.addEventListener('pointercancel', endJoy);

    // Right-side look drag zone
    els.lookZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onUnlockAudio();
      if (this.lookPointerId !== null) return;
      this.lookPointerId = e.pointerId;
      els.lookZone.setPointerCapture?.(e.pointerId);
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    });
    const moveLook = (e: PointerEvent) => {
      if (e.pointerId !== this.lookPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.lastLookX;
      const dy = e.clientY - this.lastLookY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      this.lookDX += dx * 1.9;
      this.lookDY += dy * 1.5;
    };
    const endLook = (e: PointerEvent) => {
      if (e.pointerId !== this.lookPointerId) return;
      this.lookPointerId = null;
    };
    els.lookZone.addEventListener('pointermove', moveLook);
    els.lookZone.addEventListener('pointerup', endLook);
    els.lookZone.addEventListener('pointercancel', endLook);

    // Action buttons
    const wireBtn = (
      btn: HTMLElement,
      onDown: () => void,
      onUp?: () => void,
    ) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onUnlockAudio();
        btn.classList.add('pressed');
        onDown();
      });
      const release = () => {
        btn.classList.remove('pressed');
        onUp?.();
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    };

    wireBtn(els.attackBtn, () => {
      this.queuedAttack = true;
    });
    wireBtn(els.specialBtn, () => {
      this.queuedSpecial = true;
    });
    wireBtn(
      els.jumpBtn,
      () => {
        this.queuedJump = true;
        this.jumpHeldTouch = true;
      },
      () => {
        this.jumpHeldTouch = false;
      },
    );
    wireBtn(els.dashBtn, () => {
      this.queuedDash = true;
    });
  }

  private updateJoystick(cx: number, cy: number): void {
    const rawX = cx - this.joyOriginX;
    const rawY = cy - this.joyOriginY;
    const dist = Math.hypot(rawX, rawY);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const nx = dist > 0.001 ? rawX / dist : 0;
    const ny = dist > 0.001 ? rawY / dist : 0;
    const norm = clamped / this.joyMaxRadius;
    this.joyX = nx * norm;
    this.joyY = -ny * norm;

    if (this.joyKnobEl) {
      this.joyKnobEl.style.transform = `translate(calc(-50% + ${nx * clamped}px), calc(-50% + ${ny * clamped}px))`;
    }
    this.joyBaseEl?.classList.toggle('sprinting', norm > 0.78);
  }

  public triggerStance(s: StanceId): void {
    this.onUnlockAudio();
    this.queuedStance = s;
  }

  private bindDesktopEvents(): void {
    window.addEventListener('keydown', (e) => {
      this.onUnlockAudio();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (e.code === 'Space') {
          this.queuedJump = true;
          this.jumpHeldKey = true;
        } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') {
          this.queuedDash = true;
        } else if (e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'KeyF') {
          this.queuedSpecial = true;
        } else if (e.code === 'KeyJ') {
          this.queuedAttack = true;
        } else if (e.code === 'Digit1') {
          this.queuedStance = 0;
        } else if (e.code === 'Digit2') {
          this.queuedStance = 1;
        } else if (e.code === 'Digit3') {
          this.queuedStance = 2;
        } else if (e.code === 'Digit4') {
          this.queuedStance = 3;
        }
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') {
        this.jumpHeldKey = false;
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.jumpHeldKey = false;
    });

    // Mouse pointer lock + look + combat on desktop
    this.canvas.addEventListener('pointerdown', (e) => {
      this.onUnlockAudio();
      if (this.touchMode || !this.isPlaying()) return;
      if (e.target !== this.canvas) return;
      if (document.pointerLockElement !== this.canvas && e.pointerType === 'mouse') {
        this.canvas.requestPointerLock?.();
      }
      if (e.button === 0) {
        this.queuedAttack = true;
      } else if (e.button === 2) {
        this.queuedSpecial = true;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (this.touchMode || !this.isPlaying()) return;
      if (document.pointerLockElement === this.canvas) {
        // Guard against browser pointer-lock entry spikes
        const dx = Math.max(-110, Math.min(110, e.movementX));
        const dy = Math.max(-110, Math.min(110, e.movementY));
        this.lookDX += dx;
        this.lookDY += dy;
      }
    });

    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.isPlaying()) return;
        const dir = e.deltaY > 0 ? 1 : -1;
        const next = ((this.stanceIndex + dir + 4) % 4) as StanceId;
        this.queuedStance = next;
      },
      { passive: true },
    );
  }

  public consume(): InputState {
    let moveX = this.joyX;
    let moveY = this.joyY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;

    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const sprint =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      Math.hypot(this.joyX, this.joyY) > 0.78;

    const state: InputState = {
      moveX,
      moveY,
      sprint,
      lookDeltaX: this.lookDX,
      lookDeltaY: this.lookDY,
      jumpPressed: this.queuedJump,
      jumpHeld: this.jumpHeldKey || this.jumpHeldTouch,
      dashPressed: this.queuedDash,
      attackPressed: this.queuedAttack,
      specialPressed: this.queuedSpecial,
      stanceSelect: this.queuedStance,
    };

    this.lookDX = 0;
    this.lookDY = 0;
    this.queuedJump = false;
    this.queuedDash = false;
    this.queuedAttack = false;
    this.queuedSpecial = false;
    this.queuedStance = null;
    return state;
  }
}
