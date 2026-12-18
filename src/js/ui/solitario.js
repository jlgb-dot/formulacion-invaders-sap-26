// ─────────────────────────────────────────────────────────────
//  Solitario Químico (Elementos, Valencias y Síntesis)
//   · Tablero de 4 columnas con apilado alterno catión (+) / anión (−)
//   · Reactor de Síntesis (suma de cargas = 0 → compuesto IUPAC)
//   · 3 Niveles: Fácil (fijos ±1/±2), Normal (variables), Difícil (poliatómicos)
// ─────────────────────────────────────────────────────────────
import { signo, formulaBonita, objetivoDe, capitalizar } from '../quimica/quimica.js';
import { barajar, hexARgba } from '../core/util.js';

const ESCAPAR = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** Regla de Solitario Químico: alterna signo (+ / −) y valor absoluto <= destino. */
export function puedeApilarSolitario(carta, destino) {
  if (!carta) return false;
  if (!destino) return true;
  if (Math.sign(carta.q) === Math.sign(destino.q)) return false;
  return Math.abs(carta.q) <= Math.abs(destino.q);
}

/** Construye catálogo rápido de compuestos inorgánicos del currículo para síntesis. */
export function construirCatalogoSolitario(datos) {
  const cat = [];
  for (let fid = 0; fid <= 7; fid++) {
    const f = datos?.fases?.[fid];
    if (!f) continue;
    for (const c of f.compuestos || []) {
      if (!c.atomos?.length) continue;
      cat.push({
        formula: formulaBonita(c.formula),
        nombre: objetivoDe(c).nombre,
        atomos: c.atomos,
        totalAtomos: c.atomos.reduce((s, a) => s + a.n, 0),
        esGrupo: c.atomos.some((a) => Boolean(datos?.grupos?.[a.el])),
        maxAbs: Math.max(...c.atomos.map((a) => Math.abs(a.no))),
      });
    }
  }
  return cat;
}

/** Evalúa si 2–4 cartas del Reactor forman una especie neutra válida. */
export function evaluarSintesis(cartas, catalogo = []) {
  if (!Array.isArray(cartas) || cartas.length < 2 || cartas.length > 4) {
    return { ok: false, motivo: 'Selecciona entre 2 y 4 iones compatibles.' };
  }
  const suma = cartas.reduce((s, c) => s + c.q, 0);
  const hayPos = cartas.some((c) => c.q > 0);
  const hayNeg = cartas.some((c) => c.q < 0);
  if (suma !== 0 || !hayPos || !hayNeg) {
    return { ok: false, motivo: `Carga neta actual: ${signo(suma)} (debe ser 0 con + y −).` };
  }

  const mapa = new Map();
  for (const c of cartas) {
    const key = `${c.sym}|${c.q}`;
    const prev = mapa.get(key) || { el: c.sym, no: c.q, n: 0 };
    prev.n++;
    mapa.set(key, prev);
  }
  const especies = [...mapa.values()];

  const coinc = catalogo.find((item) => {
    if (item.atomos.length !== especies.length) return false;
    return item.atomos.every((a) => {
      const m = especies.find((e) => e.el === a.el && e.no === a.no);
      return m && m.n === a.n;
    });
  });

  if (coinc) {
    return {
      ok: true,
      formula: coinc.formula,
      nombre: coinc.nombre,
      puntos: cartas.length * 140,
      monedas: 4 + (cartas.length >= 3 ? 3 : 0),
    };
  }

  if (especies.length === 2) {
    const pos = especies.find((e) => e.no > 0);
    const neg = especies.find((e) => e.no < 0);
    const mcd = (a, b) => (b === 0 ? a : mcd(b, a % b));
    const g = mcd(pos.n, neg.n);
    const pn = pos.n / g;
    const nn = neg.n / g;
    const fTxt = `${formulaBonita(pos.el)}${pn > 1 ? formulaBonita(String(pn)) : ''}${formulaBonita(neg.el)}${nn > 1 ? formulaBonita(String(nn)) : ''}`;
    return {
      ok: true,
      formula: fTxt,
      nombre: `Compuesto ${formulaBonita(pos.el)}(${signo(pos.no)}) + ${formulaBonita(neg.el)}(${signo(neg.no)})`,
      puntos: cartas.length * 110,
      monedas: 3,
    };
  }

  return { ok: false, motivo: 'Combina exactamente 1 tipo de catión y 1 tipo de anión neutros.' };
}

