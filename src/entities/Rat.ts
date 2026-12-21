import Phaser from 'phaser';
import { ENEMIES } from '../config/balance';
import { Enemy } from './Enemy';

/** Fast, weak, comes in packs. Runs straight at the kiwi. */
export class Rat extends Enemy {
  constructor(scene: Phaser.Scene) {
    super(scene, 'rat', ENEMIES.rat);
  }
}
