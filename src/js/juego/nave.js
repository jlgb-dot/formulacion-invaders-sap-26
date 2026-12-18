// Nave del jugador: movimiento con inercia, disparo de electrones, escudo e invulnerabilidad.
// Incluye el dibujo vectorial de las 5 transformaciones (Sprint 1: Cadete jugable;
// las demás paletas ya están preparadas para el Sprint 4).
import { ANCHO, ARMAS } from '../config.js';
import { clamp, hexARgba, TAU } from '../core/util.js';

export const TRANSFORMACIONES = [
  { nombre: 'Nave Cadete', casco: '#16213f', ala: '#1f3263', borde: '#5ad1ff', motor: '#5ad1ff' },
  { nombre: 'Nave Reactiva', casco: '#1a1840', ala: '#2a2263', borde: '#b06bff', motor: '#ff5ad1' },
  { nombre: 'Nave Catalizadora', casco: '#10302a', ala: '#174a3c', borde: '#39f08a', motor: '#39f08a' },
  { nombre: 'Super Saiyan', casco: '#3a2a08', ala: '#5a420e', borde: '#ffd23f', motor: '#ffd23f' },
  { nombre: 'Super Saiyan God', casco: '#3a0a14', ala: '#5a1020', borde: '#ff3b5c', motor: '#ff3b5c' },
];

