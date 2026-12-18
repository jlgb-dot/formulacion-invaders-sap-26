// ─────────────────────────────────────────────────────────────
//  Casas de los Elementos y Portal Cuántico:
//   · Cada Casa representa un elemento del compuesto objetivo
//   · Sus compuertas muestran posibles estados de oxidación/valencias
//   · Acertar libera el átomo al reactor; fallar expulsa un átomo inestable
// ─────────────────────────────────────────────────────────────
import { ANCHO } from '../config.js';
import { elemento, signo, capitalizar, esGrupo, formulaBonita } from '../quimica/quimica.js';
import { TAU, hexARgba, clamp } from '../core/util.js';
import { fuente, panel, ajustar, textoBrillante, rectRedondeado } from '../ui/dibujo.js';

const SENUELOS_ELEMENTO = {
  H: [-1, 0, 1],
  Na: [-1, 1, 2],
  K: [-1, 1, 2],
  Li: [-1, 1, 2],
  Ca: [1, 2, 3],
  Mg: [1, 2, 3],
  Al: [1, 2, 3],
  O: [-2, -1, 2],
  F: [-2, -1, 1],
  Fe: [1, 2, 3],
  Cu: [1, 2, 3],
  Sn: [2, 3, 4],
  Pb: [2, 3, 4],
};

/** Genera 3–5 valencias para las compuertas de una Casa, incluyendo siempre `objetivo`. */
export function generarValenciasCasa(sym, objetivo) {
  const e = elemento(sym);
  const reales = [...e.estadosOx];
  if (!reales.includes(objetivo)) reales.push(objetivo);

  let pool;
  if (reales.length >= 3 && reales.length <= 5) {
    pool = reales;
  } else if (reales.length > 5) {
    // Seleccionar las 4 más cercanas al objetivo + objetivo
    const otras = reales.filter((v) => v !== objetivo).sort((a, b) => Math.abs(a - objetivo) - Math.abs(b - objetivo));
    pool = [objetivo, ...otras.slice(0, 4)];
  } else {
    const base = new Set(reales);
    const senuelos = esGrupo(sym)
      ? (objetivo > 0 ? [-1, 1, 2] : [-3, -2, -1])
      : (SENUELOS_ELEMENTO[sym] || [objetivo - 1, objetivo + 1, -objetivo, objetivo + 2]);
    for (const v of senuelos) {
      if (base.size >= 3) break;
      if (v !== 0 || sym === 'H') base.add(v);
    }
    let delta = 1;
    while (base.size < 3) {
      if (!base.has(objetivo + delta)) base.add(objetivo + delta);
      else if (!base.has(objetivo - delta)) base.add(objetivo - delta);
      delta++;
    }
    pool = [...base];
  }
  return pool.sort((a, b) => a - b);
}

export class CasaElemento {
  constructor({ juego, sym, objetivo, total, x, w = 360 }) {
    this.j = juego;
    this.sym = sym;
    this.e = elemento(sym);
    this.objetivo = objetivo;
    this.total = total;
    this.faltan = total;
    this.x = x; // centro X
    this.w = w;
    this.h = 136;
    this.ry = 40; // desplazamiento bajo campoTop (soporta visor arriba/abajo)
    this.golpeT = 0;

    const valencias = generarValenciasCasa(sym, objetivo);
    this.compuertas = valencias.map((val) => ({
      val,
      x: 0,
      y: 0,
      w: 0,
      h: 38,
      cx: 0,
      bottom: 0,
      flashT: 0,
      flashColor: '#ffffff',
      abiertaT: 0,
    }));
    this.actualizarGeometria();
  }

  get y() {
    return this.j.layout.campoTop + this.ry;
  }

  actualizarGeometria() {
    const y0 = this.y;
    const x0 = this.x - this.w / 2;
    const n = this.compuertas.length;
    const pad = 14;
    const gap = 8;
    const gw = (this.w - pad * 2 - gap * (n - 1)) / n;
    const gy = y0 + this.h - 46;

    this.compuertas.forEach((c, i) => {
      c.w = gw;
      c.h = 38;
      c.x = x0 + pad + i * (gw + gap);
      c.y = gy;
      c.cx = c.x + gw / 2;
      c.bottom = c.y + c.h;
    });
  }

  update(dt) {
    this.golpeT = Math.max(0, this.golpeT - dt);
    for (const c of this.compuertas) {
      c.flashT = Math.max(0, c.flashT - dt);
      c.abiertaT = Math.max(0, c.abiertaT - dt);
    }
    this.actualizarGeometria();
  }

  /** Devuelve la compuerta impactada por la bala (o null). */
  colisionBala(b) {
    this.actualizarGeometria();
    const x0 = this.x - this.w / 2;
    const y0 = this.y;
    if (b.x < x0 - 6 || b.x > x0 + this.w + 6 || b.y < y0 || b.y > y0 + this.h + 8) return null;

    for (const c of this.compuertas) {
      if (b.x >= c.x - 4 && b.x <= c.x + c.w + 4 && b.y >= c.y - 12 && b.y <= c.y + c.h + 8) {
        return c;
      }
    }
    // Si impacta en la parte alta del chasis, asignamos la compuerta horizontalmente más cercana
    let mejor = this.compuertas[0];
    let distMin = Infinity;
    for (const c of this.compuertas) {
      const d = Math.abs(b.x - c.cx);
      if (d < distMin) { distMin = d; mejor = c; }
    }
    return mejor;
  }

