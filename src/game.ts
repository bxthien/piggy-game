import { loadFarm, refill, reward, saveFarm, claimGrowth, updateNeeds, type Need } from './farm.js';
import { adult, deliver, type Pig } from './herd.js';
import { Motion } from './motion.js';
import { sound } from './sound.js';

export type Panel =
  | 'bag'
  | 'shop'
  | 'friends'
  | 'player'
  | 'herd'
  | 'profile'
  | 'breed'
  | 'settings'
  | 'design'
  | 'help'
  | 'baby'
  | 'currency'
  | 'expand';
export type UI = {
  game: Game;
  pig: Pig;
  open: (panel: Panel | null, pig?: Pig) => void;
  edit: () => void;
};

/** Transient animation and UI events stay out of the farm save. */
export class Game {
  farm = loadFarm();
  motion = new Motion(this.farm.pigs);
  now = Date.now();
  toast = '';
  private toastUntil = 0;
  private nextSave = 0;
  private lastRefresh = 0;
  private notices: Pig[] = [];
  private interacted = false;
  saved = true;
  onChange = () => {};

  get matching() {
    return Object.values(this.motion.actors).some((a) => a.activity === 'pair');
  }

  get newborn() {
    return this.notices[0];
  }

  dismissBirth() {
    this.notices.shift();
  }

  audio(notes?: number[], length?: number) {
    this.interacted = true;
    if (this.farm.sound) sound(notes, length);
  }

  save() {
    this.saved = saveFarm(this.farm);
    this.nextSave = this.now + 5000;
  }

  changed(message?: string) {
    if (message) {
      this.toast = message;
      this.toastUntil = this.now + 2800;
    }
    this.motion.step(0, this.farm.pigs, this.farm.supply, false);
    this.save();
    this.onChange();
  }

  fill(need: Need) {
    const n = refill(this.farm, need);
    this.audio(need === 'food' ? [350, 490] : [660, 880, 1100]);
    this.changed(n ? `+${n} phần ${need === 'food' ? 'thức ăn' : 'nước'} vào máng` : 'Máng đã đầy!');
  }

  gather() {
    if (this.motion.gathering) return;
    this.motion.gather(this.farm.formation, window.innerWidth / window.innerHeight);
    this.audio([1050, 1410, 1520], 0.105);
    this.changed();
  }

  advance(dt: number, now: number) {
    const f = this.farm;
    this.now = now;
    const wasGathering = this.motion.gathering;
    const oldCount = f.supply.food + f.supply.water;
    const hour = new Date(now).getHours();
    updateNeeds(f, dt, now);
    this.motion.step(dt, f.pigs, f.supply, hour < 6 || hour >= 18, now);
    const eaten = oldCount - f.supply.food - f.supply.water;
    if (eaten) {
      const bonus =
        f.pigs.some((p) => p.kind === 'tet' && adult(p, now) && p.food === 100) && Math.random() < 0.4;
      const coins = 40 * eaten + (bonus ? 120 : 0);
      const levelUp = reward(f, 10 * eaten, coins);
      this.changed(
        levelUp
          ? 'Lên cấp! Bạn nhận 10 ngọc'
          : `${bonus ? 'Lì xì!  ' : ''}+${coins} vàng  ·  +${10 * eaten} kinh nghiệm`,
      );
      if (this.interacted) this.audio([740, 990]);
    }
    if (wasGathering && !this.motion.gathering) {
      this.onChange();
    }
    const babies = deliver(f, now, this.motion.gathering);
    if (babies.length) {
      this.notices.push(...babies);
      reward(f, 50 * babies.length, 200 * babies.length);
      this.changed();
      if (this.interacted) this.audio([523, 659, 784, 1047]);
    }
    const grown = claimGrowth(f, now);
    if (grown) this.changed(`Heo đã lớn! +${400 * grown} vàng và ${80 * grown} kinh nghiệm`);
    if (this.toast && now > this.toastUntil) this.toast = '';
    if (now >= this.nextSave) this.save();
    if (now - this.lastRefresh >= 250) {
      this.lastRefresh = now;
      this.onChange();
    }
  }
}