export function dibujarNave(ctx, x, y, { nivel = 0, t = 0, arma = 'oxida', inclinacion = 0, alfa = 1, drones = 0, overdrive = 0 } = {}) {
  const P = TRANSFORMACIONES[nivel] || TRANSFORMACIONES[0];
  const colArma = ARMAS[arma]?.color || '#ffffff';
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alfa;

  // Aura Super Saiyan (Nivel 3) y Super Saiyan God (Nivel 4)
  if (nivel >= 3) {
    const esGod = nivel >= 4;
    const auraCol = esGod ? '#ff2b5c' : '#ffd23f';
    const pulso = 0.88 + 0.14 * Math.sin(t * (overdrive > 0 ? 18 : 9));
    const radioAura = (overdrive > 0 ? 78 : 62) * pulso;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gA = ctx.createRadialGradient(0, -4, 10, 0, -4, radioAura);
    gA.addColorStop(0, hexARgba(esGod ? '#ffd23f' : '#ffffff', 0.35));
    gA.addColorStop(0.45, hexARgba(auraCol, overdrive > 0 ? 0.55 : 0.34));
    gA.addColorStop(1, hexARgba(auraCol, 0));
    ctx.fillStyle = gA;
    ctx.beginPath();
    ctx.arc(0, -4, radioAura, 0, TAU);
    ctx.fill();

    // Chispas eléctricas / divinas alrededor del aura
    const nRayos = esGod ? 6 : 4;
    ctx.strokeStyle = hexARgba(esGod ? '#ffd23f' : '#fff3a1', 0.75);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < nRayos; i++) {
      const ang = t * 5.2 + (i * TAU) / nRayos;
      const r1 = 30 + Math.sin(t * 20 + i) * 6;
      const r2 = r1 + 16 + (overdrive > 0 ? 10 : 0);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1 - 4);
      ctx.lineTo(Math.cos(ang + 0.18) * ((r1 + r2) / 2), Math.sin(ang + 0.18) * ((r1 + r2) / 2) - 4);
      ctx.lineTo(Math.cos(ang - 0.08) * r2, Math.sin(ang - 0.08) * r2 - 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Escudo hexagonal reactivo (Nivel 2+: Nave Catalizadora)
  if (nivel >= 2) {
    ctx.save();
    ctx.rotate(t * 0.6);
    ctx.strokeStyle = hexARgba(P.borde, 0.36 + 0.14 * Math.sin(t * 5));
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      const px = Math.cos(a) * 46;
      const py = Math.sin(a) * 46 - 4;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Drones laterales de apoyo (Catalizadora o mejora Drones)
  if (drones > 0 || nivel >= 2) {
    for (const s of [-1, 1]) {
      const dx = s * 46;
      const dy = 6 + Math.sin(t * 6 + s) * 3;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = P.ala;
      ctx.strokeStyle = '#39f08a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(6, 4);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#39f08a';
      ctx.beginPath();
      ctx.arc(0, -11, 2.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // Llama del motor principal
  const fl = (nivel >= 1 ? 0.92 : 0.75) + 0.2 * Math.sin(t * 52) + Math.random() * 0.12;
  ctx.globalCompositeOperation = 'lighter';
  const gF = ctx.createLinearGradient(0, 14, 0, 14 + 36 * fl);
  gF.addColorStop(0, 'rgba(255,255,255,0.95)');
  gF.addColorStop(0.3, hexARgba(P.motor, 0.9));
  gF.addColorStop(1, hexARgba(P.motor, 0));
  ctx.fillStyle = gF;
  ctx.beginPath();
  ctx.moveTo(-7, 14);
  ctx.quadraticCurveTo(0, 14 + 40 * fl, 7, 14);
  ctx.closePath();
  ctx.fill();
  // Motores laterales
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 24 - 3, 18);
    ctx.quadraticCurveTo(s * 24, 18 + (nivel >= 1 ? 22 : 16) * fl, s * 24 + 3, 18);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Inclinación al girar (escala horizontal)
  ctx.scale(1 - Math.abs(inclinacion) * 0.14, 1);

  // Aletas estilizadas y doble cañón (Nivel 1+: Nave Reactiva)
  if (nivel >= 1) {
    ctx.fillStyle = P.casco;
    ctx.strokeStyle = P.borde;
    ctx.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      ctx.fillRect(s * 16 - 2, -22, 4, 18);
      ctx.strokeRect(s * 16 - 2, -22, 4, 18);
      ctx.fillStyle = colArma;
      ctx.fillRect(s * 16 - 1.5, -26, 3, 5);
      ctx.fillStyle = P.casco;
    }
  }

  // Alas
  ctx.lineJoin = 'round';
  ctx.fillStyle = P.ala;
  ctx.strokeStyle = P.borde;
  ctx.lineWidth = 2;
  ctx.shadowColor = P.borde;
  ctx.shadowBlur = 10;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 7, -6);
    ctx.lineTo(s * 34, 12);
    ctx.lineTo(s * 33, 20);
    ctx.lineTo(s * 20, 19);
    ctx.lineTo(s * 9, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Fuselaje
  ctx.fillStyle = P.casco;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.bezierCurveTo(9, -22, 11, 0, 9, 17);
  ctx.lineTo(-9, 17);
  ctx.bezierCurveTo(-11, 0, -9, -22, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Línea central
  ctx.strokeStyle = hexARgba(P.borde, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(0, 12);
  ctx.stroke();

  // Cabina (color del arma activa)
  const gC = ctx.createRadialGradient(-1.5, -12, 1, 0, -8, 9);
  gC.addColorStop(0, '#ffffff');
  gC.addColorStop(0.35, colArma);
  gC.addColorStop(1, hexARgba(colArma, 0.25));
  ctx.fillStyle = gC;
  ctx.beginPath();
  ctx.ellipse(0, -8, 4.8, 10, 0, 0, TAU);
  ctx.fill();

  // Luces de punta de ala
  const parpadeo = Math.sin(t * 6) > 0;
  ctx.fillStyle = parpadeo ? '#ff3b5c' : '#5a1020';
  ctx.fillRect(-35, 11, 3, 3);
  ctx.fillStyle = parpadeo ? '#39f08a' : '#10402a';
  ctx.fillRect(32, 11, 3, 3);

  // Emisor de electrones en el morro
  ctx.globalCompositeOperation = 'lighter';
  const gE = ctx.createRadialGradient(0, -34, 0, 0, -34, 10);
  gE.addColorStop(0, hexARgba(colArma, 0.95));
  gE.addColorStop(1, hexARgba(colArma, 0));
  ctx.fillStyle = gE;
  ctx.beginPath();
  ctx.arc(0, -34, 10, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export class Jugador {
  constructor(juego) {
    this.j = juego;
    this.reiniciar();
  }

  reiniciar() {
    const L = this.j.layout;
    const m = this.j.mejorasEfectivas;
    this.x = ANCHO / 2;
    this.y = L.campoBottom - 70;
    this.vx = 0;
    this.vy = 0;
    this.arma = 'oxida';
    this.cd = 0;
    this.dronesCd = 0;
    this.escudoMax = 4 + (m.escudo || 0);
    this.escudo = this.escudoMax;
    this.invul = 0;
    this.nivel = this.j.nivelNaveEfectivo;
    this.overdrive = 0;
    this.overdriveDur = 6;
    this.overdriveCarga = this.nivel >= 4 ? 1 : 0;
    this.radio = 16;
    if (this.arma === 'enlace' && !this.j.tieneCanonEnlace) this.arma = 'oxida';
  }

  get velocidad() {
    return 430 + (this.j.mejorasEfectivas.velocidad || 0) * 40;
  }

  get cadencia() {
    const base = Math.max(0.08, 0.16 - (this.j.mejorasEfectivas.cadencia || 0) * 0.015);
    return this.overdrive > 0 ? base * 0.72 : base;
  }

  get tieneDrones() {
    return (this.j.mejorasEfectivas.drones || 0) > 0 || this.nivel >= 2;
  }

  activarOverdrive() {
    if (this.nivel < 4 || this.overdrive > 0 || this.overdriveCarga < 1) return false;
    this.overdrive = this.overdriveDur;
    this.overdriveCarga = 0;
    if (!this.j.demo) this.j.audio.intensidad = 1;
    this.j.sonar('overdrive');
    this.j.fx.flash('#ff3b5c', 0.25);
    this.j.fx.anillo(this.x, this.y, '#ff3b5c', 110, 0.5, 4);
    this.j.hud.mostrarAviso('🔥 ¡OVERDRIVE SUPER SAIYAN GOD!', '#ff3b5c');
    return true;
  }

  cambiarArma(nueva) {
    const disp = this.j.armasDisponibles;
    let destino = nueva;
    if (nueva === 'alternar') {
      const idx = disp.indexOf(this.arma);
      destino = disp[(idx + 1) % disp.length];
    }
    if (!destino || !disp.includes(destino) || destino === this.arma) return;
    this.arma = destino;
    this.j.sonar('arma', { tipo: destino });
    this.j.fx.anillo(this.x, this.y, ARMAS[destino].color, 40, 0.3, 2);
  }

  update(dt, c) {
    if (c.arma) this.cambiarArma(c.arma);
    if (c.overdrive) this.activarOverdrive();

    const L = this.j.layout;
    const v = this.velocidad;
    const k = Math.min(1, dt * 14);
    this.vx += (c.x * v - this.vx) * k;
    this.vy += (c.y * v - this.vy) * k;
    this.x = clamp(this.x + this.vx * dt, 40, ANCHO - 40);
    this.y = clamp(this.y + this.vy * dt, L.campoTop + 280, L.campoBottom - 42);

    this.cd -= dt;
    this.dronesCd -= dt;
    this.invul = Math.max(0, this.invul - dt);

    if (this.overdrive > 0) {
      this.overdrive = Math.max(0, this.overdrive - dt);
      if (this.overdrive === 0 && !this.j.demo) this.j.audio.intensidad = 0;
    } else if (this.nivel >= 4) {
      this.overdriveCarga = Math.min(1, this.overdriveCarga + dt / 14);
    }

    if (c.disparar && this.cd <= 0 && this.j.puedeDisparar) {
      this.cd = this.cadencia;
      this.j.disparar(this.x, this.y - 36, this.arma);
    }

    if (this.tieneDrones && this.dronesCd <= 0 && this.j.estadoOleada === 'combate') {
      const hayInestable = this.j.atomos.some((a) => a.estado === 'inestable');
      if (c.disparar || hayInestable) {
        const nivD = Math.max(1, this.j.mejorasEfectivas.drones || 1);
        this.dronesCd = Math.max(0.42, 1.15 - nivD * 0.14);
        this.j.dispararDron(this.x - 46, this.y - 6);
        this.j.dispararDron(this.x + 46, this.y - 6);
      }
    }

    if (Math.random() < 0.9) {
      this.j.fx.estela(this.x + (Math.random() * 8 - 4), this.y + 26, TRANSFORMACIONES[this.nivel].motor);
    }
  }

  dibujar(ctx, t) {
    if (this.invul > 0 && Math.floor(t * 20) % 2 === 0) return;
    dibujarNave(ctx, this.x, this.y, {
      nivel: this.nivel,
      t,
      arma: this.arma,
      inclinacion: this.vx / this.velocidad,
      drones: this.tieneDrones ? Math.max(1, this.j.mejorasEfectivas.drones || 1) : 0,
      overdrive: this.overdrive,
    });
    if (this.invul > 0) {
      ctx.save();
      ctx.strokeStyle = hexARgba('#5ad1ff', 0.5 * (this.invul / 1.5));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y - 4, 42, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
}