  dibujar(ctx, t, dif) {
    this.actualizarGeometria();
    const x0 = this.x - this.w / 2;
    const y0 = this.y;
    const col = this.e.color;
    const completa = this.faltan <= 0;
    const borde = completa ? '#39f08a' : col;
    const pulso = 0.75 + 0.25 * Math.sin(t * 4);

    ctx.save();
    // Halo superior
    const g = ctx.createRadialGradient(this.x, y0 + 48, 10, this.x, y0 + 48, this.w * 0.55);
    g.addColorStop(0, hexARgba(borde, completa ? 0.14 : 0.22));
    g.addColorStop(1, hexARgba(borde, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x0 - 30, y0 - 20, this.w + 60, this.h + 50);

    // Chasis principal
    panel(ctx, x0, y0, this.w, this.h, {
      r: 14,
      fondo: 'rgba(10,16,40,0.92)',
      borde: hexARgba(borde, completa ? 0.85 : 0.65),
      grosor: 2,
      brillo: completa ? 10 : 14,
    });

    // Techo / cartel de la Casa
    ctx.fillStyle = hexARgba(borde, 0.16);
    rectRedondeado(ctx, x0 + 10, y0 + 8, this.w - 20, 24, 7);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fuente(11, 900);
    ctx.fillStyle = completa ? '#39f08a' : borde;
    ctx.fillText(`🏠 CASA DEL ${capitalizar(this.e.nombre).toUpperCase()}`, this.x, y0 + 20);

    // Símbolo / fórmula y contador
    const symTxt = formulaBonita(this.sym);
    ctx.textAlign = 'left';
    ajustar(ctx, symTxt, 96, 32, 900, undefined, 16);
    textoBrillante(ctx, symTxt, x0 + 18, y0 + 60, '#ffffff', 10);

    ctx.textAlign = 'right';
    ctx.font = fuente(14, 800);
    if (completa) {
      ctx.fillStyle = '#39f08a';
      ctx.fillText('✔ COMPLETA', x0 + this.w - 18, y0 + 58);
    } else {
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(`Faltan: ${this.faltan}/${this.total}`, x0 + this.w - 18, y0 + 58);
    }

    // Subtítulo instructivo
    ctx.textAlign = 'left';
    ctx.font = fuente(11, 600);
    ctx.fillStyle = '#8a9cc8';
    ctx.fillText('Dispara a la compuerta de valencia:', x0 + (symTxt.length >= 3 ? 116 : 78), y0 + 62);

    // Compuertas de valencia
    for (const c of this.compuertas) {
      const esCorrecta = c.val === this.objetivo;
      const pistaFacil = dif.objetivoVisibleEnAtomo && esCorrecta && !completa;
      let cb = completa ? 'rgba(90,209,255,0.22)' : 'rgba(90,209,255,0.55)';
      let cf = 'rgba(18,28,64,0.92)';
      if (pistaFacil) {
        cb = hexARgba('#ffd23f', 0.65 + 0.3 * pulso);
        cf = 'rgba(255,210,63,0.16)';
      }
      if (c.flashT > 0) {
        cb = c.flashColor;
        cf = hexARgba(c.flashColor, 0.35);
      }

      panel(ctx, c.x, c.y, c.w, c.h, { r: 8, fondo: cf, borde: cb, grosor: pistaFacil || c.flashT > 0 ? 2.2 : 1.5 });

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = fuente(17, 900);
      ctx.fillStyle = c.flashT > 0 ? '#ffffff' : (pistaFacil ? '#ffd23f' : '#e8f0ff');
      ctx.fillText(signo(c.val), c.cx, c.y + c.h / 2 + 1);
    }

    ctx.restore();
  }
}

export class PortalCuantico {
  constructor(juego) {
    this.j = juego;
    this.t = 0;
    this.dur = 1.35;
  }

  get terminado() {
    return this.t >= this.dur;
  }

  update(dt) {
    this.t += dt;
  }

  dibujar(ctx) {
    const L = this.j.layout;
    const cx = ANCHO / 2;
    const cy = L.campoTop + (L.campoBottom - L.campoTop) * 0.46;
    const k = clamp(this.t / this.dur, 0, 1);
    const rBase = 110 * Math.sin(k * Math.PI * 0.85);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';

    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(12, rBase * 1.35));
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.3, 'rgba(90,209,255,0.75)');
    g.addColorStop(0.7, 'rgba(255,79,216,0.45)');
    g.addColorStop(1, 'rgba(90,209,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(12, rBase * 1.35), 0, TAU);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(this.t * (3 + i * 1.8) * (i % 2 ? 1 : -1));
      ctx.strokeStyle = i === 1 ? '#ff4fd8' : '#5ad1ff';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 16]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, rBase * (0.45 + i * 0.25)), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fuente(14, 900);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PORTAL CUÁNTICO ABIERTO', 0, Math.max(54, rBase + 26));
    ctx.restore();
  }
}

/** Construye una CasaElemento por cada especie distinta del compuesto objetivo. */
export function construirCasas(juego, compuesto, unidades) {
  const porElemento = new Map();
  for (const a of compuesto.atomos || []) {
    const prev = porElemento.get(a.el);
    if (prev) prev.total += a.n * unidades;
    else porElemento.set(a.el, { sym: a.el, objetivo: a.no, total: a.n * unidades });
  }

  const lista = [...porElemento.values()];
  const n = lista.length;
  const margen = 70;
  const gap = 36;
  const w = Math.min(440, Math.floor((ANCHO - margen * 2 - gap * Math.max(0, n - 1)) / Math.max(1, n)));
  const anchoTotal = n * w + Math.max(0, n - 1) * gap;
  const xInicio = (ANCHO - anchoTotal) / 2 + w / 2;

  return lista.map((item, i) => new CasaElemento({
    juego,
    sym: item.sym,
    objetivo: item.objetivo,
    total: item.total,
    x: xInicio + i * (w + gap),
    w,
  }));
}
