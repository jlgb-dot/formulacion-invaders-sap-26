// ─────────────────────────────────────────────────────────────
//  Motor químico: nombres en vivo de especies, ventanas de
//  estabilidad, consejos mnemotécnicos y formato de fórmulas.
//  Criterio: IUPAC 2005 (ed. española) adaptado a la PAU Andalucía.
// ─────────────────────────────────────────────────────────────

let DB = {};
let GRUPOS = {};

export function registrarElementos(db) {
  DB = db;
}

export function registrarGrupos(db) {
  GRUPOS = db || {};
}

export const esGrupo = (sym) => Boolean(GRUPOS[sym]);

export function elemento(sym) {
  const e = DB[sym] || GRUPOS[sym];
  if (!e) throw new Error(`Especie desconocida: ${sym}`);
  return e;
}

const METALES = new Set(['alcalino', 'alcalinoterreo', 'transicion', 'metal_p']);
export const esMetal = (e) => METALES.has(e.categoria);

// ── Formato tipográfico ─────────────────────────────────────
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };

export const aSuperindice = (s) => [...String(s)].map((c) => SUP[c] ?? c).join('');
export const aSubindice = (s) => [...String(s)].map((c) => SUB[c] ?? c).join('');
export const capitalizar = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Carga iónica en superíndice: 3 → "³⁺", −1 → "⁻". */
export function cargaSup(q) {
  if (!q) return '';
  const n = Math.abs(q);
  return aSuperindice(`${n === 1 ? '' : n}${q > 0 ? '+' : '-'}`);
}

/** Carga en texto plano para insignias: 2 → "2+", −1 → "−". */
export function cargaTexto(q) {
  if (!q) return '0';
  const n = Math.abs(q);
  return `${n === 1 ? '' : n}${q > 0 ? '+' : '−'}`;
}

/** Número de oxidación con signo delante: −3 → "−3". */
export function signo(q) {
  if (q > 0) return `+${q}`;
  if (q < 0) return `−${-q}`;
  return '0';
}

export function romano(n) {
  return ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][n] ?? String(n);
}

/**
 * Convierte una fórmula plana en tipográfica: "Al2O3" → "Al₂O₃".
 * Admite paréntesis y "^" para cargas: "NH4^+" → "NH₄⁺". Los coeficientes iniciales no se tocan.
 */
export function formulaBonita(f) {
  let out = '';
  let prev = '';
  let enSub = false;
  let enSup = false;
  for (const c of String(f)) {
    if (c === '^') { enSup = true; enSub = false; prev = c; continue; }
    if (enSup) {
      if (c === ' ') { enSup = false; out += c; } else out += SUP[c] ?? c;
      prev = c;
      continue;
    }
    const esDigito = c >= '0' && c <= '9';
    if (esDigito && (enSub || /[A-Za-z)\]]/.test(prev))) {
      out += SUB[c];
      enSub = true;
    } else {
      out += c;
      enSub = false;
    }
    prev = c;
  }
  return out;
}

/** Texto de un ion/átomo objetivo: ionico → "Fe³⁺", covalente → "N(−3)". */
export function etiquetaEspecie(sym, q, enlace = 'ionico') {
  const base = formulaBonita(sym);
  if (esGrupo(sym)) return `${base}${cargaSup(q)}`;
  if (enlace === 'covalente') return `${base}(${signo(q)})`;
  return `${base}${cargaSup(q)}`;
}

/** "Fe³⁺ + 3 Cl⁻" o "N(−3) + 3 H(+1)" para una unidad fórmula (o grupo en orgánica). */
export function ionesTexto(compuesto) {
  if (compuesto?.tipo === 'organico' || !compuesto?.atomos?.length) {
    return compuesto?.grupoPrincipal || 'Química del carbono';
  }
  const enlace = compuesto.tipoEnlace || 'ionico';
  return compuesto.atomos
    .map((a) => `${a.n > 1 ? `${a.n} ` : ''}${etiquetaEspecie(a.el, a.no, enlace)}`)
    .join(' + ');
}

// ── Descripción en vivo de una especie ──────────────────────
/**
 * Devuelve el texto del Visor de Nomenclatura para un átomo con carga / n.o. `q`.
 * estado: 'neutro' | 'habitual' | 'transitorio'
 */
