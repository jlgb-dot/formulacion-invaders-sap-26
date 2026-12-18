// Fondo espacial por bioma: nebulosa cacheada por fase, estrellas en 3 capas
// de paralaje y motivo ambiental sutil específico del nivel.
import { ANCHO, ALTO } from '../config.js';
import { TAU, hexARgba } from '../core/util.js';
import { BIOMA_MENU, obtenerBioma } from './biomas.js';

export class Fondo {
  constructor() {
    this.t = 0;
    this.velocidad = 1;
    this.bioma = BIOMA_MENU;
    this.cacheNebulosas = new Map();
    this.capas = [
      { n: 110, v: 14, tam: 1, a: 0.45 },
      { n: 55, v: 38, tam: 1.6, a: 0.7 },
      { n: 22, v: 85, tam: 2.4, a: 1 },
    ].map((c) => ({
      ...c,
      estrellas: Array.from({ length: c.n }, () => ({
        x: Math.random() * ANCHO, y: Math.random() * ALTO, fase: Math.random() * TAU,
      })),
    }));
    this.nebulosa = this.obtenerNebulosa(this.bioma);
  }

  setBioma(faseId) {
    this.bioma = obtenerBioma(faseId);
    this.nebulosa = this.obtenerNebulosa(this.bioma);
  }

  obtenerNebulosa(b) {
    const key = String(b.id);
    if (this.cacheNebulosas.has(key)) return this.cacheNebulosas.get(key);

    const c = document.createElement('canvas');
    c.width = ANCHO;
    c.height = ALTO;
    const g = c.getContext('2d');
    const fondo = g.createLinearGradient(0, 0, 0, ALTO);
    fondo.addColorStop(0, b.cielo[0]);
    fondo.addColorStop(0.55, b.cielo[1]);
    fondo.addColorStop(1, b.cielo[2]);
    g.fillStyle = fondo;
    g.fillRect(0, 0, ANCHO, ALTO);

    for (const [x, y, r, col] of b.manchas) {
      const rg = g.createRadialGradient(x * ANCHO, y * ALTO, 0, x * ANCHO, y * ALTO, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, ANCHO, ALTO);
    }
    this.cacheNebulosas.set(key, c);
    return c;
  }

  update(dt) {
    this.t += dt;
    for (const capa of this.capas) {
      for (const e of capa.estrellas) {
        e.y += capa.v * this.velocidad * dt;
        if (e.y > ALTO) { e.y -= ALTO; e.x = Math.random() * ANCHO; }
      }
    }
  }

  dibujarMotivo(ctx) {
    const b = this.bioma;
    const col = hexARgba(b.acento, 0.065);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 2;

    switch (b.motivo) {
      case 'corrientes': {
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          const y0 = 150 + i * 130;
          ctx.moveTo(0, y0);
          for (let x = 0; x <= ANCHO; x += 80) {
            ctx.lineTo(x, y0 + Math.sin(x * 0.008 + this.t * 0.7 + i) * 28);
          }
          ctx.stroke();
        }
        break;
      }
      case 'brasas': {
        for (let i = 0; i < 18; i++) {
          const x = ((i * 197 + this.t * 14) % (ANCHO + 40)) - 20;
          const y = ALTO - ((i * 131 + this.t * (28 + (i % 5) * 8)) % (ALTO + 40));
          ctx.beginPath();
          ctx.arc(x, y, 2 + (i % 3), 0, TAU);
          ctx.fill();
        }
        break;
      }
      case 'cristales':
      case 'prismas': {
        const lados = b.motivo === 'cristales' ? 4 : 3;
        for (let i = 0; i < 5; i++) {
          ctx.save();
          ctx.translate(160 + i * 240, 220 + ((i % 2) * 260) + Math.sin(this.t * 0.4 + i) * 18);
          ctx.rotate(this.t * 0.14 * (i % 2 ? 1 : -1) + i);
          ctx.beginPath();
          for (let k = 0; k < lados; k++) {
            const a = (k * TAU) / lados;
            const r = 46 + (i % 2) * 22;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case 'hexagonos':
      case 'benceno': {
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.translate(220 + i * 280, 240 + (i % 2) * 220);
          ctx.rotate(this.t * 0.08 + i);
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * TAU) / 6;
            const r = 64;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.stroke();
          if (b.motivo === 'benceno') {
            ctx.beginPath();
            ctx.arc(0, 0, 38, 0, TAU);
            ctx.stroke();
          }
          ctx.restore();
        }
        break;
      }
      case 'burbujas':
      case 'halos': {
        for (let i = 0; i < 12; i++) {
          const x = (i * 117 + Math.sin(this.t * 0.6 + i) * 35) % ANCHO;
          const y = ALTO - ((i * 97 + this.t * (22 + (i % 4) * 7)) % (ALTO + 60));
          ctx.beginPath();
          ctx.arc(x, y, 12 + (i % 4) * 9, 0, TAU);
          ctx.stroke();
        }
        break;
      }
      case 'ondas':
      case 'vortice': {
        ctx.translate(ANCHO / 2, ALTO / 2);
        const maxAnillos = b.motivo === 'vortice' ? 5 : 4;
        for (let i = 1; i <= maxAnillos; i++) {
          const r = ((i * 120 + this.t * 28) % 520) + 40;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.stroke();
        }
        break;
      }
      case 'cadenas': {
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const x = i * 100 - ((this.t * 16) % 100);
          const y = 360 + (i % 2 ? -35 : 35);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        break;
      }
      default: {
        ctx.translate(ANCHO / 2, ALTO / 2);
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate(this.t * 0.05 + (i * TAU) / 3);
          ctx.beginPath();
          ctx.ellipse(0, 0, 520, 150, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }
    }
    ctx.restore();
  }

  dibujar(ctx) {
    ctx.drawImage(this.nebulosa, 0, 0);
    this.dibujarMotivo(ctx);

    const rgb = this.bioma.estrellaRgb || '220,235,255';
    for (const capa of this.capas) {
      for (const e of capa.estrellas) {
        const parpadeo = 0.65 + 0.35 * Math.sin(this.t * 3 + e.fase);
        ctx.fillStyle = `rgba(${rgb},${capa.a * parpadeo})`;
        const s = capa.tam;
        ctx.fillRect(e.x, e.y, s, s * (1 + this.velocidad * 0.6));
      }
    }
  }
}
