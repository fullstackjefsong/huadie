import Phaser from 'phaser';
import { sound, type Mood } from '../audio/sound';
import {
  BODY, BUG_TIME, B_SPEED, FREE, FREE_BLOSSOMS, INPUT_LAG, JUMP, KINDS, LEGS, STATIONS, UPDATE,
  baseCharge, bugOf, buildCourse, fall, flipPoint, overlapsX, timeToApex,
  type Body, type Bug, type KindId, type Leg, type Run,
} from '../game/life';
import { i18n, type Key } from '../i18n';
import { InkButterfly } from '../render/butterfly';
import { STILL, drawBaby, drawCrouch, drawFigure, type FigureId, type Pose } from '../render/figure';
import { airCentre, drawBlossom, drawCrane, drawDream, drawIcon, drawNote, glyphOffset } from '../render/icons';
import { ensureInkTextures } from '../render/paper';
import { H, INK, INK_SOFT, PAPER, SEAL, W, inkText } from '../theme';
import { ChoicePrompt } from '../ui/choice';
import { addMuteButton } from '../ui/muteButton';

// The music of each stretch of life, from the cradle to the free years.
const LEG_MOODS: Mood[] = ['infancy', 'study', 'stand', 'clear', 'mandate', 'ear', 'free'];

const PLAYER_X = 350;
const GROUND_Y = H * 0.73;
const START_DELAY = 0.9;
const CHILD_AGE = 3;
const STUMBLE_TIME = 0.7;
const NOTICE_TIME = 2;
const SQUASH_TIME = 0.14;
const CARRY_SPAN = 170;
const OUTCOME_ARM_DELAY = 700;
const AIR_JUMP_COOLDOWN = 0.12;
const T_APEX = timeToApex();
const ACTIONS = ['duck', 'jump'] as const;
type Action = typeof ACTIONS[number];
const TOUCH_KEYS = { jump: 'btnJump', duck: 'btnDuck' } as const;
const JUMP_CODES = ['ArrowUp', 'Space', 'KeyW'];
const DUCK_CODES = ['ArrowDown', 'KeyS'];

type Phase = 'road' | 'choice' | 'outcome' | 'finale';
type MoteKind = 'dust' | 'puff' | 'petal' | 'mist' | 'note' | 'splash';
interface Mote { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: MoteKind; size: number }
type OutcomeMode = 'a' | 'b' | 'arrival';
/** How a life closes: as a butterfly, quietly at seventy, or when the charge runs out. */
type Ending = 'butterfly' | 'seventy' | 'spent';
const WEAK_JUMP = 0.07;
const LIKES_PER_SECOND = 22;
const LIKES_PER_CLEAR = 70;

const SEAL_COLOR = Phaser.Display.Color.HexStringToColor(SEAL).color;
const SOFT_COLOR = Phaser.Display.Color.HexStringToColor(INK_SOFT).color;
const PAPER_COLOR = Phaser.Display.Color.HexStringToColor(PAPER).color;

export class JourneyScene extends Phaser.Scene {
  private leg = 0;
  private phase: Phase = 'road';
  private distance = 0;
  private elapsed = 0;
  /** Charge lost to stumbles at the stations' price. */
  private slips = 0;
  /** Charge lost because of the path: its constant drain, its own obstacles, and the higher price of every stumble on it. */
  private pathCost = 0;
  private likes = 0;
  private path: ('a' | 'b')[] = [];
  private readonly installed = new Set<number>();
  private lateInstalls: number[] = [];
  /** Lingering faults from the other path that self-repair cleared when a station was finally taken. */
  private latePatched = 0;
  private bugs: { type: Bug; time: number }[] = [];
  private pendingJump = -1;
  private course: Run[] = [];
  private readonly cleared = new Set<number>();
  private ending: Ending = 'butterfly';
  private restAlpha = 1;
  private gait = 0;
  private readonly body: Body = { lift: 0, velocity: 0 };
  private jumpBuffer = 0;
  private airCooldown = 0;
  private squash = 0;
  private glide = 0;
  private stumble = 0;
  private notice: { key: Key; time: number } | null = null;
  private crouchLatched = false;
  private readonly struck = new Set<number>();
  private readonly dissolving = new Map<number, number>();
  private readonly bloomed = new Map<number, number>();
  private readonly blossoms = new Map<number, number>();
  private readonly carried = new Set<number>();
  private motes: Mote[] = [];
  private outcomeMode: OutcomeMode = 'a';
  private outcomeArmedAt = Number.POSITIVE_INFINITY;

  private readonly keys = new Set<string>();
  private readonly touches = new Map<number, Action>();
  private touchMode = false;

  private choices: (ChoicePrompt | null)[] = [];
  private outcome!: Phaser.GameObjects.Container;
  private outcomeText!: Record<'title' | 'verse' | 'message' | 'detail', Phaser.GameObjects.Text>;
  private continueButton!: Phaser.GameObjects.Text;
  private restartButton!: Phaser.GameObjects.Text;
  private titleButton!: Phaser.GameObjects.Text;
  private finale!: Phaser.GameObjects.Container;
  private finaleText!: Record<'title' | 'verse' | 'charge' | 'credit' | 'restart' | 'back', Phaser.GameObjects.Text>;
  private languageButton!: Phaser.GameObjects.Text;
  private muteButton!: Phaser.GameObjects.Text;
  private ageLabel!: Phaser.GameObjects.Text;
  private ageCaption!: Phaser.GameObjects.Text;
  private chargeLabel!: Phaser.GameObjects.Text;
  private chargeTrack!: Phaser.GameObjects.Rectangle;
  private chargeFill!: Phaser.GameObjects.Rectangle;
  private bloomCount!: Phaser.GameObjects.Text;
  private softwareLabel!: Phaser.GameObjects.Text;
  private likesLabel!: Phaser.GameObjects.Text;
  private fog!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  private touchControls: Phaser.GameObjects.Text[] = [];
  private milestoneLabels: Phaser.GameObjects.Text[] = [];
  private obstacleLabels: Phaser.GameObjects.Text[] = [];
  private glyphs: (Phaser.GameObjects.Text | null)[] = [];
  private mountains!: Phaser.GameObjects.Image;
  private sky!: Phaser.GameObjects.Graphics;
  private ground!: Phaser.GameObjects.Graphics;
  private scenery!: Phaser.GameObjects.Graphics;
  private avatar!: Phaser.GameObjects.Graphics;
  private fx!: Phaser.GameObjects.Graphics;
  private butterfly!: InkButterfly;

  constructor() {
    super('journey');
  }