export function describir(sym, q, enlace = 'ionico') {
  if (esGrupo(sym)) {
    const g = GRUPOS[sym];
    const bon = formulaBonita(sym);
    const lista = g.estadosOx.map(signo).join(', ');
    if (q === 0) {
      return {
        titulo: bon,
        nombre: `Grupo ${g.nombre} (sin carga)`,
        detalle: `Acopla su carga (${lista}) con Rayo o Cañón de Enlace [3]`,
        estado: 'neutro',
      };
    }
    const habitual = g.estadosOx.includes(q);
    if (habitual) {
      const partes = [g.aditivo ? `IUPAC: ${g.aditivo}` : '', g.acido ? `De ${g.acido}` : '', g.pista || ''].filter(Boolean);
      return {
        titulo: bon + cargaSup(q),
        nombre: `${q > 0 ? 'Catión' : 'Ion'} ${g.nombre}`,
        detalle: partes.join(' · ') || `Carga habitual: ${lista}`,
        estado: 'habitual',
      };
    }
    return {
      titulo: bon + cargaSup(q),
      nombre: `Grupo ${g.nombre} (${cargaTexto(q)})`,
      detalle: `⚠ Carga habitual: ${lista}`,
      estado: 'transitorio',
    };
  }

  const e = elemento(sym);
  const n = e.nombre;
  const lista = e.estadosOx.map(signo).join(', ');

  if (enlace === 'covalente') {
    if (q === 0) {
      return { titulo: sym, nombre: `${capitalizar(n)} · n.º de oxidación 0`, detalle: `Átomo neutro: ${e.z} protones y ${e.z} electrones · estados habituales: ${lista}`, estado: 'neutro' };
    }
    const habitual = e.estadosOx.includes(q);
    return {
      titulo: `${sym} ${signo(q)}`,
      nombre: `${capitalizar(n)} con n.º de oxidación ${signo(q)}`,
      detalle: habitual
        ? `Estado habitual del ${n} (${lista}) · enlace covalente: no es un ion real`
        : `⚠ ${signo(q)} no es un estado habitual del ${n} (${lista})`,
      estado: habitual ? 'habitual' : 'transitorio',
    };
  }

  const titulo = sym + cargaSup(q);
  const base = `${e.z} p⁺ · ${e.z - q} e⁻`;

  if (q === 0) {
    return { titulo, nombre: `Átomo de ${n}`, detalle: `Neutro: ${base} · estados habituales: ${lista}`, estado: 'neutro' };
  }

  if (q > 0) {
    if (sym === 'H' && q === 1) {
      return { titulo, nombre: 'Catión hidrón', detalle: `IUPAC 2005: hidrón = H⁺ genérico · hidrógeno(1+) · ${base}`, estado: 'habitual' };
    }
    const habitual = e.estadosOx.includes(q);
    if (habitual && esMetal(e)) {
      const positivos = e.estadosOx.filter((x) => x > 0);
      const unico = positivos.length === 1;
      const partes = [`IUPAC: ${n}(${q}+)`];
      if (!unico) partes.push(`Stock: ${n}(${romano(q)})`);
      const t = e.trad?.[q];
      if (t) partes.push(`Trad.: ion ${t}`);
      return { titulo, nombre: unico ? `Catión ${n}` : `Catión ${n}(${q}+)`, detalle: `${partes.join(' · ')} · ${base}`, estado: 'habitual' };
    }
    return {
      titulo,
      nombre: `Catión ${n}(${q}+)`,
      detalle: habitual ? `${base}` : `⚠ Carga no habitual para el ${n} (${lista}) · ${base}`,
      estado: habitual ? 'habitual' : 'transitorio',
    };
  }

  // q < 0
  const minNeg = Math.min(...e.estadosOx);
  if (e.anion && q === minNeg) {
    return { titulo, nombre: `Anión ${e.anion}`, detalle: `IUPAC: ${e.anion}(${-q}−) · octeto completo · ${base}`, estado: 'habitual' };
  }
  if (e.anion && minNeg < 0 && q > minNeg) {
    const faltan = q - minNeg;
    return {
      titulo,
      nombre: `${capitalizar(n)} con ${-q} e⁻ extra`,
      detalle: `Le falta${faltan > 1 ? 'n' : ''} ${faltan} e⁻ para ser ${e.anion} (${sym}${cargaSup(minNeg)}) · ${base}`,
      estado: 'transitorio',
    };
  }
  return { titulo, nombre: `Anión ${n}(${-q}−)`, detalle: `⚠ Especie inestable · ${base}`, estado: 'transitorio' };
}

/**
 * Rango de cargas/n.o. en que un átomo puede existir sin volverse inestable.
 *  - Iónico: los metales solo pierden e⁻ (0…máx), los no metales solo ganan (mín…0), el H ambos.
 *  - Covalente: entre el mínimo y el máximo de sus estados de oxidación habituales.
 */
export function ventana(sym, enlace = 'ionico') {
  if (esGrupo(sym)) {
    const ox = GRUPOS[sym].estadosOx;
    return [Math.min(0, ...ox), Math.max(0, ...ox)];
  }
  const e = elemento(sym);
  const ox = e.estadosOx;
  if (enlace === 'covalente') return [Math.min(0, ...ox), Math.max(0, ...ox)];
  if (sym === 'H') return [-1, 1];
  if (esMetal(e)) return [0, Math.max(0, ...ox)];
  return [Math.min(0, ...ox), 0];
}

