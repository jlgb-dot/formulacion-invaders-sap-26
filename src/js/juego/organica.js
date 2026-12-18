// ─────────────────────────────────────────────────────────────
//  Combate de Formulación Orgánica (Fases 8–15) + Desintegrador:
//   · Muestra la fórmula semidesarrollada coloreada por roles
//     (cadena principal, insaturaciones, sustituyentes, grupo)
//   · Presenta placas disparables en 2 pasos:
//     Paso 1: Cadena / localizador / prioridad de grupo
//     Paso 2: Nombre IUPAC 2005 correcto
//   · Acertar desintegra la placa y avanza el Reactor;
//     fallar libera un radical inestable con cuenta atrás.
// ─────────────────────────────────────────────────────────────
import { ANCHO } from '../config.js';
import { formulaBonita } from '../quimica/quimica.js';
import { barajar, hexARgba } from '../core/util.js';
import { fuente, panel, ajustar, textoBrillante, rectRedondeado, envolver } from '../ui/dibujo.js';

const COLORES_ROL = {
  cadena: '#eaf6ff',
  insat: '#ffb020',
  grupo: '#39f08a',
  radical: '#ff52b8',
  anillo: '#5ad1ff',
};

const PATRON_TOKEN = /(=|≡|\([^)]+\)|HOOC|COOH|CONH2|COO|OHC|CHO|CO|NH2|H2N|NO2|CN|HO-|OH|C6H[456]|Br|Cl|F|I|-O-|CH[23]?|C|-|,)/g;

/** Segmenta una fórmula orgánica semidesarrollada en piezas con color semántico. */
export function segmentarFormulaOrganica(formula) {
  const txt = String(formula || '');
  const out = [];
  let ult = 0;
  let m;
  PATRON_TOKEN.lastIndex = 0;
  while ((m = PATRON_TOKEN.exec(txt)) !== null) {
    if (m.index > ult) out.push({ txt: txt.slice(ult, m.index), rol: 'cadena' });
    const t = m[0];
    let rol = 'cadena';
    if (t === '=' || t === '≡') rol = 'insat';
    else if (t.startsWith('(') || /^(Br|Cl|F|I)$/.test(t)) rol = 'radical';
    else if (/^(HOOC|COOH|CONH2|COO|OHC|CHO|CO|NH2|H2N|NO2|CN|HO-|OH|-O-)$/.test(t)) rol = 'grupo';
    else if (/^C6H[456]$/.test(t)) rol = 'anillo';
    out.push({ txt: t, rol });
    ult = m.index + t.length;
  }
  if (ult < txt.length) out.push({ txt: txt.slice(ult), rol: 'cadena' });
  return out;
}

/** Dibuja una fórmula orgánica centrada con código de colores por función/enlace. */
export function dibujarFormulaOrganica(ctx, formula, cx, y, maxW) {
  const partes = segmentarFormulaOrganica(formula).map((p) => ({
    txt: formulaBonita(p.txt),
    col: COLORES_ROL[p.rol] || '#eaf6ff',
  }));
  const completo = partes.map((p) => p.txt).join('');
  ctx.save();
  ajustar(ctx, completo, maxW, 34, 900, undefined, 16);
  const anchoTotal = ctx.measureText(completo).width;
  let x = cx - anchoTotal / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const p of partes) {
    ctx.shadowColor = hexARgba(p.col, 0.55);
    ctx.shadowBlur = p.col === '#eaf6ff' ? 4 : 10;
    ctx.fillStyle = p.col;
    ctx.fillText(p.txt, x, y);
    x += ctx.measureText(p.txt).width;
  }
  ctx.restore();
}

export class RetoOrganico {
  constructor(juego, compuesto) {
    this.j = juego;
    this.c = compuesto;
    this.pasos = compuesto.pasos || [];
    this.pasoIdx = 0;
    this.ry = 18;
    this.golpeT = 0;
    this.completado = false;
    this.placas = [];
    this.cargarPaso(0);
  }

  get y() {
    return this.j.layout.campoTop + this.ry;
  }

  get totalPasos() {
    return this.pasos.length;
  }

  get pasoActual() {
    return this.pasos[this.pasoIdx] || null;
  }

  cargarPaso(idx) {
    this.pasoIdx = idx;
    const p = this.pasos[idx];
    if (!p) {
      this.placas = [];
      return;
    }
    const opciones = barajar([...(p.opciones || [])]);
    this.placas = opciones.map((texto, i) => ({
      indice: i,
      letra: ['A', 'B', 'C', 'D'][i] || String(i + 1),
      texto,
      correcta: texto === p.objetivo,
      esTrampa: Boolean(p.trampa && texto === p.trampa),
      x: 0,
      y: 0,
      w: 360,
      h: 72,
      cx: 0,
      bottom: 0,
      flashT: 0,
      flashColor: '#ffffff',
      resuelta: false,
    }));
    this.actualizarGeometria();
  }

  actualizarGeometria() {
    const n = this.placas.length;
    if (!n) return;
    const gap = 24;
    const w = Math.min(370, (ANCHO - 96 - gap * (n - 1)) / n);
    const totalW = n * w + (n - 1) * gap;
    const x0 = ANCHO / 2 - totalW / 2;
    const py = this.y + 158;
    for (let i = 0; i < n; i++) {
      const pl = this.placas[i];
      pl.w = w;
      pl.x = x0 + i * (w + gap);
      pl.y = py;
      pl.cx = pl.x + w / 2;
      pl.bottom = pl.y + pl.h;
    }
  }

  placaCorrecta() {
    return this.placas.find((p) => p.correcta) || null;
  }

