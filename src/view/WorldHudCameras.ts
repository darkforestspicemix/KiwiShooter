import Phaser from 'phaser';

/**
 * Two cameras: one draws the world (and follows the kiwi), one draws the HUD.
 * Every display object is routed to exactly one of them just before each render:
 * HUD objects are the ones fixed to the screen (scroll factor 0).
 * Hiding the world camera hides the whole Phaser-drawn world while the HUD and physics carry on,
 * which is what lets another renderer (the 3D view) take over the world.
 */
export class WorldHudCameras {
  readonly world: Phaser.Cameras.Scene2D.Camera;
  readonly hud: Phaser.Cameras.Scene2D.Camera;

  constructor(private scene: Phaser.Scene) {
    this.world = scene.cameras.main;
    this.hud = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height).setName('hud');
    const onResize = (size: Phaser.Structs.Size) => this.hud.setSize(size.width, size.height);
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    const route = () => this.route();
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, route);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      scene.events.off(Phaser.Scenes.Events.PRE_RENDER, route);
    });
  }

  /** Each object is drawn by one camera only: `cameraFilter` holds the ids of cameras that skip it. */
  route(): void {
    for (const obj of this.scene.children.list as (Phaser.GameObjects.GameObject & { scrollFactorX?: number })[]) {
      obj.cameraFilter = obj.scrollFactorX === 0 ? this.world.id : this.hud.id;
    }
  }

  get worldVisible(): boolean {
    return this.world.visible;
  }

  setWorldVisible(visible: boolean): void {
    this.world.setVisible(visible);
  }

  fadeIn(ms: number): void {
    this.world.fadeIn(ms);
    this.hud.fadeIn(ms);
  }

  /**
   * Fades both cameras; `done` runs when the HUD camera finishes. Not the world camera: in 3D it is
   * hidden, and Phaser doesn't run effects on hidden cameras, so its fade would never complete.
   * The HUD camera covers the whole screen, so its fade also darkens the 3D view underneath.
   */
  fadeOut(ms: number, done: () => void): void {
    this.world.fadeOut(ms, 0, 0, 0);
    this.hud.fadeOut(ms, 0, 0, 0);
    this.hud.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, done);
  }
}
