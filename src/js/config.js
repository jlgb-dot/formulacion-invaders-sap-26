// ─────────────────────────────────────────────────────────────
//  VALENCIA INVADERS · Configuración global
// ─────────────────────────────────────────────────────────────

/** Resolución lógica del juego (todo se dibuja en estas coordenadas). */
export const ANCHO = 1280;
export const ALTO = 720;
/** Paso fijo de simulación (60 actualizaciones por segundo). */
export const PASO = 1 / 60;

/** Alturas de las dos franjas del HUD. */
export const VISOR_ALTO = 104;   // Visor de Nomenclatura en Vivo
export const BARRA_ALTO = 44;    // Barra de estado (puntos, escudo, arma…)
/** Distancia sobre el borde inferior del campo a la que los átomos "invaden". */
export const LINEA_PELIGRO = 150;

/** Armas de electrones. delta = cambio en la carga del átomo impactado. */
export const ARMAS = {
  oxida: {
    id: 'oxida', delta: +1, simbolo: '−e⁻', etiqueta: '−e⁻ ARRANCAR', ayuda: '→ catión (+)',
    color: '#ffb020', tecla: '1',
  },
  reduce: {
    id: 'reduce', delta: -1, simbolo: '+e⁻', etiqueta: '+e⁻ APORTAR', ayuda: '→ anión (−)',
    color: '#33e1ff', tecla: '2',
  },
  enlace: {
    id: 'enlace', delta: 0, simbolo: '⚡H/OH', etiqueta: 'CAÑÓN ENLACE', ayuda: '→ acopla grupo',
    color: '#39f08a', tecla: '3', especial: true,
  },
  desintegrador: {
    id: 'desintegrador', delta: 0, simbolo: '✂ RAD', etiqueta: 'DESINTEGRADOR', ayuda: '→ corta grupo',
    color: '#ff52b8', tecla: '4', especial: true,
  },
};

/** Selector de dificultad (velocidad arcade + apoyo pedagógico). */
export const DIFICULTADES = {
  facil: {
    id: 'facil', nombre: 'Fácil', apodo: 'Modo Cadete',
    descripcion: 'Enemigos −30 % · 6 s inestable · pista en tarjeta previa y con tecla [H]',
    velEnemigos: 0.7, cuentaAtras: 6, pildoraEnCombate: true, pistasAlFallar: true,
    objetivoVisibleEnAtomo: true, multMonedas: 1, modoObjetivo: 'iones',
  },
  normal: {
    id: 'normal', nombre: 'Normal', apodo: 'Modo Estándar',
    descripcion: 'Velocidad equilibrada · 4 s de cuenta atrás · píldoras al fallar y en el briefing',
    velEnemigos: 1, cuentaAtras: 4, pildoraEnCombate: false, pistasAlFallar: true,
    objetivoVisibleEnAtomo: false, multMonedas: 1, modoObjetivo: 'formula',
  },
  dificil: {
    id: 'dificil', nombre: 'Difícil', apodo: 'Modo PAU / Leyenda',
    descripcion: 'Enemigos +25 % · 2,5 s de cuenta atrás · sin pistas en combate · QuimiCoins ×1,5',
    velEnemigos: 1.25, cuentaAtras: 2.5, pildoraEnCombate: false, pistasAlFallar: false,
    objetivoVisibleEnAtomo: false, multMonedas: 1.5, modoObjetivo: 'nombre',
  },
};

/** Paleta neón compartida por canvas y CSS. */
export const COLORES = {
  cian: '#5ad1ff',
  magenta: '#ff4fd8',
  ambar: '#ffb020',
  verde: '#39f08a',
  rojo: '#ff3b5c',
  oro: '#ffd23f',
  texto: '#e8f0ff',
  tenue: '#8a9cc8',
};

/** Atributos mejorables en el Hangar (máximo 5 niveles cada uno). */
export const MEJORAS_DEF = [
  { id: 'velocidad', nombre: 'Velocidad', icono: '⚡', desc: 'Propulsores más ágiles para esquivar', base: 30, paso: 25 },
  { id: 'cadencia',  nombre: 'Cadencia',  icono: '🔥', desc: 'Disparos de electrones más rápidos',   base: 35, paso: 30 },
  { id: 'alcance',   nombre: 'Alcance',   icono: '🎯', desc: 'Haces más veloces y de mayor alcance', base: 25, paso: 25 },
  { id: 'escudo',    nombre: 'Escudo',    icono: '🛡', desc: 'Bloques extra de escudo protector',    base: 40, paso: 35 },
  { id: 'drones',    nombre: 'Drones',    icono: '🛸', desc: 'Drones laterales de apoyo IUPAC',      base: 50, paso: 45 },
];

/** Hitos de evolución visual y mecánica de la nave según mejoras totales acumuladas. */
export const HITOS_TRANSFORMACION = [
  { nivel: 0, minMejoras: 0,  nombre: 'Nave Cadete',       color: '#5ad1ff', ventaja: 'Disparo simple estándar' },
  { nivel: 1, minMejoras: 3,  nombre: 'Nave Reactiva',     color: '#b06bff', ventaja: 'Chasis estilizado, doble cañón y estela de plasma' },
  { nivel: 2, minMejoras: 7,  nombre: 'Nave Catalizadora', color: '#39f08a', ventaja: 'Drones laterales acoplados y escudo hexagonal reactivo' },
  { nivel: 3, minMejoras: 12, nombre: 'Super Saiyan',      color: '#ffd23f', ventaja: 'Aura dorada eléctrica y multiplicador de puntos ×2' },
  { nivel: 4, minMejoras: 18, nombre: 'Super Saiyan God',  color: '#ff3b5c', ventaja: 'Aura carmesí divina, Overdrive [F] teledirigido y música épica' },
];

export function costeMejora(id, nivelActual) {
  const def = MEJORAS_DEF.find((m) => m.id === id);
  if (!def || nivelActual >= 5) return null;
  return def.base + nivelActual * def.paso;
}

export function calcularTransformacion(mejoras = {}) {
  const total = Object.values(mejoras).reduce((s, n) => s + (n || 0), 0);
  let nivel = 0;
  for (const h of HITOS_TRANSFORMACION) {
    if (total >= h.minMejoras) nivel = h.nivel;
  }
  return nivel;
}