/** Crea una partida resoluble repartida en 4 columnas + mazo según dificultad. */
export function crearPartidaSolitario(datos, dificultad = 'normal') {
  const catalogo = construirCatalogoSolitario(datos);
  let pool = catalogo.filter((c) => c.totalAtomos >= 2 && c.totalAtomos <= 4);
  if (dificultad === 'facil') {
    pool = pool.filter((c) => !c.esGrupo && c.maxAbs <= 2 && c.totalAtomos <= 3);
  } else if (dificultad === 'normal') {
    pool = pool.filter((c) => !c.esGrupo);
  } else {
    const conGrupos = pool.filter((c) => c.esGrupo);
    if (conGrupos.length >= 4) pool = [...conGrupos, ...pool.slice(0, 4)];
  }
  if (!pool.length) pool = catalogo.slice(0, 8);

  const elegidos = barajar([...pool]).slice(0, dificultad === 'facil' ? 7 : 9);
  const cartas = [];
  let seq = 1;
  for (const comp of elegidos) {
    for (const a of comp.atomos) {
      const esp = datos.elementos?.[a.el] || datos.grupos?.[a.el] || { nombre: a.el, color: '#5ad1ff' };
      for (let i = 0; i < a.n; i++) {
        cartas.push({
          id: `c-${seq++}`,
          sym: a.el,
          q: a.no,
          nombre: esp.nombre || a.el,
          color: esp.color || '#5ad1ff',
          esGrupo: Boolean(datos.grupos?.[a.el]),
          bocaArriba: true,
        });
      }
    }
  }

  barajar(cartas);
  const columnas = [[], [], [], []];
  for (let col = 0; col < 4; col++) {
    for (let k = 0; k <= col && cartas.length; k++) {
      const c = cartas.pop();
      c.bocaArriba = k === col;
      columnas[col].push(c);
    }
  }

  return {
    dificultad,
    catalogo,
    columnas,
    mazo: cartas,
    descarte: [],
    reactor: [],
    completados: [],
    puntos: 0,
    vueltasUsadas: 0,
    vueltasMax: dificultad === 'facil' ? 99 : (dificultad === 'normal' ? 3 : 1),
  };
}

