// Jugador en primera persona: caja (AABB) contra los bloques, gravedad, salto, subida automática de 1 bloque.
import { B, H, SEA } from './world.js';

const HW = .3, HT = 1.7, EYE = 1.52, SPEED = 4.2, GRAV = 24, JUMP = 8.4, EPS = .001;

export class Player {
  constructor(world) { this.world = world; this.stepOff = 0; this.respawn(); }
  respawn() {
    const s = this.world.spawn;
    this.x = s.x; this.y = s.y; this.z = s.z; this.vy = 0; this.yaw = 0; this.pitch = -.12; // yaw 0 mira al norte (-z)
    this.onGround = false; this.coyote = 0; this.waterT = 0; this.stepOff = 0;
  }
  hit(x, y, z) {
    const w = this.world, x0 = Math.floor(x - HW + EPS), x1 = Math.floor(x + HW - EPS), z0 = Math.floor(z - HW + EPS), z1 = Math.floor(z + HW - EPS);
    for (let j = Math.floor(y + EPS); j <= Math.floor(y + HT - EPS); j++) for (let k = z0; k <= z1; k++) for (let i = x0; i <= x1; i++) if (w.solidAt(i, j, k)) return true;
    return false;
  }
  // Mueve en un eje horizontal; si choca y está en el suelo, intenta subir 1 bloque.
  _slide(dx, dz) {
    const nx = this.x + dx, nz = this.z + dz;
    if (!this.hit(nx, this.y, nz)) { this.x = nx; this.z = nz; return; }
    if (this.onGround && !this.hit(this.x, this.y + 1, this.z) && !this.hit(nx, this.y + 1, nz)) {
      this.x = nx; this.z = nz; this.y += 1; this.stepOff -= 1; // la cámara sube suave (stepOff decae)
    }
  }
  update(dt, move, jump, yawIn = 0) {
    this.yaw += yawIn * dt;
    const n = Math.ceil(dt / .02), h = dt / n, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const wx = (move.x * c - move.y * s) * SPEED, wz = (-move.x * s - move.y * c) * SPEED;
    for (let i = 0; i < n; i++) {
      this._slide(wx * h, 0); this._slide(0, wz * h);
      const inW = this.world.get(Math.floor(this.x), Math.floor(this.y + .3), Math.floor(this.z)) === B.WATER;
      this.coyote = this.onGround ? .12 : this.coyote - h;
      if (jump && this.coyote > 0 && !inW) { this.vy = JUMP; this.coyote = 0; this.onGround = false; }
      this.vy = Math.max(this.vy - (inW ? 8 : GRAV) * h, inW ? -2.5 : -30);
      const ny = this.y + this.vy * h;
      if (!this.hit(this.x, ny, this.z)) { this.y = ny; this.onGround = false; }
      else { if (this.vy < 0) { this.y = Math.floor(ny) + 1; this.onGround = true; } this.vy = 0; }
      this.waterT = inW ? this.waterT + h : 0;
    }
    this.stepOff *= Math.exp(-12 * dt);
  }
  get eyeY() { return this.y + EYE + this.stepOff; }
  get lost() { return this.waterT > .7 || this.y < -6; } // cayó al agua o al vacío
}
