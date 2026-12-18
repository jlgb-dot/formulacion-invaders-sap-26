// Carga y validación de los datos curriculares (JSON).
import { ventana, registrarElementos, registrarGrupos } from '../quimica/quimica.js';

const BASE = new URL('../../data/', import.meta.url);

async function json(ruta) {
  const r = await fetch(new URL(ruta, BASE), { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se pudo cargar ${ruta} (HTTP ${r.status})`);
  return r.json();
}

export async function cargarDatos() {
  const [elementos, grupos, curriculo] = await Promise.all([
    json('elementos.json'),
    json('grupos.json'),
    json('curriculo.json'),
  ]);
  registrarElementos(elementos);
  registrarGrupos(grupos);
  const fases = {};
  await Promise.all(
    curriculo.fases
      .filter((f) => f.disponible && f.archivo)
      .map(async (f) => { fases[f.id] = await json(f.archivo); }),
  );
  return { elementos, grupos, curriculo, fases };
}

/** Cuenta átomos de una fórmula plana: "Mg3N2" → { Mg: 3, N: 2 }. Admite paréntesis y (ac). */
export function contarFormula(formula) {
  const f = String(formula).replace(/\((ac|g|s|l)\)/g, '').replace(/\^.*$/, '');
  const pila = [{}];
  let i = 0;
  const leerNumero = () => {
    let num = '';
    while (i < f.length && f[i] >= '0' && f[i] <= '9') num += f[i++];
    return parseInt(num || '1', 10);
  };
  while (i < f.length) {
    const c = f[i];
    if (c === '(' || c === '[') {
      pila.push({});
      i++;
    } else if (c === ')' || c === ']') {
      i++;
      const k = leerNumero();
      const top = pila.pop();
      const destino = pila[pila.length - 1];
      for (const [el, n] of Object.entries(top)) destino[el] = (destino[el] || 0) + n * k;
    } else if (c >= 'A' && c <= 'Z') {
      let el = c;
      i++;
      while (i < f.length && f[i] >= 'a' && f[i] <= 'z') el += f[i++];
      const n = leerNumero();
      const destino = pila[pila.length - 1];
      destino[el] = (destino[el] || 0) + n;
    } else {
      i++;
    }
  }
  return pila[0];
}

/** Comprueba coherencia química de una fase. Devuelve lista de errores (vacía = OK). */
export function validarFase(fase, elementos, grupos = {}) {
  const errores = [];
  const ids = new Set();
  for (const c of fase.compuestos || []) {
    const ref = `${c.id} (${c.formula})`;
    if (ids.has(c.id)) errores.push(`${ref}: id duplicado`);
    ids.add(c.id);
    if (c.tipo === 'organico' || fase.bloque === 'organica') {
      if (!c.nombres?.iupac) errores.push(`${ref}: falta nombres.iupac`);
      if (!Array.isArray(c.pasos) || !c.pasos.length) {
        errores.push(`${ref}: falta el array "pasos" para combate orgánico`);
      } else {
        for (let idx = 0; idx < c.pasos.length; idx++) {
          const p = c.pasos[idx];
          if (!p?.pregunta || !p?.objetivo || !Array.isArray(p?.opciones) || !p.opciones.includes(p.objetivo)) {
            errores.push(`${ref}: paso ${idx + 1} inválido (debe incluir pregunta, objetivo y opciones con el objetivo)`);
          }
        }
      }
      continue;
    }
    if (!c.nombres?.composicion) errores.push(`${ref}: falta el nombre de composición`);
    let suma = 0;
    const desdeAtomos = {};
    for (const a of c.atomos || []) {
      const g = grupos[a.el];
      const e = elementos[a.el] || g;
      if (!e) { errores.push(`${ref}: especie ${a.el} desconocida`); continue; }
      if (!e.estadosOx.includes(a.no)) errores.push(`${ref}: ${a.el} con n.o. ${a.no} no figura en sus estados habituales`);
      const [min, max] = ventana(a.el, c.tipoEnlace || 'ionico');
      if (a.no < min || a.no > max) errores.push(`${ref}: el objetivo ${a.el} ${a.no} cae fuera de su ventana jugable [${min}, ${max}]`);
      suma += a.no * a.n;
      if (g) {
        const sub = contarFormula(g.formula);
        for (const [elSub, cnt] of Object.entries(sub)) {
          desdeAtomos[elSub] = (desdeAtomos[elSub] || 0) + cnt * a.n;
        }
      } else {
        desdeAtomos[a.el] = (desdeAtomos[a.el] || 0) + a.n;
      }
    }
    if (suma !== 0) errores.push(`${ref}: la suma de números de oxidación es ${suma}, no 0`);
    const desdeFormula = contarFormula(c.formula);
    const claves = new Set([...Object.keys(desdeFormula), ...Object.keys(desdeAtomos)]);
    for (const k of claves) {
      if ((desdeFormula[k] || 0) !== (desdeAtomos[k] || 0)) {
        errores.push(`${ref}: la fórmula indica ${desdeFormula[k] || 0} ${k} pero "atomos" declara ${desdeAtomos[k] || 0}`);
      }
    }
  }
  return errores;
}

export function validarTodo(datos) {
  const errores = [];
  for (const [id, fase] of Object.entries(datos.fases)) {
    for (const e of validarFase(fase, datos.elementos, datos.grupos || {})) errores.push(`Fase ${id} · ${e}`);
  }
  return errores;
}
