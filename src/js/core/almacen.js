// Persistencia automática en localStorage (ajustes, progreso, dinero y mejoras).
import { costeMejora, calcularTransformacion } from '../config.js';

const CLAVE = 'valencia-invaders:v1';

const POR_DEFECTO = {
  version: 1,
  ajustes: {
    dificultad: 'normal',   // 'facil' | 'normal' | 'dificil'
    visor: 'arriba',        // 'arriba' | 'abajo'
    sonido: true,
    musica: true,
  },
  progreso: {
    quimicoins: 0,
    faseDesbloqueada: 0,    // fase más alta accesible en Modo Historia
    creditos: 2,            // créditos arcade para continuar si agotas escudo
    creditosGanadosFase: {},// máx. +1 crédito extra por fase excelente
    enCurso: false,         // indica si existe una partida en marcha
    records: {},            // { [faseId]: mejorPuntuacion }
    completadas: {},        // { [faseId]: { estrellas, perfectas, fecha } }
  },
  mejoras: {                // Sprint 4: Hangar
    velocidad: 0, cadencia: 0, alcance: 0, escudo: 0, drones: 0,
  },
  municion: {               // Sprint 3-5: munición especial por fase
    rayoElectronico: true, canonEnlace: false, desintegrador: false,
  },
  transformacion: 0,        // 0 Cadete · 1 Reactiva · 2 Catalizadora · 3 Super Saiyan · 4 SS God
};

const clonar = (o) => JSON.parse(JSON.stringify(o));

function fusionar(base, extra) {
  const out = clonar(base);
  if (!extra || typeof extra !== 'object') return out;
  for (const k of Object.keys(extra)) {
    const b = base?.[k];
    const e = extra[k];
    const ambosObjetos = b && typeof b === 'object' && !Array.isArray(b) && e && typeof e === 'object' && !Array.isArray(e);
    out[k] = ambosObjetos ? fusionar(b, e) : e;
  }
  return out;
}

export class Almacen {
  constructor() {
    this.disponible = this.probar();
    this.datos = this.cargar();
  }

  probar() {
    try {
      const k = '__vi_prueba__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }

  cargar() {
    if (!this.disponible) return clonar(POR_DEFECTO);
    try {
      const raw = localStorage.getItem(CLAVE);
      const out = fusionar(POR_DEFECTO, raw ? JSON.parse(raw) : {});
      out.transformacion = Math.max(out.transformacion || 0, calcularTransformacion(out.mejoras));
      return out;
    } catch (e) {
      console.warn('[Almacen] Datos corruptos, se reinicia el progreso.', e);
      return clonar(POR_DEFECTO);
    }
  }

  guardar() {
    if (!this.disponible) return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify(this.datos));
    } catch (e) {
      console.warn('[Almacen] No se pudo guardar.', e);
    }
  }

  sumarMonedas(n) {
    this.datos.progreso.quimicoins = Math.max(0, Math.round(this.datos.progreso.quimicoins + n));
    this.guardar();
  }

  nivelTotalMejoras() {
    return Object.values(this.datos.mejoras || {}).reduce((s, n) => s + (n || 0), 0);
  }

  comprarMejora(id) {
    const actual = this.datos.mejoras[id] ?? 0;
    const coste = costeMejora(id, actual);
    if (coste === null) return { ok: false, motivo: 'maximo' };
    if (this.datos.progreso.quimicoins < coste) return { ok: false, motivo: 'fondos', coste };

    this.datos.progreso.quimicoins -= coste;
    this.datos.mejoras[id] = actual + 1;
    const previa = this.datos.transformacion || 0;
    const nuevaT = Math.max(previa, calcularTransformacion(this.datos.mejoras));
    const ascendio = nuevaT > previa;
    this.datos.transformacion = nuevaT;
    this.guardar();
    return { ok: true, nivel: actual + 1, coste, transformacion: nuevaT, ascendio };
  }

  usarCredito() {
    if ((this.datos.progreso.creditos || 0) <= 0) return false;
    this.datos.progreso.creditos--;
    this.guardar();
    return true;
  }

  ganarCreditoFase(faseId) {
    const p = this.datos.progreso;
    p.creditosGanadosFase = p.creditosGanadosFase || {};
    if (p.creditosGanadosFase[faseId]) return false;
    p.creditosGanadosFase[faseId] = true;
    p.creditos = Math.min(5, (p.creditos ?? 2) + 1);
    this.guardar();
    return true;
  }

  iniciarNuevaPartida({ borrarLogros = false } = {}) {
    const p = this.datos.progreso;
    p.quimicoins = 0;
    p.faseDesbloqueada = 0;
    p.creditos = 2;
    p.creditosGanadosFase = {};
    p.enCurso = !borrarLogros;
    if (borrarLogros) {
      p.records = {};
      p.completadas = {};
    }
    this.datos.mejoras = { velocidad: 0, cadencia: 0, alcance: 0, escudo: 0, drones: 0 };
    this.datos.municion = { rayoElectronico: true, canonEnlace: false, desintegrador: false };
    this.datos.transformacion = 0;
    this.guardar();
  }

  registrarFase(faseId, { puntos, perfectas, total }) {
    const p = this.datos.progreso;
    p.enCurso = true;
    p.records[faseId] = Math.max(p.records[faseId] || 0, puntos);
    const estrellas = perfectas >= total ? 3 : perfectas >= total * 0.6 ? 2 : 1;
    const previa = p.completadas[faseId];
    p.completadas[faseId] = {
      estrellas: Math.max(estrellas, previa?.estrellas || 0),
      perfectas: Math.max(perfectas, previa?.perfectas || 0),
      fecha: new Date().toISOString(),
    };
    p.faseDesbloqueada = Math.max(p.faseDesbloqueada, faseId + 1);
    this.guardar();
    return estrellas;
  }

  reiniciar() {
    const ajustes = this.datos.ajustes;
    this.datos = clonar(POR_DEFECTO);
    this.datos.ajustes = ajustes; // conservamos las preferencias
    this.guardar();
  }
}