  create(): void {
    this.touchMode = this.sys.game.device.input.touch && !this.sys.game.device.os.desktop;
    ensureInkTextures(this);
    this.add.image(0, 0, 'paper').setOrigin(0);
    this.sky = this.add.graphics();
    this.mountains = this.add.image(0, 0, 'mountains').setOrigin(0).setAlpha(0.64);
    this.ground = this.add.graphics();
    this.scenery = this.add.graphics();
    this.avatar = this.add.graphics();
    this.fx = this.add.graphics().setDepth(2);
    this.fog = this.add.graphics().setDepth(4);
    this.butterfly = new InkButterfly(this, PLAYER_X, GROUND_Y - 80, 1.25).setDepth(15).setVisible(false);

    this.addHud();
    this.addOutcome();
    this.addFinale();
    this.choices = STATIONS.map((station, index) => station.a && station.b && station.prompt
      ? new ChoicePrompt(this, {
        heading: station.heading,
        verse: station.verse,
        prompt: station.prompt,
        options: [station.a, station.b],
        onChoose: (option) => this.showOutcome(index, option === 0 ? 'a' : 'b'),
      })
      : null);
    this.bindInput();
    const off = i18n.onChange(() => this.refreshText());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      off();
      sound.setBright(false);
    });

    // DEV: ?leg=N starts at leg N, and ?path=abab… chooses each earlier station (default: all stations taken).
    let first = 0;
    let plan = '';
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(location.search);
      const requested = Number(params.get('leg'));
      if (Number.isInteger(requested) && requested > 0 && requested < LEGS.length) first = requested;
      plan = params.get('path') ?? '';
    }
    this.resetLife();
    for (let i = 0; i < first; i++) this.decide(i, plan[i] === 'b' ? 'b' : 'a');
    this.startLeg(first);
  }

  // ─── layout ──────────────────────────────────────────────────────────────

  private addHud(): void {
    this.ageLabel = inkText(this, 72, 54, '', 34, INK).setOrigin(0, 0.5).setDepth(10);
    this.ageCaption = inkText(this, 74, 91, '', 16, INK_SOFT).setOrigin(0, 0.5).setDepth(10);
    this.chargeLabel = inkText(this, 74, 130, '', 15, INK_SOFT).setOrigin(0, 0.5).setDepth(10);
    this.chargeTrack = this.add.rectangle(74, 151, 110, 8, 0x8c8272, 0.2).setOrigin(0, 0.5).setDepth(10);
    this.chargeFill = this.add.rectangle(74, 151, 110, 5, SEAL_COLOR).setOrigin(0, 0.5).setDepth(10);
    this.bloomCount = inkText(this, 74, 234, '', 17, SEAL).setOrigin(0, 0.5).setDepth(10).setVisible(false);
    this.softwareLabel = inkText(this, 74, 178, '', 15, INK_SOFT).setOrigin(0, 0.5).setDepth(10).setVisible(false);
    this.likesLabel = inkText(this, 74, 206, '', 17, SEAL).setOrigin(0, 0.5).setDepth(10).setVisible(false);
    this.languageButton = inkText(this, W - 54, 46, '', 20, INK).setPadding(12, 6, 12, 6).setDepth(30);
    this.languageButton.setInteractive({ useHandCursor: true }).on('pointerdown', () => i18n.toggle());
    this.muteButton = addMuteButton(this, W - 118, 46);
    this.hint = inkText(this, W / 2, H - 48, '', 21, INK_SOFT).setAlpha(0.82).setDepth(10);
    this.touchControls = ACTIONS.map((_, index) =>
      inkText(this, [150, W - 150][index], H - 51, '', 25)
        .setPadding(27, 15, 27, 15).setBackgroundColor('#ded4c2').setVisible(false).setDepth(10),
    );
  }

  private addOutcome(): void {
    const veil = this.add.rectangle(W / 2, H / 2, W, H, PAPER_COLOR, 0.93);
    this.outcomeText = {
      title: inkText(this, W / 2, H * 0.2, '', 44, INK),
      verse: inkText(this, W / 2, H * 0.3, '', 21, INK_SOFT).setWordWrapWidth(1000, true),
      message: inkText(this, W / 2, H * 0.43, '', 24, INK_SOFT).setWordWrapWidth(960, true).setLineSpacing(8),
      detail: inkText(this, W / 2, H * 0.57, '', 19, SEAL).setWordWrapWidth(940, true).setLineSpacing(6),
    };
    this.continueButton = inkText(this, W / 2, H * 0.71, '', 23, INK).setPadding(22, 10, 22, 10).setBackgroundColor('#ded4c2');
    this.restartButton = inkText(this, W / 2 - 190, H * 0.86, '', 18, INK_SOFT).setPadding(16, 8, 16, 8);
    this.titleButton = inkText(this, W / 2 + 190, H * 0.86, '', 18, INK_SOFT).setPadding(16, 8, 16, 8);
    this.outcome = this.add.container(0, 0, [veil, ...Object.values(this.outcomeText), this.continueButton, this.restartButton, this.titleButton])
      .setAlpha(0).setVisible(false).setDepth(25);
  }

  private addFinale(): void {
    const veil = this.add.rectangle(W / 2, H / 2, W, H, PAPER_COLOR, 0.8);
    this.finaleText = {
      title: inkText(this, W / 2, H * 0.15, '', 42, INK),
      verse: inkText(this, W / 2, H * 0.3, '', 22, INK_SOFT).setWordWrapWidth(900, true).setLineSpacing(10),
      charge: inkText(this, W / 2, H * 0.56, '', 19, SEAL).setWordWrapWidth(940, true).setLineSpacing(8),
      credit: inkText(this, W / 2, H * 0.74, '', 16, INK_SOFT).setAlpha(0.75),
      restart: inkText(this, W / 2 - 190, H * 0.84, '', 18, INK_SOFT).setPadding(16, 8, 16, 8),
      back: inkText(this, W / 2 + 190, H * 0.84, '', 18, INK_SOFT).setPadding(16, 8, 16, 8),
    };
    this.finale = this.add.container(0, 0, [veil, ...Object.values(this.finaleText)]).setAlpha(0).setVisible(false).setDepth(25);
  }

  /** Milestones, obstacle names and speech glyphs belong to one stretch of life, so they are rebuilt per leg. */
  private buildLegLabels(): void {
    [...this.milestoneLabels, ...this.obstacleLabels].forEach((label) => label.destroy());
    this.glyphs.forEach((glyph) => glyph?.destroy());
    this.milestoneLabels = this.current.marks.map(() => inkText(this, 0, GROUND_Y + 62, '', 15, INK_SOFT).setAlpha(0.7));
    this.obstacleLabels = this.course.map(() =>
      inkText(this, 0, 0, '', 15, INK_SOFT).setWordWrapWidth(230, true).setVisible(false).setDepth(3),
    );
    this.glyphs = this.course.map(({ kind }) => KINDS[kind].glyph
      ? inkText(this, 0, 0, '', 18, kind === 'likes' ? SEAL : INK).setVisible(false).setDepth(3)
      : null);
  }

  private refreshText(): void {
    this.languageButton.setText(i18n.t('langToggle'));
    this.touchControls.forEach((label, index) => label.setText(i18n.t(TOUCH_KEYS[ACTIONS[index]])));
    this.milestoneLabels.forEach((label, index) => label.setText(i18n.t(this.current.marks[index].key)));
    this.obstacleLabels.forEach((label, index) => label.setText(i18n.t(KINDS[this.course[index].kind].label)));
    this.glyphs.forEach((glyph, index) => {
      const text = KINDS[this.course[index].kind].glyph;
      if (glyph && text) glyph.setText(text[i18n.lang]);
    });
    this.choices.forEach((choice) => choice?.refreshText());
    this.refreshOutcome();
    this.refreshFinale();
    this.updateHud();
    this.refreshHint();
  }

  // ─── state ───────────────────────────────────────────────────────────────

  private get current(): Leg {
    return LEGS[this.leg];
  }

  private get age(): number {
    const { from, to, travel } = this.current;
    return from + Math.min(this.distance / travel, 1) * (to - from);
  }

  private get standing(): boolean {
    return this.leg > 0 || this.age >= CHILD_AGE;
  }

  private get free(): boolean {
    return this.current.free;
  }

  private get ducking(): boolean {
    return this.standing && !this.free && this.body.lift === 0 && (this.held('duck', DUCK_CODES) || this.crouchLatched);
  }

  private get charge(): number {
    return Math.max(0, Math.floor(this.rawCharge));
  }

  private get rawCharge(): number {
    return baseCharge(this.leg, Math.floor(this.age)) - this.slips - this.pathCost;
  }

  /** This stretch of life follows a declined station. */
  private get onB(): boolean {
    return this.leg > 0 && this.path[this.leg - 1] === 'b';
  }

  private get speed(): number {
    return this.current.speed * (this.onB ? B_SPEED : 1);
  }

  private has(update: number): boolean {
    return this.installed.has(update);
  }

  private bugCount(type: Bug): number {
    return this.bugs.filter((bug) => bug.type === type).length;
  }

  private held(action: Action, codes: string[]): boolean {
    return codes.some((code) => this.keys.has(code)) || [...this.touches.values()].includes(action);
  }

  /** Illusions stop mattering with Clarity 3.0 (不惑); words stop mattering with Attuned Ear 5.0 (耳顺). */
  private passes(kind: KindId): boolean {
    const tag = KINDS[kind].tag;
    if (tag === 'illusion') return this.has(UPDATE.clear);
    if (tag === 'words') return this.has(UPDATE.ear);
    return false;
  }

  private underBranch(position: number): boolean {
    return this.course.some(({ kind, x, mirage }) => KINDS[kind].air && !mirage && !this.passes(kind) && overlapsX(position, x, KINDS[kind].width));
  }

  private screenX(worldX: number): number {
    return PLAYER_X + worldX - this.distance;
  }

  /** How far through the final leg the traveler has turned into a butterfly, 0..1. */
  private get morph(): number {
    if (!this.free) return 0;
    return Phaser.Math.Clamp((this.distance / this.current.travel - FREE.morphStart) / FREE.morphSpan, 0, 1);
  }

  private resetMotion(): void {
    this.keys.clear();
    this.touches.clear();
    this.body.lift = 0;
    this.body.velocity = 0;
    this.jumpBuffer = 0;
    this.airCooldown = 0;
    this.squash = 0;
    this.glide = 0;
    this.stumble = 0;
    this.notice = null;
    this.crouchLatched = false;
    this.pendingJump = -1;
  }

  /** A new life: fresh hardware, no updates, no choices yet. */
  private resetLife(): void {
    this.slips = 0;
    this.pathCost = 0;
    this.likes = 0;
    this.path = [];
    this.installed.clear();
    this.lateInstalls = [];
    this.latePatched = 0;
    this.bugs = [];
  }

  /** Taking a station installs its update, and any update skipped at an earlier station, late. */
  private decide(station: number, choice: 'a' | 'b'): void {
    this.path[station] = choice;
    this.lateInstalls = [];
    this.latePatched = 0;
    if (choice === 'b') return;
    this.latePatched = this.bugs.filter((bug) => bug.time === Infinity).length;
    for (let i = 0; i <= station; i++) {
      if (this.installed.has(i)) continue;
      this.installed.add(i);
      if (i < station) this.lateInstalls.push(i);
    }
  }

  /** Begins a stretch of life; charge already spent carries forward unless life starts over from birth. */
  private startLeg(leg: number): void {
    this.resetMotion();
    this.leg = leg;
    this.phase = 'road';
    this.distance = 0;
    this.elapsed = 0;
    this.gait = 0;
    if (leg === 0) this.resetLife();
    this.course = buildCourse(this.current, this.onB);
    // Unpatched faults follow the traveler down the other path; anywhere else they are cleared.
    this.bugs = leg > 0 && this.onB ? this.bugs.filter((bug) => bug.time === Infinity) : [];
    this.restAlpha = 1;
    this.struck.clear();
    this.cleared.clear();
    this.dissolving.clear();
    this.bloomed.clear();
    this.blossoms.clear();
    this.carried.clear();
    this.motes = [];
    sound.setMood(LEG_MOODS[leg] ?? 'study');
    sound.setBright(this.onB);
    this.choices.forEach((choice) => choice?.hide());
    this.hideOverlay(this.outcome);
    this.hideOverlay(this.finale);
    this.tweens.killTweensOf(this.butterfly);
    this.tweens.killTweensOf(this);
    this.butterfly.setVisible(false).setAlpha(0).setScale(1.25);
    [this.ageLabel, this.ageCaption, this.chargeLabel, this.chargeTrack, this.chargeFill, this.softwareLabel, this.likesLabel]
      .forEach((item) => item.setAlpha(1));
    this.hint.setAlpha(0.82);
    this.buildLegLabels();
    this.refreshText();
    this.drawWorld(0);
    this.cameras.main.fadeIn(900, 239, 232, 218);
  }

  private hideOverlay(container: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(container);
    container.setAlpha(0).setVisible(false);
  }

  // ─── input ───────────────────────────────────────────────────────────────

  private bindInput(): void {
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.code === 'KeyL' && !event.repeat) {
        i18n.toggle();
        return;
      }
      if (event.code === 'Escape') {
        this.scene.start('title');
        return;
      }
      if (this.phase !== 'road') {
        if (event.repeat) return;
        if (this.phase === 'choice') {
          this.choices[this.leg]?.handleKey(event.code);
          return;
        }
        if (event.code === 'KeyR' && this.outcomeOrFinaleReady()) this.startLeg(0);
        else if ((event.code === 'Enter' || event.code === 'NumpadEnter') && this.phase === 'outcome') this.outcomeContinue();
        return;
      }
      this.keys.add(event.code);
      if (!event.repeat && JUMP_CODES.includes(event.code)) this.requestJump();
    });
    this.input.keyboard?.on('keyup', (event: KeyboardEvent) => this.keys.delete(event.code));
    this.input.keyboard?.addCapture(['UP', 'DOWN', 'LEFT', 'RIGHT', 'SPACE']);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.includes(this.languageButton) || over.includes(this.muteButton)) return;
      const hit = (text: Phaser.GameObjects.Text) => text.visible && text.getBounds().contains(pointer.x, pointer.y);
      if (this.phase === 'outcome') {
        if (hit(this.continueButton)) this.outcomeContinue();
        else if (hit(this.restartButton) && this.outcomeOrFinaleReady()) this.startLeg(0);
        else if (hit(this.titleButton)) this.scene.start('title');
        return;
      }
      if (this.phase === 'finale') {
        if (hit(this.finaleText.restart) && this.outcomeOrFinaleReady()) this.startLeg(0);
        else if (hit(this.finaleText.back)) this.scene.start('title');
        return;
      }
      if (this.phase !== 'road') return;
      if (pointer.wasTouch && !this.touchMode) {
        this.touchMode = true;
        this.refreshHint();
      }
      if (!this.standing) return;
      const button = this.touchControls.findIndex((label) => hit(label));
      // Anywhere outside the crouch button means jump, like tapping in the original dino game.
      const action: Action = button >= 0 ? ACTIONS[button] : 'jump';
      this.touches.set(pointer.id, action);
      if (action === 'jump') this.requestJump();
    });
    const release = (pointer: Phaser.Input.Pointer) => this.touches.delete(pointer.id);
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    const clear = () => {
      this.keys.clear();
      this.touches.clear();
    };
    this.game.events.on(Phaser.Core.Events.BLUR, clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, clear));
  }

  private outcomeOrFinaleReady(): boolean {
    return this.time.now >= this.outcomeArmedAt;
  }

  /** A press is remembered briefly, so a jump pressed just before landing still happens; a lag bug delays it. */
  private requestJump(): void {
    if (!this.standing) return;
    if (this.bugCount('lag') && !this.free) {
      if (this.pendingJump < 0) this.pendingJump = INPUT_LAG;
      return;
    }
    this.jumpBuffer = JUMP.buffer;
  }

  private tryJump(): void {
    if (this.jumpBuffer <= 0) return;
    const airborne = this.body.lift > 0 || this.body.velocity !== 0;
    if (this.free) {
      if (this.airCooldown > 0) return;
      this.jumpBuffer = 0;
      this.airCooldown = AIR_JUMP_COOLDOWN;
      if (airborne) {
        this.body.velocity = FREE.velocity;
        this.puff(PLAYER_X - 6, GROUND_Y - this.body.lift + 4, 'puff', 6);
      } else {
        this.body.velocity = JUMP.velocity;
        this.puff(PLAYER_X, GROUND_Y, 'dust', 5);
      }
      sound.jump(airborne);
      return;
    }
    if (airborne || this.crouchLatched) return;
    this.jumpBuffer = 0;
    this.body.velocity = JUMP.velocity * (1 - WEAK_JUMP * Math.min(2, this.bugCount('weak')));
    this.squash = 0;
    this.puff(PLAYER_X - 4, GROUND_Y, 'dust', 4);
    sound.jump();
  }

  // ─── simulation ──────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 100) / 1000;
    if (this.phase === 'road') {
      const snapshot = () => `${Math.floor(this.age)}:${this.charge}:${this.bugs.length}:${Math.floor(this.likes / 10)}`;
      const before = snapshot();
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 120);
        this.advance(step);
        remaining -= step;
      }
      if (snapshot() !== before) this.updateHud();
      if (this.rawCharge <= 0 && !this.free) this.endLife('spent');
      else if (this.distance >= this.current.travel) this.arrive();
      else this.refreshHint();
    }
    this.stepMotes(dt);
    this.drawWorld(time);
  }

  private advance(step: number): void {
    this.elapsed += step;
    this.stumble = Math.max(0, this.stumble - step);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - step);
    this.airCooldown = Math.max(0, this.airCooldown - step);
    this.squash = Math.max(0, this.squash - step / SQUASH_TIME);
    if (this.notice) {
      this.notice.time -= step;
      if (this.notice.time <= 0) this.notice = null;
    }
    if (this.pendingJump >= 0) {
      this.pendingJump -= step;
      if (this.pendingJump < 0) this.jumpBuffer = JUMP.buffer;
    }
    this.stepBugs(step);

    const holding = this.held('jump', JUMP_CODES);
    const diving = this.free && this.held('duck', DUCK_CODES);
    this.tryJump();
    const wasAirborne = this.body.lift > 0;
    if (fall(this.body, step, holding, this.free, diving) && wasAirborne) {
      this.squash = 1;
      this.puff(PLAYER_X, GROUND_Y, 'dust', this.free ? 3 : 5);
      sound.land(this.free);
    }
    const gliding = this.free && holding && this.body.lift > 0 && this.body.velocity <= 0 && !diving;
    this.glide = Phaser.Math.Linear(this.glide, gliding ? 1 : 0, Math.min(1, step * 8));

    if (this.elapsed < START_DELAY) return;
    const leg = this.current;
    const next = Math.min(this.distance + this.speed * step, leg.travel);
    const scroll = next - this.distance;
    if (this.onB) {
      // The path's own cost runs with time itself; no dodge reaches it. Its rewards run with time too.
      this.pathCost += (scroll / leg.travel) * (leg.to - leg.from) * leg.bDrain;
      this.likes += step * LIKES_PER_SECOND * this.leg;
    }
    this.motes.forEach((mote) => { mote.x -= scroll; });
    this.gait += scroll * 0.05;
    this.crouchLatched = !this.free && this.underBranch(next) && (this.crouchLatched || this.held('duck', DUCK_CODES));
    this.current.dreams.forEach(({ x }, index) => {
      // The chime sounds as the parents' arms begin to lift the baby.
      if (!this.carried.has(index) && next >= x - CARRY_SPAN * 0.7) {
        this.carried.add(index);
        sound.carried();
      }
    });

    if (this.free) this.touchFreeWorld(next);
    else if (this.standing) this.meetObstacles(next);
    this.distance = next;
  }

  private meetObstacles(next: number): void {
    const height = this.ducking ? BODY.duck : BODY.stand;
    this.course.forEach((run, index) => {
      const k = KINDS[run.kind];
      if (run.flips && run.kind === 'trend' && next >= flipPoint(run, this.speed, T_APEX)) {
        run.kind = 'trendAir';
        this.puff(this.screenX(run.x + k.width / 2), GROUND_Y - k.top / 2, 'mist', 5);
        this.showNotice('hintTrend');
        return;
      }
      if (!this.cleared.has(index) && next > run.x + k.width + BODY.halfWidth) {
        this.cleared.add(index);
        if (this.onB && !this.struck.has(index) && !run.mirage) this.likes += LIKES_PER_CLEAR * this.leg;
      }
      if (!overlapsX(next, run.x, k.width)) return;
      if (run.mirage) {
        // Only passing through shows it was never there.
        if (this.dissolving.has(index)) return;
        this.dissolving.set(index, 0);
        this.puff(this.screenX(run.x + k.width / 2), k.air ? airCentre(run.kind, GROUND_Y, run.x, this.time.now) : GROUND_Y - k.top / 2, 'mist', 7);
        this.showNotice('hintMirage');
        sound.dissolve();
        return;
      }
      if (this.passes(run.kind)) {
        if (this.dissolving.has(index)) return;
        this.dissolving.set(index, 0);
        const cx = this.screenX(run.x + k.width / 2);
        const cy = k.air ? airCentre(run.kind, GROUND_Y, run.x, this.time.now) : GROUND_Y - k.top / 2;
        if (k.tag === 'words') {
          this.puff(cx, cy, 'note', 4);
          this.showNotice('hintWords');
          sound.wordsToMusic();
        } else {
          this.puff(cx, cy, 'mist', 7);
          this.showNotice('hintIllusion');
          sound.dissolve();
        }
        return;
      }
      if (this.struck.has(index) || !(this.body.lift < k.top && this.body.lift + height > k.bottom)) return;
      this.struck.add(index);
      this.strike(run);
    });
  }

  /**
   * Time never stops for a stumble. It costs hardware (charge) and leaves a software bug.
   * Whatever a stumble costs beyond the stations' price, and everything the path's own obstacles cost, is booked to the path.
   */
  private strike(run: Run): void {
    const leg = this.current;
    const price = leg.stumbleCost * (this.has(UPDATE.will) ? 0.5 : 1);
    const stationPrice = this.leg > 0 ? leg.stumbleCost * 0.5 : leg.stumbleCost;
    if (run.path) {
      this.pathCost += price;
    } else {
      this.slips += Math.min(price, stationPrice);
      this.pathCost += Math.max(0, price - stationPrice);
    }
    this.stumble = STUMBLE_TIME;
    this.showNotice(run.kind === 'crisis' ? 'hintWall' : run.kind === 'tide' ? 'hintTide' : 'hintStumble');
    this.puff(PLAYER_X + 14, GROUND_Y - this.body.lift - 50, 'splash', 6);
    sound.stumble();
    if (this.leg === 0) return;
    if (this.bugs.length >= BUG_TIME.max) this.bugs.shift();
    this.bugs.push({ type: bugOf(run.kind), time: this.onB ? Infinity : BUG_TIME.patched });
    sound.glitch();
  }

  private stepBugs(step: number): void {
    if (!this.bugs.length) return;
    const before = this.bugs.length;
    this.bugs.forEach((bug) => { bug.time -= step; });
    this.bugs = this.bugs.filter((bug) => bug.time > 0);
    if (this.bugs.length < before && !this.onB && !this.notice) this.showNotice('hintPatched');
  }

  /** At seventy nothing obstructs: old burdens bloom when passed, and floating buds open at a touch. */
  private touchFreeWorld(next: number): void {
    this.course.forEach(({ kind, x }, index) => {
      const k = KINDS[kind];
      if (this.bloomed.has(index) || !overlapsX(next, x, k.width)) return;
      this.bloomed.set(index, 0);
      const cy = k.air ? airCentre(kind, GROUND_Y, x, this.time.now) : GROUND_Y - k.top / 2;
      this.puff(this.screenX(x + k.width / 2), cy, 'petal', 12);
      sound.blossom(this.bloomed.size + this.blossoms.size);
      this.updateHud();
    });
    FREE_BLOSSOMS.forEach(({ x, lift }, index) => {
      if (this.blossoms.has(index)) return;
      const bodyCentre = this.body.lift + 60;
      if (Math.abs(next - x) < 38 && Math.abs(bodyCentre - lift) < 62) {
        this.blossoms.set(index, 0);
        this.puff(this.screenX(x), GROUND_Y - lift, 'petal', 10);
        sound.blossom(this.bloomed.size + this.blossoms.size);
        this.updateHud();
      }
    });
  }

  private showNotice(key: Key): void {
    this.notice = { key, time: NOTICE_TIME };
  }

  private puff(x: number, y: number, kind: MoteKind, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 60;
      const base: Mote = { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0, max: 0.5, kind, size: 3 + Math.random() * 3 };
      if (kind === 'dust') Object.assign(base, { vx: -30 - Math.random() * 70, vy: -10 - Math.random() * 30, max: 0.45 });
      if (kind === 'puff') Object.assign(base, { vx: -40 + Math.random() * 30, vy: 10 + Math.random() * 30, max: 0.7, size: 6 + Math.random() * 6 });
      if (kind === 'petal') Object.assign(base, { vx: (Math.random() - 0.3) * 160, vy: -60 - Math.random() * 120, max: 1.6 + Math.random() * 0.8 });
      if (kind === 'mist') Object.assign(base, { vy: -10 - Math.random() * 25, max: 0.9, size: 8 + Math.random() * 10 });
      if (kind === 'note') Object.assign(base, { x: x + (i - 1.5) * 16, vx: 10 + Math.random() * 20, vy: -45 - Math.random() * 30, max: 1.6 });
      if (kind === 'splash') Object.assign(base, { max: 0.4, size: 2 + Math.random() * 2.5 });
      this.motes.push(base);
    }
  }

  private stepMotes(dt: number): void {
    this.motes = this.motes.filter((mote) => {
      mote.life += dt;
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      if (mote.kind === 'petal') {
        mote.vy += 90 * dt;
        mote.vx *= 1 - dt * 0.8;
      }
      if (mote.kind === 'note') mote.x += Math.sin(mote.life * 6) * 0.6;
      return mote.life < mote.max;
    });
    this.dissolving.forEach((t, index) => this.dissolving.set(index, t + dt));
    this.bloomed.forEach((t, index) => this.bloomed.set(index, t + dt));
    this.blossoms.forEach((t, index) => this.blossoms.set(index, t + dt));
  }

  // ─── stations ────────────────────────────────────────────────────────────

  private arrive(): void {
    this.resetMotion();
    this.hint.setAlpha(0);
    this.touchControls.forEach((label) => label.setVisible(false));
    sound.setBright(false);
    if (this.free) {
      this.endLife('butterfly');
      return;
    }
    if (this.leg === LEGS.length - 2 && !this.has(UPDATE.ear)) {
      this.endLife('seventy');
      return;
    }
    sound.station();
    sound.setMood('choice');
    const choice = this.choices[this.leg];
    if (choice) {
      this.phase = 'choice';
      choice.show();
    } else {
      this.showOutcome(this.leg, 'arrival');
    }
  }

  private showOutcome(station: number, mode: OutcomeMode): void {
    if (station !== this.leg) return;
    if (mode !== 'arrival') this.decide(station, mode);
    this.phase = 'outcome';
    this.outcomeMode = mode;
    this.choices[station]?.hide();
    if (mode === 'b') sound.otherPath();
    else sound.update();
    this.refreshOutcome();
    this.outcomeArmedAt = this.time.now + OUTCOME_ARM_DELAY;
    this.outcome.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.outcome, alpha: 1, duration: 1100, ease: 'Sine.easeOut' });
  }

  private refreshOutcome(): void {
    if (!this.outcomeText) return;
    const station = STATIONS[this.leg];
    if (!station) return;
    const mode = this.outcomeMode;
    const path = mode === 'b' ? station.b : station.a;
    const t = this.outcomeText;
    if (mode === 'arrival' && station.arrival) {
      t.title.setText(i18n.t(station.heading));
      t.verse.setText(i18n.t(station.verse));
      t.message.setText(i18n.t(station.arrival.outcome));
      t.detail.setText(i18n.t(station.update));
      this.continueButton.setText(i18n.t(station.arrival.go));
    } else if (path) {
      t.title.setText(i18n.t(path.title));
      t.verse.setText('');
      t.message.setText(i18n.t(path.outcome));
      let detail = i18n.t(mode === 'a' ? station.update : 'pathNoUpdate');
      if (mode === 'a' && this.lateInstalls.length) {
        const list = this.lateInstalls.map((i) => i18n.t(`u${i}` as Key)).join(' · ');
        detail += `\n${i18n.t('lateInstall').replace('{list}', list)}`;
      }
      if (mode === 'a' && this.latePatched) detail += `\n${i18n.t('latePatched').replace('{n}', String(this.latePatched))}`;
      t.detail.setText(detail);
      this.continueButton.setText(i18n.t('stationContinue'));
    }
    this.restartButton.setText(i18n.t('restart'));
    this.titleButton.setText(i18n.t('toTitle'));
  }

  /** Either choice walks on; the road ahead is what differs. */
  private outcomeContinue(): void {
    if (this.time.now < this.outcomeArmedAt) return;
    if (this.leg + 1 < LEGS.length) this.startLeg(this.leg + 1);
  }

  private endLife(ending: Ending): void {
    this.resetMotion();
    this.phase = 'finale';
    this.ending = ending;
    this.hint.setAlpha(0);
    this.touchControls.forEach((label) => label.setVisible(false));
    this.tweens.add({
      targets: [this.ageLabel, this.ageCaption, this.chargeLabel, this.chargeTrack, this.chargeFill, this.bloomCount, this.softwareLabel, this.likesLabel],
      alpha: 0,
      duration: 1200,
    });
    if (ending === 'butterfly') {
      this.beginFinale();
      return;
    }
    sound.setBright(false);
    sound.setMood('silent');
    if (ending === 'spent') {
      sound.fade();
      this.tweens.add({ targets: this, restAlpha: 0.25, duration: 2600, ease: 'Sine.easeInOut' });
    } else {
      sound.station();
    }
    this.time.delayedCall(2600, () => this.showFinale());
  }

  private beginFinale(): void {
    sound.transcend();
    const y = GROUND_Y - this.body.lift - 80;
    this.butterfly.setVisible(true).setAlpha(1).setPosition(PLAYER_X, y);
    this.puff(PLAYER_X, y, 'petal', 24);
    this.tweens.add({
      targets: this.butterfly,
      x: W * 0.72,
      y: 70,
      scale: 0.55,
      duration: 4200,
      ease: 'Sine.easeInOut',
      onComplete: () => this.showFinale(),
    });
  }

  private showFinale(): void {
    this.refreshFinale();
    this.outcomeArmedAt = this.time.now + OUTCOME_ARM_DELAY;
    this.finale.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.finale, alpha: 1, duration: 1800, ease: 'Sine.easeOut' });
  }

  private refreshFinale(): void {
    if (!this.finaleText) return;
    const t = this.finaleText;
    const age = Math.floor(this.age);
    const charge = this.charge;
    if (this.ending === 'butterfly') {
      t.title.setText(i18n.t('finaleTitle'));
      t.verse.setText(`${i18n.t('finaleVerse')}\n${i18n.t('finaleCharge').replace('{percent}', String(charge))}`);
    } else if (this.ending === 'seventy') {
      t.title.setText(i18n.t('endSeventyTitle'));
      t.verse.setText(i18n.t('endSeventyVerse'));
    } else {
      t.title.setText(i18n.t('endSpentTitle').replace('{age}', String(age)));
      t.verse.setText(i18n.t('endSpentVerse'));
    }
    const ledger = [
      i18n.t('ledgerTitle'),
      i18n.t('ledgerLine')
        .replace('{time}', String(Math.round(100 - baseCharge(this.leg, age))))
        .replace('{slips}', String(Math.round(this.slips)))
        .replace('{path}', String(Math.round(this.pathCost))),
      i18n.t('ledgerLeft').replace('{left}', String(charge)).replace('{v}', String(this.installed.size)),
    ];
    if (this.likes > 0) ledger.push(i18n.t('ledgerLikes').replace('{likes}', Math.floor(this.likes).toLocaleString()));
    t.charge.setText(ledger.join('\n'));
    t.credit.setText(i18n.t('credit'));
    t.restart.setText(i18n.t('restart'));
    t.back.setText(i18n.t('toTitle'));
  }

  // ─── HUD ─────────────────────────────────────────────────────────────────

  private updateHud(): void {
    if (!this.ageLabel) return;
    const age = Math.floor(this.age);
    const charge = this.charge;
    this.ageLabel.setText(i18n.t('hudAge').replace('{age}', String(age)));
    const stage: Key = this.leg === 0
      ? age < CHILD_AGE ? 'stBaby' : age < 10 ? 'stChild' : 'stTeen'
      : this.onB ? STATIONS[this.leg - 1].b?.title ?? this.current.stage : this.current.stage;
    this.ageCaption.setText(i18n.t(stage));
    this.chargeLabel.setText(i18n.t('hudCharge').replace('{percent}', String(charge)));
    this.chargeFill.width = 110 * charge / 100;
    const bugs = this.bugs.length;
    let software = i18n.t('hudSoftware').replace('{v}', String(this.installed.size));
    if (bugs) software += `  ${i18n.t('hudBugs').replace('{n}', String(bugs))}`;
    this.softwareLabel.setVisible(this.leg > 0).setText(software).setColor(bugs ? SEAL : INK_SOFT);
    this.likesLabel.setVisible(this.likes > 0).setText(`♥ ${Math.floor(this.likes).toLocaleString()}`);
    this.bloomCount.setVisible(this.free).setText(`❀ ${this.bloomed.size + this.blossoms.size}`);
  }

  private refreshHint(): void {
    const road = this.phase === 'road';
    this.touchControls.forEach((label) => label.setVisible(road && this.standing && this.touchMode));
    this.hint.setPosition(W / 2, H - (this.standing && this.touchMode ? 118 : 48));
    if (!road) return;
    this.hint.setText(i18n.t(this.hintKey()));
  }

  private hintKey(): Key {
    if (this.notice) return this.notice.key;
    const leg = this.current;
    if (this.free) return this.morph > 0 ? 'hintMorph' : leg.idle;
    if (this.leg > 0) return this.onB ? `b${this.leg}Idle` as Key : leg.idle;
    if (!this.standing) {
      return leg.dreams.some(({ x }) => Math.abs(x - this.distance) < CARRY_SPAN) ? 'hintCarried' : 'hintTime';
    }
    const next = this.course.find(({ kind, x }) => x + KINDS[kind].width + BODY.halfWidth > this.distance);
    if (next && next.x - this.distance <= 470) return KINDS[next.kind].air ? 'hintDuck' : 'hintJump';
    return this.touchMode ? 'hintControlsTouch' : 'hintControls';
  }

  // ─── drawing ─────────────────────────────────────────────────────────────

  private drawWorld(time: number): void {
    const freeT = this.free ? Phaser.Math.Clamp(this.distance / 1800, 0, 1) : 0;
    this.mountains.x = Math.sin(time * 0.00006) * 12;
    this.mountains.setAlpha(0.64 - freeT * 0.3);
    this.drawSky(time, freeT);
    this.drawGround(1 - freeT * 0.85);

    this.scenery.clear();
    this.drawGrasses(1 - freeT);
    this.drawMilestones();
    this.drawDreams(time);
    this.drawForesight();
    this.drawObstacles(time);
    if (this.free) this.drawBlossoms(time);
    this.drawAvatar();
    this.drawFog();
    this.drawMotes();
  }

  private drawSky(time: number, freeT: number): void {
    const g = this.sky;
    g.clear();
    if (freeT <= 0) return;
    for (let i = 0; i < 6; i++) {
      g.fillStyle(0xf2cf9a, freeT * 0.05 * (6 - i) / 6);
      g.fillRect(0, (H * i) / 6, W, H / 6 + 1);
    }
    g.fillStyle(SEAL_COLOR, freeT * 0.1);
    g.fillCircle(W * 0.8, H * 0.24, 92);
    g.fillStyle(SEAL_COLOR, freeT * 0.22);
    g.fillCircle(W * 0.8, H * 0.24, 58);
    for (let i = 0; i < 3; i++) {
      const x = W + 200 - ((time * 0.035 + i * 520) % (W + 400));
      const y = 110 + i * 46 + Math.sin(time * 0.0012 + i) * 10;
      drawCrane(g, x, y, 0.9 - i * 0.15, Math.sin(time * 0.005 + i * 1.7), freeT * 0.55);
    }
  }

  private drawGround(alpha: number): void {
    const g = this.ground;
    g.clear();
    if (alpha <= 0.01) return;
    g.fillStyle(0x413d35, 0.045 * alpha);
    g.fillEllipse(W / 2, GROUND_Y + 18, W * 1.4, 125);
    g.lineStyle(2, SOFT_COLOR, 0.28 * alpha);
    g.beginPath();
    g.moveTo(0, GROUND_Y + 7);
    for (let x = 0; x <= W; x += 16) {
      const worldX = x + this.distance;
      g.lineTo(x, GROUND_Y + Math.sin(worldX * 0.0015) * 5 + Math.sin(worldX * 0.004) * 2);
    }
    g.strokePath();
    g.lineStyle(1, SOFT_COLOR, 0.14 * alpha);
    g.beginPath();
    g.moveTo(0, GROUND_Y + 13);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, GROUND_Y + 23 + Math.sin((x + this.distance) * 0.0015) * 5);
    g.strokePath();
  }

  private drawGrasses(alpha: number): void {
    if (alpha <= 0.01) return;
    const spacing = 115;
    const offset = this.distance % spacing;
    this.scenery.lineStyle(1.5, SOFT_COLOR, 0.28 * alpha);
    for (let i = -1; i < W / spacing + 2; i++) {
      const x = i * spacing - offset + ((i * 47 + 13) % 31);
      const sway = Math.sin((i + this.distance / spacing) * 0.4) * 3;
      this.scenery.lineBetween(x, GROUND_Y + 4, x - 3 + sway, GROUND_Y - 10);
      this.scenery.lineBetween(x, GROUND_Y + 4, x + 5 + sway, GROUND_Y - 7);
    }
  }

  private drawMilestones(): void {
    const { from, to, travel, marks } = this.current;
    marks.forEach(({ age }, index) => {
      const x = PLAYER_X + ((age - from) / (to - from) * travel - this.distance) * 0.42;
      const label = this.milestoneLabels[index];
      // Milestones sit below the road so they never collide with obstacle names above it.
      label.setPosition(x, GROUND_Y + 62).setVisible(this.phase === 'road' && x > -90 && x < W + 90);
      if (x < -40 || x > W + 40) return;
      this.scenery.lineStyle(1, SOFT_COLOR, 0.28);
      this.scenery.lineBetween(x, GROUND_Y + 26, x, GROUND_Y + 46);
      this.scenery.fillStyle(SOFT_COLOR, 0.26);
      this.scenery.fillCircle(x, GROUND_Y + 26, 3);
    });
  }

  /** Infant years: shapes too large to understand drift by while the parents carry the child through. */
  private drawDreams(time: number): void {
    this.current.dreams.forEach(({ kind, x }) => {
      const sx = this.screenX(x);
      if (sx < -160 || sx > W + 160) return;
      const near = 1 - Phaser.Math.Clamp(Math.abs(sx - PLAYER_X) / 700, 0, 1);
      drawDream(this.scenery, kind, sx, GROUND_Y, 0.35 + near * 0.6, time);
    });
  }

  /** Knowing the mandate: a red seal on the road marks the moment each obstacle asks for. */
  private drawForesight(): void {
    if (!this.has(UPDATE.mandate) || this.free || this.phase !== 'road') return;
    const g = this.scenery;
    this.course.forEach(({ kind, x, mirage }) => {
      if (mirage || this.passes(kind)) return;
      const k = KINDS[kind];
      const mark = k.air ? x - 34 - BODY.halfWidth : x + k.width / 2 - this.speed * T_APEX;
      const sx = this.screenX(mark);
      if (sx < PLAYER_X - 30 || sx > W + 20) return;
      const a = sx < PLAYER_X ? Math.max(0, (sx - PLAYER_X + 30) / 30) * 0.85 : 0.85;
      if (k.air) {
        g.fillStyle(SEAL_COLOR, a);
        g.fillTriangle(sx - 8, GROUND_Y + 10, sx + 8, GROUND_Y + 10, sx, GROUND_Y + 20);
        g.fillRect(sx - 8, GROUND_Y + 6, 16, 2.5);
        return;
      }
      g.fillStyle(SEAL_COLOR, a);
      g.fillRect(sx - 8, GROUND_Y + 6, 16, 16);
      g.lineStyle(1.5, PAPER_COLOR, a);
      g.strokeRect(sx - 5, GROUND_Y + 9, 10, 10);
    });
  }

  private drawObstacles(time: number): void {
    const g = this.scenery;
    const visible = this.standing && (this.phase === 'road' || (this.phase === 'finale' && this.ending !== 'butterfly'));
    const shake = this.free ? 0 : this.bugCount('jitter') * 4;
    this.course.forEach(({ kind, x, mirage }, index) => {
      const k = KINDS[kind];
      const jx = shake ? Math.sin(time * 0.05 + index * 3) * shake : 0;
      const jy = shake ? Math.cos(time * 0.043 + index * 5) * shake * 0.6 : 0;
      const sx = this.screenX(x) + jx;
      const ground = GROUND_Y + jy;
      const label = this.obstacleLabels[index];
      const glyph = this.glyphs[index];
      const onScreen = visible && sx > -k.width - 80 && sx < W + 80;
      let alpha = 1;
      if (this.free) {
        const bloom = this.bloomed.get(index);
        alpha = bloom === undefined ? 0.26 : Math.max(0, 0.26 - bloom * 0.4);
        if (bloom !== undefined && onScreen) {
          const cy = k.air ? airCentre(kind, GROUND_Y, x, time) : GROUND_Y - k.top / 2;
          drawBlossom(g, sx + k.width / 2, cy, 15, Math.min(1, bloom * 3), Math.min(1, bloom * 2.5));
        }
      } else if (mirage) {
        // A mirage looks exactly real until it is passed through.
        const fade = this.dissolving.get(index);
        alpha = fade === undefined ? 1 : Math.max(0, 1 - fade / 0.5);
      } else if (this.passes(kind)) {
        const fade = this.dissolving.get(index);
        const base = k.tag === 'words' ? 0.7 : 0.4 + Math.sin(time * 0.006 + index) * 0.08;
        alpha = fade === undefined ? base : Math.max(0, base * (1 - fade / 0.6));
      }
      const struck = this.struck.has(index);
      if (struck) alpha *= 0.55;
      if (onScreen && alpha > 0.01) drawIcon(g, kind, sx, ground, alpha, time, x);

      label.setVisible(onScreen && alpha > 0.05);
      if (label.visible) {
        label.setPosition(sx + k.width / 2, ground - k.top - (k.air ? 26 : 22)).setAlpha(Math.min(0.85, alpha + (this.free ? 0.1 : 0)));
      }
      if (glyph) {
        glyph.setVisible(onScreen && alpha > 0.05);
        if (glyph.visible) {
          glyph.setPosition(sx + k.width / 2 + glyphOffset(kind), airCentre(kind, ground, x, time) - 1).setAlpha(alpha);
        }
      }
    });
  }

  /** A fog bug: the road ahead goes pale, so obstacles appear later than they should. */
  private drawFog(): void {
    const g = this.fog;
    g.clear();
    const n = this.bugCount('fog');
    if (!n || this.free || this.phase !== 'road') return;
    // Faults on the other path never clear, so even stacked fog leaves the road faintly readable.
    const strength = Math.min(0.78, 0.5 + 0.2 * (n - 1));
    const start = PLAYER_X + 200;
    const bands = 8;
    const step = (W - start) / bands;
    for (let i = 0; i < bands; i++) {
      g.fillStyle(PAPER_COLOR, strength * Math.min(1, (i + 1) / 3));
      g.fillRect(start + i * step, GROUND_Y - 220, step + 1, 250);
    }
  }

  private drawBlossoms(time: number): void {
    FREE_BLOSSOMS.forEach(({ x, lift }, index) => {
      const sx = this.screenX(x);
      if (sx < -40 || sx > W + 40) return;
      const open = this.blossoms.get(index);
      const y = GROUND_Y - lift + Math.sin(time * 0.002 + index) * 6;
      this.scenery.lineStyle(1, SOFT_COLOR, 0.2);
      this.scenery.lineBetween(sx, y + 8, sx - 10, y + 26);
      drawBlossom(this.scenery, sx, y, open === undefined ? 11 : 16, 0.9, open === undefined ? 0 : Math.min(1, open * 2.5));
    });
  }

  private figureFor(): { id: FigureId; alpha: number }[] {
    if (this.leg > 0) return [{ id: this.current.form, alpha: 1 }];
    const teen = Phaser.Math.Clamp((this.age - 9.2) / 0.9, 0, 1);
    return [
      { id: 'child' as FigureId, alpha: 1 - teen },
      { id: 'young' as FigureId, alpha: teen },
    ].filter(({ alpha }) => alpha > 0);
  }

  private drawAvatar(): void {
    const g = this.avatar;
    g.clear();
    const road = this.phase === 'road' || (this.phase === 'finale' && this.ending !== 'butterfly');
    g.setVisible(road);
    if (!road) return;
    const moving = this.elapsed >= START_DELAY && this.phase === 'road';
    g.setAlpha((this.stumble > 0 ? 0.45 + 0.45 * Math.abs(Math.cos(this.stumble * 22)) : 1) * this.restAlpha);

    if (!this.standing) {
      this.drawInfancy(moving);
      return;
    }

    const morph = this.morph;
    const airborne = this.body.lift > 0 || this.body.velocity !== 0;
    const shadow = Phaser.Math.Clamp(1 - this.body.lift / 260, 0.15, 1) * (1 - morph);
    g.fillStyle(SOFT_COLOR, 0.16 * shadow * (this.free ? 1 - Math.min(1, this.distance / 1800) * 0.6 : 1));
    g.fillEllipse(PLAYER_X + 2, GROUND_Y + 4, 46 * shadow + 8, 8 * shadow + 2);

    if (morph < 1) {
      if (this.ducking) {
        this.figureFor().forEach(({ id, alpha }) => drawCrouch(g, id, PLAYER_X, GROUND_Y, this.gait, alpha));
      } else {
        const pose: Pose = {
          ...STILL,
          phase: this.gait,
          stride: moving ? 1 : 0,
          lift: this.body.lift,
          velocity: this.body.velocity,
          airborne,
          squash: this.squash,
          glide: this.glide,
          lean: moving && !airborne ? 0.07 : 0,
        };
        this.figureFor().forEach(({ id, alpha }) => drawFigure(g, id, PLAYER_X, GROUND_Y, pose, alpha * (1 - morph)));
      }
    }
    if (this.free) {
      this.butterfly.setVisible(morph > 0).setAlpha(morph).setPosition(PLAYER_X + 4, GROUND_Y - this.body.lift - 70 + Math.sin(this.time.now * 0.004) * 4);
      this.butterfly.flapRate = this.glide > 0.5 ? 0.006 : 0.011;
    }
  }

  /** Before the child can stand, both parents lift the baby high and carry it through each dream. */
  private drawInfancy(moving: boolean): void {
    const g = this.avatar;
    const crawl = moving ? this.gait * 1.4 : 0;
    const bob = moving ? Math.abs(Math.sin(crawl)) * 3 : 0;
    const dream = this.current.dreams.find(({ x }) => Math.abs(x - this.distance) < CARRY_SPAN);
    if (!dream) {
      drawBaby(g, PLAYER_X, GROUND_Y - bob, crawl, 0);
      return;
    }
    const p = (this.distance - (dream.x - CARRY_SPAN)) / (CARRY_SPAN * 2);
    const ease = (t: number) => t * t * (3 - 2 * t);
    const presence = p < 0.15 ? p / 0.15 : p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1;
    const carry = p < 0.15 ? 0 : p < 0.35 ? ease((p - 0.15) / 0.2) : p < 0.7 ? 1 : p < 0.88 ? 1 - ease((p - 0.7) / 0.18) : 0;
    const babyLift = carry * 128;
    const babyY = GROUND_Y - bob * (1 - carry) - babyLift;

    g.fillStyle(0xf2d7a6, 0.22 * presence);
    g.fillEllipse(PLAYER_X - 30, GROUND_Y - 90, 230, 230);
    g.fillStyle(0xf2d7a6, 0.18 * presence);
    g.fillEllipse(PLAYER_X - 20, GROUND_Y - 110, 140, 150);

    const walk: Pose = { ...STILL, phase: this.gait * 0.9, stride: 0.75 };
    const hold = { x: PLAYER_X - 2, y: babyY - 20 };
    drawFigure(g, 'mother', PLAYER_X - 78, GROUND_Y, { ...walk, phase: walk.phase + 1.4, reach: { x: PLAYER_X - 24, y: babyY - 24 } }, presence * 0.78);
    drawFigure(g, 'father', PLAYER_X - 30, GROUND_Y, { ...walk, reach: hold }, presence * 0.82);
    drawBaby(g, PLAYER_X, babyY, carry > 0.4 ? 0 : crawl, carry);
  }

  private drawMotes(): void {
    const g = this.fx;
    g.clear();
    this.motes.forEach((mote) => {
      const k = 1 - mote.life / mote.max;
      switch (mote.kind) {
        case 'dust':
          g.fillStyle(SOFT_COLOR, 0.22 * k);
          g.fillCircle(mote.x, mote.y, mote.size * (1.6 - k));
          break;
        case 'puff':
          g.fillStyle(0xf7f3ea, 0.75 * k);
          g.fillCircle(mote.x, mote.y, mote.size * (1.4 - 0.4 * k));
          g.lineStyle(1, SOFT_COLOR, 0.25 * k);
          g.strokeCircle(mote.x, mote.y, mote.size * (1.4 - 0.4 * k));
          break;
        case 'petal':
          g.fillStyle(SEAL_COLOR, 0.7 * Math.min(1, k * 2));
          g.fillEllipse(mote.x, mote.y, mote.size * 1.6, mote.size * (0.6 + 0.4 * Math.abs(Math.sin(mote.life * 7))));
          break;
        case 'mist':
          g.fillStyle(SOFT_COLOR, 0.16 * k);
          g.fillCircle(mote.x, mote.y, mote.size * (2 - k));
          break;
        case 'note':
          drawNote(g, mote.x, mote.y, 0.8 * Math.min(1, k * 1.5));
          break;
        case 'splash':
          g.fillStyle(0x1c1a17, 0.5 * k);
          g.fillCircle(mote.x, mote.y, mote.size);
          break;
      }
    });
    if (this.free && this.phase === 'road' && this.distance > 300) {
      // Petals drift across the whole sky through the final years.
      const t = this.time.now * 0.001;
      for (let i = 0; i < 14; i++) {
        const x = (W + 60) - ((t * (30 + (i % 5) * 9) + i * 97 + this.distance * 0.3) % (W + 120));
        const y = ((t * (18 + (i % 4) * 6) + i * 61) % (H * 0.7)) + Math.sin(t + i) * 12;
        g.fillStyle(SEAL_COLOR, 0.35);
        g.fillEllipse(x, y, 7, 4 + 2 * Math.sin(t * 3 + i));
      }
    }
  }
}