export function mostrarSolitario(capa, { datos, almacen, audio, alCerrar, alCambiarPestana }) {
  let dificultad = almacen?.datos?.ajustes?.dificultad || 'normal';
  let estado = null;
  let seleccion = null; // { origen: 'col'|'descarte', col?: number }
  let mensaje = '';

  function nuevaMano() {
    estado = crearPartidaSolitario(datos, dificultad);
    seleccion = null;
    mensaje = 'Lleva cationes (+) y aniones (−) al Reactor hasta sumar carga 0, o apila alternando signo.';
    render();
  }

  function cartaDeOrigen(orig) {
    if (!orig) return null;
    if (orig.origen === 'descarte') return estado.descarte.at(-1) || null;
    if (orig.origen === 'col') return estado.columnas[orig.col]?.at(-1) || null;
    return null;
  }

  function extraerDeOrigen(orig) {
    let carta = null;
    if (orig.origen === 'descarte') carta = estado.descarte.pop();
    else if (orig.origen === 'col') {
      const col = estado.columnas[orig.col];
      carta = col.pop();
      if (col.length) col[col.length - 1].bocaArriba = true;
    }
    return carta;
  }

  function robar() {
    seleccion = null;
    if (estado.mazo.length) {
      const c = estado.mazo.pop();
      c.bocaArriba = true;
      estado.descarte.push(c);
      audio?.sfx('clic');
      render();
      return;
    }
    if (!estado.descarte.length) return;
    if (estado.vueltasUsadas >= estado.vueltasMax) {
      audio?.sfx('inestable');
      mensaje = 'Sin vueltas restantes al mazo en este nivel. Combina las cartas visibles o inicia nueva mano.';
      render();
      return;
    }
    estado.vueltasUsadas++;
    estado.mazo = estado.descarte.reverse();
    estado.descarte = [];
    audio?.sfx('clic');
    render();
  }

  function enviarAlReactor(orig) {
    if (estado.reactor.length >= 4) {
      audio?.sfx('inestable');
      mensaje = 'El Reactor admite un máximo de 4 especies. Vacíalo si quieres cambiar.';
      render();
      return;
    }
    const c = extraerDeOrigen(orig);
    if (!c) return;
    c._orig = orig;
    estado.reactor.push(c);
    seleccion = null;
    audio?.sfx('compuerta');

    const ev = evaluarSintesis(estado.reactor, estado.catalogo);
    if (ev.ok) {
      estado.completados.unshift({ formula: ev.formula, nombre: ev.nombre });
      estado.puntos += ev.puntos;
      estado.reactor = [];
      almacen?.sumarMonedas(ev.monedas);
      audio?.sfx('ensamblaje');
      mensaje = `✨ ¡Síntesis lograda: ${ev.formula} (${ev.nombre})! +${ev.puntos} pts · +${ev.monedas}Q`;
    } else {
      const sum = estado.reactor.reduce((s, x) => s + x.q, 0);
      mensaje = `Reactor: Σq = ${signo(sum)}. ${sum === 0 ? ev.motivo : 'Añade carga opuesta para neutralizar a 0.'}`;
    }
    render();
  }

  function vaciarReactor() {
    if (!estado.reactor.length) return;
    for (const c of estado.reactor) {
      if (c._orig?.origen === 'col') estado.columnas[c._orig.col].push(c);
      else estado.descarte.push(c);
      delete c._orig;
    }
    estado.reactor = [];
    seleccion = null;
    audio?.sfx('clic');
    mensaje = 'Cartas devueltas desde el Reactor.';
    render();
  }

  function clicColumna(colIdx) {
    const top = estado.columnas[colIdx].at(-1) || null;
    if (!seleccion) {
      if (!top) return;
      seleccion = { origen: 'col', col: colIdx };
      audio?.sfx('clic');
      render();
      return;
    }
    if (seleccion.origen === 'col' && seleccion.col === colIdx) {
      enviarAlReactor(seleccion);
      return;
    }
    const carta = cartaDeOrigen(seleccion);
    if (puedeApilarSolitario(carta, top)) {
      extraerDeOrigen(seleccion);
      estado.columnas[colIdx].push(carta);
      seleccion = null;
      audio?.sfx('acierto');
      mensaje = `Carta ${formulaBonita(carta.sym)}(${signo(carta.q)}) movida a columna ${colIdx + 1}.`;
    } else {
      audio?.sfx('inestable');
      mensaje = 'Apilado inválido: alterna signo (+ sobre − o − sobre +) con valencia menor o igual.';
      seleccion = null;
    }
    render();
  }

  function renderCarta(c, extraClass = '') {
    const qTxt = signo(c.q);
    return `
      <div class="carta-quim ${c.q > 0 ? 'cation' : 'anion'} ${extraClass}" style="border-color:${hexARgba(c.color, 0.75)}">
        <span class="carta-q">${qTxt}</span>
        <strong>${ESCAPAR(formulaBonita(c.sym))}</strong>
        <small>${ESCAPAR(capitalizar(c.nombre))}</small>
      </div>
    `;
  }

  function render() {
    const difBtns = [
      ['facil', 'Fácil'],
      ['normal', 'Normal'],
      ['dificil', 'Difícil'],
    ].map(([id, tx]) => `<button type="button" class="pill${dificultad === id ? ' activo' : ''}" data-sdif="${id}">${tx}</button>`).join('');

    const descarteTop = estado.descarte.at(-1);
    const cargaReactor = estado.reactor.reduce((s, c) => s + c.q, 0);

    const colsHtml = estado.columnas.map((col, idx) => {
      const cartasHtml = col.map((c, j) => {
        if (!c.bocaArriba) return '<div class="carta-oculta">⚛</div>';
        const esTop = j === col.length - 1;
        const sel = esTop && seleccion?.origen === 'col' && seleccion.col === idx ? 'sel' : '';
        return renderCarta(c, sel);
      }).join('');
      return `
        <div class="sol-col" data-sol-col="${idx}">
          <span class="sol-col-tit">Col ${idx + 1}</span>
          ${cartasHtml || '<div class="carta-vacia">Vacía</div>'}
        </div>
      `;
    }).join('');

    const reactorHtml = estado.reactor.map((c) => renderCarta(c)).join('');
    const compHtml = estado.completados.slice(0, 6).map((x) => `
      <span class="badge-mun ok">${ESCAPAR(x.formula)} · ${ESCAPAR(x.nombre)}</span>
    `).join('');

    capa.innerHTML = `
      <section class="pantalla pantalla-ancha" aria-label="Solitario Químico">
        <div class="briefing-cabecera">
          <div>
            <div class="tabs-tabla">
              <button type="button" class="pill" data-tab="inspector">⚛ Inspector</button>
              <button type="button" class="pill" data-tab="puzzle">🧩 Puzzle Tabla</button>
              <button type="button" class="pill activo" data-tab="solitario">🃏 Solitario Químico</button>
            </div>
            <h2 style="margin-top:4px">🃏 SOLITARIO QUÍMICO DE VALENCIAS</h2>
          </div>
          <div class="stats-barra">
            <div class="chip-stat"><span>Síntesis</span><strong>${estado.completados.length}</strong></div>
            <div class="chip-stat oro"><span>Puntos</span><strong>${estado.puntos}</strong></div>
            <div class="chip-stat"><span>Mazo</span><strong>${estado.mazo.length}</strong></div>
          </div>
        </div>

        <div class="puzzle-panel">
          <div class="grupo-pill">${difBtns}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn" id="btn-sol-robar">🃏 Robar (${estado.mazo.length})</button>
            ${descarteTop ? `<button type="button" class="btn btn-primario" id="btn-sol-descarte">Descarte: ${ESCAPAR(formulaBonita(descarteTop.sym))}${signo(descarteTop.q)}</button>` : ''}
            ${seleccion ? `<button type="button" class="btn btn-primario" id="btn-sol-enviar">⚗ Enviar al Reactor</button>` : ''}
            <button type="button" class="btn" id="btn-sol-vaciar">↩ Vaciar Reactor</button>
            <button type="button" class="btn" id="btn-sol-nuevo">↻ Nueva mano</button>
          </div>
        </div>

        <div class="solitario-mesa">
          <div class="sol-tablero">${colsHtml}</div>
          <div class="reactor-solitario">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="color:#39f08a;font-size:13px">⚗ REACTOR DE SÍNTESIS (Σq = ${signo(cargaReactor)})</strong>
              <span style="font-size:11px;color:#8a9cc8">2.º clic o botón → Enviar al Reactor</span>
            </div>
            <div class="reactor-cartas">${reactorHtml || '<span style="color:#6f7fa8;font-size:12px">Envía iones con suma de cargas = 0 para sintetizar un compuesto real.</span>'}</div>
            <div class="municion-bar">${compHtml || '<span class="badge-mun">Aún no has sintetizado compuestos en esta mano</span>'}</div>
          </div>
        </div>

        <div class="slot-feedback" style="font-size:12.5px;min-height:18px;color:#ffd23f">${ESCAPAR(mensaje)}</div>

        <div class="fila-acciones" style="justify-content:space-between">
          <button type="button" class="btn" id="btn-sol-cerrar">← Volver</button>
          <span style="font-size:11.5px;color:#8a9cc8">Vueltas mazo: ${estado.vueltasMax > 10 ? 'ilimitadas' : `${estado.vueltasUsadas}/${estado.vueltasMax}`}</span>
        </div>
      </section>
    `;

    capa.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.tab === 'solitario') return;
        audio?.sfx('clic');
        alCambiarPestana?.(b.dataset.tab);
      });
    });

    capa.querySelectorAll('[data-sdif]').forEach((b) => {
      b.addEventListener('click', () => {
        audio?.sfx('clic');
        dificultad = b.dataset.sdif;
        nuevaMano();
      });
    });

    capa.querySelectorAll('[data-sol-col]').forEach((el) => {
      el.addEventListener('click', () => clicColumna(Number(el.dataset.solCol)));
    });

    capa.querySelector('#btn-sol-robar')?.addEventListener('click', robar);
    capa.querySelector('#btn-sol-descarte')?.addEventListener('click', () => {
      if (!descarteTop) return;
      if (seleccion?.origen === 'descarte') {
        enviarAlReactor(seleccion);
      } else {
        seleccion = { origen: 'descarte' };
        audio?.sfx('clic');
        mensaje = 'Carta de descarte seleccionada: pulsa una columna compatible o «Enviar al Reactor».';
        render();
      }
    });
    capa.querySelector('#btn-sol-enviar')?.addEventListener('click', () => {
      if (seleccion) enviarAlReactor(seleccion);
    });
    capa.querySelector('#btn-sol-vaciar')?.addEventListener('click', vaciarReactor);
    capa.querySelector('#btn-sol-nuevo')?.addEventListener('click', () => {
      audio?.sfx('clic');
      nuevaMano();
    });
    capa.querySelector('#btn-sol-cerrar')?.addEventListener('click', () => {
      audio?.sfx('clic');
      alCerrar();
    });
  }

  nuevaMano();
}
