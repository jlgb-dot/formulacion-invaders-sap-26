// Utilidades de dibujo en canvas compartidas por el HUD y las entidades.
import { TAU } from '../core/util.js';

export const FUENTE = "'Segoe UI', 'Trebuchet MS', system-ui, sans-serif";
export const MONO = "'Cascadia Mono', 'Consolas', 'Courier New', monospace";

export function fuente(tam, peso = 600, familia = FUENTE) {
  return `${peso} ${tam}px ${familia}`;
}

/** Ajusta el tamaño de fuente hasta que el texto quepa en maxW. Devuelve el tamaño final. */
export function ajustar(ctx, texto, maxW, tam, peso = 600, familia = FUENTE, min = 10) {
  let t = tam;
  ctx.font = fuente(t, peso, familia);
  while (t > min && ctx.measureText(texto).width > maxW) {
    t -= 1;
    ctx.font = fuente(t, peso, familia);
  }
  return t;
}

export function rectRedondeado(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, { r = 12, fondo = 'rgba(8,12,32,0.88)', borde = 'rgba(90,209,255,0.55)', grosor = 1.5, brillo = 0 } = {}) {
  ctx.save();
  rectRedondeado(ctx, x, y, w, h, r);
  ctx.fillStyle = fondo;
  ctx.fill();
  if (borde) {
    if (brillo) { ctx.shadowColor = borde; ctx.shadowBlur = brillo; }
    ctx.strokeStyle = borde;
    ctx.lineWidth = grosor;
    ctx.stroke();
  }
  ctx.restore();
}

export function textoBrillante(ctx, texto, x, y, color, blur = 14) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  ctx.fillText(texto, x, y);
  ctx.restore();
}

/** Parte un texto en líneas que no superen maxW (con la fuente ya fijada en ctx). */
export function envolver(ctx, texto, maxW) {
  const palabras = texto.split(/\s+/);
  const lineas = [];
  let actual = '';
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (ctx.measureText(prueba).width > maxW && actual) {
      lineas.push(actual);
      actual = p;
    } else {
      actual = prueba;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

export function circulo(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

/** Etiqueta pequeña en mayúsculas con espaciado (estilo HUD). */
export function etiqueta(ctx, texto, x, y, color = '#7f8fc0', alinear = 'left') {
  ctx.save();
  ctx.font = fuente(11, 800);
  ctx.fillStyle = color;
  ctx.textAlign = alinear;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
  ctx.fillText(texto.toUpperCase(), x, y);
  ctx.restore();
}
