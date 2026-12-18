// Game feel: partículas, textos flotantes, anillos, temblor de pantalla, destello y hit-stop.
import { ANCHO, ALTO } from '../config.js';
import { TAU, rand, hexARgba, easeOutBack, clamp } from './util.js';
import { fuente, ajustar, panel, textoBrillante } from '../ui/dibujo.js';

const MAX_PARTICULAS = 900;

export class Efectos {
  constructor() {
    this.particulas = [];
    this.textos = [];
    this.banners = [];
    this.anillos = [];
    this.temblorT = 0;
    this.temblorI = 0;
    this.flashA = 0;
    this.flashColor = '#ffffff';
    this.hitStop = 0;
  }

  estallido(x, y, color, n = 18, vel = 240, vida = 0.6, tam = 3) {
    for (let i = 0; i < n && this.particulas.length < MAX_PARTICULAS; i++) {
      const a = Math.random() * TAU;
      const v = vel * (0.3 + Math.random() * 0.7);
      const life = vida * (0.6 + Math.random() * 0.6);
      this.particulas.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        vida: life, max: life, color, tam: tam * (0.5 + Math.random()), arrastre: 0.92,
      });
    }
  }

  chispas(x, y, color, n = 6, dirY = 1) {
    for (let i = 0; i < n && this.particulas.length < MAX_PARTICULAS; i++) {
      const life = rand(0.15, 0.35);
      this.particulas.push({
        x, y, vx: rand(-160, 160), vy: dirY * rand(40, 220),
        vida: life, max: life, color, tam: rand(1.2, 2.6), arrastre: 0.9,
      });
    }
  }

  estela(x, y, color) {
    if (this.particulas.length >= MAX_PARTICULAS) return;
    const life = rand(0.18, 0.32);
    this.particulas.push({
      x, y, vx: rand(-18, 18), vy: rand(140, 240),
      vida: life, max: life, color, tam: rand(1.5, 3.2), arrastre: 0.95,
    });
  }

  texto(x, y, str, color = '#ffffff', tam = 22, vida = 1.1) {
    this.textos.push({ x, y, str, color, tam, vida, max: vida });
  }

  /** Estallido tipográfico vistoso con nombre progenitor/principal (máximo 1 rótulo activo). */
  estallidoNombre(x, y, nombre, color = '#ffd23f', formula = '') {
    if (!nombre) return;
    const bx = clamp(x, 165, ANCHO - 165);
    const by = clamp(y, 130, ALTO - 180);
    this.banners = [{ x: bx, y: by, nombre: String(nombre), formula: String(formula || ''), color, t: 0, dur: 1.45 }];
    this.anillo(bx, by, color, 88, 0.48, 3.5);
  }

  anillo(x, y, color, rMax = 70, vida = 0.45, grosor = 3) {
    this.anillos.push({ x, y, color, rMax, vida, max: vida, grosor });
  }

  temblor(intensidad = 6, dur = 0.25) {
    this.temblorI = Math.max(this.temblorI * (this.temblorT > 0 ? 1 : 0), intensidad);
    this.temblorT = Math.max(this.temblorT, dur);
  }

  flash(color = '#ffffff', a = 0.3) {
    this.flashColor = color;
    this.flashA = Math.max(this.flashA, a);
  }

  congelar(seg = 0.05) {
    this.hitStop = Math.max(this.hitStop, seg);
  }

  update(dt) {
    const ps = this.particulas;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.vida -= dt;
      if (p.vida <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
      const k = Math.pow(p.arrastre, dt * 60);
      p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = this.textos.length - 1; i >= 0; i--) {
      const t = this.textos[i];
      t.vida -= dt;
      t.y -= 42 * dt;
      if (t.vida <= 0) this.textos.splice(i, 1);
    }
    for (let i = this.banners.length - 1; i >= 0; i--) {
      const b = this.banners[i];
      b.t += dt;
      b.y -= 14 * dt;
      if (b.t >= b.dur) this.banners.splice(i, 1);
    }
    for (let i = this.anillos.length - 1; i >= 0; i--) {
      const a = this.anillos[i];
      a.vida -= dt;
      if (a.vida <= 0) this.anillos.splice(i, 1);
    }
    if (this.temblorT > 0) this.temblorT -= dt;
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 1.6);
  }

  desplazamiento() {
    if (this.temblorT <= 0) return [0, 0];
    const k = this.temblorI * Math.min(1, this.temblorT * 4);
    return [(Math.random() * 2 - 1) * k, (Math.random() * 2 - 1) * k];
  }

  dibujar(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particulas) {
      const a = p.vida / p.max;
      ctx.fillStyle = hexARgba(p.color, a);
      const s = p.tam * (0.5 + a * 0.5);
      ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2);
    }
    for (const r of this.anillos) {
      const k = 1 - r.vida / r.max;
      ctx.strokeStyle = hexARgba(r.color, 1 - k);
      ctx.lineWidth = r.grosor * (1 - k) + 0.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 8 + r.rMax * k, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.textos) {
      const a = Math.min(1, t.vida / (t.max * 0.5));
      ctx.globalAlpha = a;
      ctx.font = fuente(t.tam, 800);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(5,8,22,0.85)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.restore();

    for (const b of this.banners) {
      const alfa = clamp(Math.min(b.t * 6, (b.dur - b.t) * 2.8), 0, 1);
      const esc = 0.65 + 0.35 * easeOutBack(Math.min(1, b.t / 0.24));
      const w = Math.min(340, Math.max(190, b.nombre.length * 12 + 44));
      const h = b.formula ? 54 : 38;
      ctx.save();
      ctx.globalAlpha = alfa;
      ctx.translate(b.x, b.y);
      ctx.scale(esc, esc);
      panel(ctx, -w / 2, -h / 2, w, h, {
        r: 10, fondo: 'rgba(8,12,32,0.92)', borde: b.color, grosor: 2, brillo: 16,
      });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (b.formula) {
        ctx.font = fuente(11, 800);
        ctx.fillStyle = b.color;
        ctx.fillText(b.formula, 0, -11);
      }
      ajustar(ctx, b.nombre, w - 24, 18, 900, undefined, 11);
      textoBrillante(ctx, b.nombre, 0, b.formula ? 10 : 1, '#ffffff', 10);
      ctx.restore();
    }
  }

  dibujarFlash(ctx) {
    if (this.flashA <= 0) return;
    ctx.save();
    ctx.globalAlpha = this.flashA;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, ANCHO, ALTO);
    ctx.restore();
  }
}
