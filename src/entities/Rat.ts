import Phaser from 'phaser';
import { ENEMIES } from '../config/balance';
import { Enemy } from './Enemy';

/** Fast, weak, comes in numbers. */
export class Rat extends Enemy {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'rat', ENEMIES.rat);
  }
}