  colisionBala(b) {
    this.actualizarGeometria();
    for (const pl of this.placas) {
      if (pl.resuelta) continue;
      if (b.x >= pl.x - 6 && b.x <= pl.x + pl.w + 6 && b.y >= pl.y && b.y <= pl.bottom + 8) {
        return pl;
      }
    }
    return null;
  }

  avanzar() {
    if (this.pasoIdx + 1 < this.pasos.length) {
      this.cargarPaso(this.pasoIdx + 1);
      return false;
    }
    this.completado = true;
    return true;
  }

  update(dt) {
    this.golpeT = Math.max(0, this.golpeT - dt);
    this.actualizarGeometria();
    for (const pl of this.placas) {
      pl.flashT = Math.max(0, pl.flashT - dt);
    }
  }

  dibujar(ctx, t, dif) {
    this.actualizarGeometria();
    const y0 = this.y;
    const w = 980;
    const h = 142;
    const x0 = ANCHO / 2 - w / 2;
    const borde = '#ff52b8';
    const pulso = 0.5 + 0.5 * Math.sin(t * 5);

    ctx.save();
    // Panel central con la molécula orgánica
    panel(ctx, x0, y0, w, h, {
      r: 16,
      fondo: 'rgba(10,14,36,0.92)',
      borde: hexARgba(borde, this.golpeT > 0 ? 0.95 : 0.65),
      grosor: 2,
      brillo: this.golpeT > 0 ? 22 : 12,
    });

    // Barra superior de categoría + paso
    ctx.fillStyle = hexARgba(borde, 0.14);
    rectRedondeado(ctx, x0 + 12, y0 + 10, w - 24, 24, 7);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.font = fuente(11, 900);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff8ad4';
    ctx.fillText(`✂ DESINTEGRADOR ORGÁNICO · PASO ${this.pasoIdx + 1}/${this.totalPasos}`, x0 + 24, y0 + 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5ad1ff';
    ctx.fillText((this.c.grupoPrincipal || 'QUÍMICA DEL CARBONO').toUpperCase(), x0 + w - 24, y0 + 22);

    // Fórmula semidesarrollada con código de colores
    dibujarFormulaOrganica(ctx, this.c.formula, ANCHO / 2, y0 + 70, w - 80);

    // Pregunta del paso actual + leyenda cromática compacta
    const p = this.pasoActual;
    ctx.textAlign = 'center';
    ctx.font = fuente(15, 800);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(p?.pregunta || '', ANCHO / 2, y0 + 112);

    ctx.font = fuente(10.5, 700);
    const leyenda = [
      ['■ Cadena', COLORES_ROL.cadena],
      ['  ·  ', '#6f7fa8'],
      ['= / ≡ Insaturación', COLORES_ROL.insat],
      ['  ·  ', '#6f7fa8'],
      ['■ Radical/Halógeno', COLORES_ROL.radical],
      ['  ·  ', '#6f7fa8'],
      ['■ Grupo funcional', COLORES_ROL.grupo],
    ];
    const totalLey = leyenda.reduce((s, [tx]) => s + ctx.measureText(tx).width, 0);
    let lx = ANCHO / 2 - totalLey / 2;
    ctx.textAlign = 'left';
    for (const [tx, col] of leyenda) {
      ctx.fillStyle = col;
      ctx.fillText(tx, lx, y0 + 131);
      lx += ctx.measureText(tx).width;
    }

    // Placas disparables con las opciones
    for (const pl of this.placas) {
      const pistaFacil = dif.objetivoVisibleEnAtomo && pl.correcta;
      let cb = 'rgba(90,209,255,0.58)';
      let cf = 'rgba(14,22,52,0.94)';
      if (pistaFacil) {
        cb = hexARgba('#ffd23f', 0.68 + 0.3 * pulso);
        cf = 'rgba(255,210,63,0.14)';
      }
      if (pl.flashT > 0) {
        cb = pl.flashColor;
        cf = hexARgba(pl.flashColor, 0.35);
      }

      panel(ctx, pl.x, pl.y, pl.w, pl.h, {
        r: 12, fondo: cf, borde: cb, grosor: pistaFacil || pl.flashT > 0 ? 2.4 : 1.6,
        brillo: pistaFacil ? 12 : 6,
      });

      // Badge tecla/opción [A], [B], [C]
      ctx.fillStyle = hexARgba(pistaFacil ? '#ffd23f' : '#ff52b8', 0.22);
      rectRedondeado(ctx, pl.x + 10, pl.y + 10, 26, 20, 6);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = fuente(11, 900);
      ctx.fillStyle = pistaFacil ? '#ffd23f' : '#ff8ad4';
      ctx.fillText(pl.letra, pl.x + 23, pl.y + 20);

      // Texto de la opción (soporta 1 o 2 líneas si es largo)
      const maxTxtW = pl.w - 30;
      ctx.font = fuente(16, 800);
      const lineas = envolver(ctx, pl.texto, maxTxtW).slice(0, 2);
      ctx.fillStyle = pl.flashT > 0 ? '#ffffff' : (pistaFacil ? '#fff3a1' : '#eaf2ff');
      if (lineas.length <= 1) {
        ajustar(ctx, pl.texto, maxTxtW, 17, 800, undefined, 12);
        ctx.fillText(pl.texto, pl.cx, pl.y + pl.h / 2 + 4);
      } else {
        ctx.font = fuente(13.5, 800);
        ctx.fillText(lineas[0], pl.cx, pl.y + pl.h / 2 - 4);
        ctx.fillText(lineas[1], pl.cx, pl.y + pl.h / 2 + 15);
      }
    }
    ctx.restore();
  }
}
