import Phaser from 'phaser';
import { CAT, ENEMIES } from '../config/balance';
import { LungingEnemy } from './LungingEnemy';

/** Stalks, crouches, then pounces. Short range, fast, punishing if you stand still. */
export class Cat extends LungingEnemy {
  constructor(scene: Phaser.Scene) {
    super(scene, 'cat', ENEMIES.cat, CAT.lunge, CAT.pounceSpeed, CAT.pounceDamage);
  }
}