/** Refuerzo positivo cuando una especie se vuelve inestable. */
export function consejoInestable(sym, q, enlace = 'ionico') {
  if (esGrupo(sym)) {
    const g = GRUPOS[sym];
    return g.pista || `El grupo ${formulaBonita(sym)} (${g.nombre}) tiene carga ${g.estadosOx.map(signo).join(', ')}. Usa el Cañón de Enlace [3] o +e⁻/−e⁻.`;
  }
  const e = elemento(sym);
  const n = e.nombre;
  const lista = e.estadosOx.map(signo).join(', ');
  const [min, max] = ventana(sym, enlace);

  if (sym === 'H') return 'El H solo puede ser H⁺ (+1) o H⁻ (−1, hidruro). Con metales actúa con −1; con no metales, con +1.';
  if (esMetal(e) && q < 0) return `Los metales PIERDEN electrones y forman cationes. «Ca+ión» lleva una «t» que parece un «+». Usa el rayo −e⁻ con el ${n}.`;
  if (esMetal(e) && q > max) return `El ${n} llega como máximo a +${max}. Sus valencias: ${lista}.`;
  if (enlace === 'ionico' && q > 0) return `Los no metales ADQUIEREN electrones: «A-nión» empieza por «A» de Adquiere. El ${n} forma ${e.anion} (${sym}${cargaSup(Math.min(...e.estadosOx))}).`;
  if (q < min) return `El ${n} completa su octeto con ${signo(min)}: no admite más electrones (${e.anion || 'anión'}).`;
  if (q > max) return `El n.º de oxidación máximo del ${n} es ${signo(max)}. Estados habituales: ${lista}.`;
  return `Revisa las valencias del ${n}: ${lista}.`;
}

// ── Nombres de compuestos ───────────────────────────────────
/** Fórmula y nombre que se muestran como OBJETIVO de la oleada. */
export function objetivoDe(c) {
  if (c.tipo === 'organico') {
    return {
      formula: c.formula,
      nombre: c.nombreObjetivo || c.nombres?.iupac || c.nombres?.aceptado || c.nombres?.tradicional || '',
    };
  }
  if (c.objetivoAcuoso && c.nombres.acuosa) {
    return { formula: c.formulaAcuosa || `${c.formula}(ac)`, nombre: c.nombres.acuosa };
  }
  if (c.formulaAcuosa) {
    return {
      formula: c.formula,
      nombre: c.nombreObjetivo || c.nombres.aceptado || c.nombres.composicion || c.nombres.progenitor,
    };
  }
  return {
    formula: c.formula,
    nombre: c.nombreObjetivo || c.nombres.stock || c.nombres.aceptado || c.nombres.progenitor || c.nombres.composicion || c.nombres.iupac,
  };
}

/** Secuencia ordenada de símbolos de la fórmula: "NH₃" → "N → H → H → H". */
export function secuenciaFormula(c) {
  if (c?.tipo === 'organico' || !c?.atomos?.length) {
    return (c?.pasos || []).map((p) => p.objetivo).join(' → ');
  }
  const lista = [];
  for (const a of c.atomos || []) {
    const bon = formulaBonita(a.el);
    for (let i = 0; i < a.n; i++) lista.push(bon);
  }
  return lista.join(' → ');
}

const ETIQUETAS_NOMBRE = [
  ['iupac', 'IUPAC 2005 (Orgánica)'],
  ['composicion', 'Composición (prefijos)'],
  ['stock', 'N.º de oxidación (Stock)'],
  ['hidrogeno', 'Hidrógeno (IUPAC 2005)'],
  ['progenitor', 'Hidruro progenitor'],
  ['aceptado', 'Nombre aceptado'],
  ['tradicional', 'Tradicional'],
  ['acuosa', 'Disolución acuosa'],
];

/** Filas [etiqueta, valor, nota] para la tarjeta de compuesto ensamblado. */
export function filasNombres(c) {
  const filas = [];
  for (const [clave, etiquetaNombre] of ETIQUETAS_NOMBRE) {
    const valor = c.nombres?.[clave];
    if (!valor) continue;
    let et = etiquetaNombre;
    let nota = '';
    if (clave === 'tradicional' && c.tradicionalEnDesuso) nota = 'en desuso';
    if (clave === 'acuosa') et = `Disolución acuosa · ${formulaBonita(c.formulaAcuosa || `${c.formula}(ac)`)}`;
    filas.push([et, valor, nota]);
  }
  return filas;
}

/** Número de electrones de valencia que se dibujan en la órbita del átomo. */
export function electronesVisibles(sym, q) {
  if (esGrupo(sym)) {
    const g = GRUPOS[sym];
    const obj = g.estadosOx[0] || 1;
    const n = Math.max(1, Math.min(8, Math.abs(q || obj)));
    return { n, lleno: q !== 0 && g.estadosOx.includes(q) };
  }
  const e = elemento(sym);
  const n = (e.ve ?? 0) - q;
  if (n <= 0 && q > 0) {
    // Cationes de los grupos 1, 2 y 13 quedan con la capa anterior completa (configuración de gas noble).
    const gasNoble = [1, 2, 13].includes(e.grupo) && e.categoria !== 'hidrogeno';
    if (gasNoble) return { n: e.periodo === 2 ? 2 : 8, lleno: true };
    return { n: 0, lleno: false };
  }
  const lleno = n === 8 || (sym === 'H' && n === 2);
  return { n: Math.max(0, n), lleno };
}
