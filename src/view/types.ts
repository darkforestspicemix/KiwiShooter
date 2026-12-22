import type { EnemyKind, PickupKind } from '../config/balance';
import type { Biome } from '../config/chapters';
import type { Ellipse } from '../systems/terrain';

/**
 * Plain data describing what to draw. The game logic (Phaser physics) is the single source of truth;
 * any view (the 2D Phaser sprites, the 3D Three.js layer) draws from this, so both always agree.
 */

export type ObstacleType = 'tree' | 'rock' | 'log' | 'logV' | 'drift';

/** The static map, described once per chapter. */
export interface MapDescription {
  biome: Biome;
  width: number;
  height: number;
  obstacles: { id: number; type: ObstacleType; x: number; y: number; w: number; h: number }[];
  ice: Ellipse[];
  rockPools: Ellipse[];
  /** Coast only: how far the sea floods from the bottom edge at high tide. */
  floodDepth: number;
}

export type StatusIcon = 'alert' | 'dizzy' | null;

export interface ActorView {
  id: number;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  visible: boolean;
  alpha: number;
  /** Texture key: tells a view which pose to show (e.g. 'hedgehog-curled', 'bighog-ball'). */
  pose: string;
  status: StatusIcon;
  /** Hit flash, frost tint, etc. null when untinted. */
  tint: number | null;
}

export interface EnemyView extends ActorView {
  kind: EnemyKind;
  boss: boolean;
  untargetable: boolean;
}

export interface ProjectileView {
  id: number;
  texture: string;
  x: number;
  y: number;
  rotation: number;
  hostile: boolean;
}

export interface PickupView {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  visible: boolean;
}

/** Everything that moves or changes, for one frame. */
export interface WorldSnapshot {
  time: number;
  kiwi: ActorView;
  enemies: EnemyView[];
  projectiles: ProjectileView[];
  pickups: PickupView[];
  portal: { x: number; y: number } | null;
  /** Obstacles destroyed so far (snowdrifts), and those cracked. */
  removedObstacles: number[];
  crackedObstacles: number[];
  /** 0 = low tide, 1 = high tide; null on maps without a tide. */
  tideLevel: number | null;
  /** Centre of the 2D camera's view. Only meaningful in 2D: Phaser stops updating a hidden camera. */
  camera: { x: number; y: number };
  aim: { x: number; y: number };
}

/** Short-lived visual effects, announced as they happen so every view can show them. */
export type ViewEvent =
  | { type: 'hit'; x: number; y: number; tint: number }
  | { type: 'death'; x: number; y: number; kind: EnemyKind }
  | { type: 'blast'; x: number; y: number; radius: number; scorch: boolean }
  | { type: 'snowPuff'; x: number; y: number }
  | { type: 'kiwiHurt' }
  | { type: 'shake'; ms: number; intensity: number }
  | { type: 'floatText'; x: number; y: number; text: string; color: string; size: number }
  /** A warning ring on the ground (boss stomp, eruption). Lasts until `untilMs` (game time) or ringEnd. */
  | { type: 'ring'; id: number; x: number; y: number; radius: number; color: number; grow: boolean; untilMs: number }
  | { type: 'ringEnd'; id: number }
  /** A lobbed mortar egg: from, to, flight time. It lands as a 'blast'. */
  | { type: 'lob'; fromX: number; fromY: number; toX: number; toY: number; ms: number; blastRadius: number }
  | { type: 'shockwave'; x: number; y: number; radius: number };
