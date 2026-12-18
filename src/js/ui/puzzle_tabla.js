// ─────────────────────────────────────────────────────────────
//  Puzzle Interactivo de la Tabla Periódica (3 Niveles)
//   · Coloca cada elemento aleatorio en su casilla periódica
//   · Al completar el 100%, desbloquea minijuego arcade con tu nave
// ─────────────────────────────────────────────────────────────
import { signo, capitalizar } from '../quimica/quimica.js';
import { barajar, clamp, rand, TAU, hexARgba } from '../core/util.js';
import { dibujarNave } from '../juego/nave.js';

const ESCAPAR = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const FACIL_SYMS = ['H', 'Li', 'Na', 'K', 'Be', 'Mg', 'Ca', 'B', 'Al', 'C', 'N', 'P', 'O', 'S', 'F', 'Cl', 'Br', 'I'];
const NORMAL_SYMS = [...FACIL_SYMS, 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ag', 'Au', 'Hg'];

const GASES_NOBLES = [
  { sym: 'He', periodo: 1 },
  { sym: 'Ne', periodo: 2 },
  { sym: 'Ar', periodo: 3 },
  { sym: 'Kr', periodo: 4 },
  { sym: 'Xe', periodo: 5 },
  { sym: 'Rn', periodo: 6 },
];

/** Genera la cola barajada de elementos según la dificultad del puzzle. */
export function generarMazoPuzzle(elementos, dificultad = 'normal') {
  const todos = Object.keys(elementos || {});
  let lista = todos;
  if (dificultad === 'facil') lista = FACIL_SYMS.filter((s) => Boolean(elementos[s]));
  else if (dificultad === 'normal') lista = NORMAL_SYMS.filter((s) => Boolean(elementos[s]));
  return barajar(lista.map((sym) => ({ sym, e: elementos[sym] })));
}

/** Comprueba si una casilla es correcta y calcula la variación de puntos/racha. */
export function verificarCasillaPuzzle(symObjetivo, symPulsado, { racha = 0, dificultad = 'normal' } = {}) {
  if (symObjetivo === symPulsado) {
    const nuevaRacha = racha + 1;
    const puntosDelta = 100 * Math.min(4, nuevaRacha);
    return { correcto: true, puntosDelta, nuevaRacha };
  }
  const penal = dificultad === 'facil' ? 40 : (dificultad === 'dificil' ? 100 : 70);
  return { correcto: false, puntosDelta: -penal, nuevaRacha: 0 };
}

export function mostrarPuzzleTabla(capa, { elementos, almacen, audio, alCerrar, alCambiarPestana }) {
  let dificultad = almacen?.datos?.ajustes?.dificultad || 'normal';
  let cola = [];
  let colocados = new Set();
  let puntos = 0;
  let racha = 0;
  let mejorRacha = 0;
  let fallos = 0;
  let totalObjetivo = 0;
  let bloqueado = false;
  let feedback = '';
  let detenerBonus = null;

  const limpiarBonus = () => {
    if (detenerBonus) {
      detenerBonus();
      detenerBonus = null;
    }
  };

  function reiniciarPuzzle() {
    limpiarBonus();
    cola = generarMazoPuzzle(elementos, dificultad);
    totalObjetivo = cola.length;
    colocados = new Set();
    puntos = 0;
    racha = 0;
    mejorRacha = 0;
    fallos = 0;
    bloqueado = false;
    feedback = 'Pulsa o arrastra la ficha actual a su casilla exacta de la Tabla Periódica.';
    render();
  }

  function intentarColocar(symDestino) {
    if (bloqueado || !cola.length) return;
    const actual = cola[0];
    const res = verificarCasillaPuzzle(actual.sym, symDestino, { racha, dificultad });
    if (res.correcto) {
      audio?.sfx('acierto');
      cola.shift();
      colocados.add(actual.sym);
      puntos += res.puntosDelta;
      racha = res.nuevaRacha;
      mejorRacha = Math.max(mejorRacha, racha);
      feedback = `✔ ¡${capitalizar(actual.e.nombre)} (${actual.sym}) encajado! +${res.puntosDelta} pts`;
      if (cola.length === 0) {
        audio?.sfx('victoria');
        iniciarMinijuegoNave();
        return;
      }
      render();
    } else {
      bloqueado = true;
      audio?.sfx('inestable');
      puntos = Math.max(0, puntos + res.puntosDelta);
      racha = 0;
      fallos++;
      const pista = `Grupo ${actual.e.grupo}, Periodo ${actual.e.periodo}`;
      feedback = `✖ Casilla incorrecta (${res.puntosDelta} pts). Pista para ${actual.sym}: ${pista}.`;
      const fichaEl = capa.querySelector('#puzzle-ficha-actual');
      fichaEl?.classList.add('caida-ficha');
      setTimeout(() => {
        if (!cola.length) return;
        const devuelto = cola.shift();
        cola.push(devuelto);
        bloqueado = false;
        render();
      }, 430);
    }
  }

  function iniciarMinijuegoNave() {
    const coinsBase = Math.max(10, Math.round(totalObjetivo * 0.6) - fallos);
    almacen?.sumarMonedas(coinsBase);
    const coinsAntes = almacen?.datos?.progreso?.quimicoins || 0;

    capa.innerHTML = `
      <section class="pantalla pantalla-ancha" aria-label="Lluvia de Isótopos">
        <div class="briefing-cabecera">
          <div>
            <h2 style="color:#ffd23f">🚀 ¡TABLA COMPLETADA! BONUS: LLUVIA DE ISÓTOPOS</h2>
            <p class="briefing-sub">Puzzle completado (${puntos} pts · +${coinsBase} QuimiCoins). ¡Mueve tu nave (A/D o ←/→) y dispara (Espacio) durante 20 s!</p>
          </div>
          <div class="stats-barra">
            <div class="chip-stat oro"><span>Tiempo</span><strong id="bonus-t">20.0s</strong></div>
            <div class="chip-stat"><span>Extra Coins</span><strong id="bonus-q" style="color:#39f08a">+0</strong></div>
          </div>
        </div>
        <div style="display:flex;justify-content:center;align-items:center;flex:1">
          <canvas id="canvas-puzzle-bonus" width="780" height="340" style="border-radius:14px;border:1.5px solid rgba(90,209,255,0.45);background:radial-gradient(circle at 50% 25%, #121c44, #050816);max-width:100%"></canvas>
        </div>
        <div class="fila-acciones centrada">
          <button type="button" class="btn" id="btn-puzzle-otra">↻ Otro Puzzle</button>
          <button type="button" class="btn btn-primario" id="btn-puzzle-salir">← Volver</button>
        </div>
      </section>
    `;

    const cv = capa.querySelector('#canvas-puzzle-bonus');
    const c2 = cv.getContext('2d');
    const elT = capa.querySelector('#bonus-t');
    const elQ = capa.querySelector('#bonus-q');
    const teclas = new Set();
    let raf = 0;
    let tiempo = 20;
    let terminado = false;
    let coinsExtra = 0;
    let naveX = 390;
    const naveY = 292;
    let cdDisparo = 0;
    let cdSpawn = 0.2;
    const balas = [];
    const objetos = [];
    const nivelNave = almacen?.datos?.transformacion || 0;
    const drones = almacen?.datos?.mejoras?.drones || 0;

    const onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'].includes(e.code)) e.preventDefault();
      teclas.add(e.code);
    };
    const onKeyUp = (e) => teclas.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    detenerBonus = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };

    let prev = performance.now();
    function frame(ahora) {
      const dt = Math.min(0.05, (ahora - prev) / 1000);
      prev = ahora;
      if (!terminado) {
        tiempo = Math.max(0, tiempo - dt);
        const dir = (teclas.has('ArrowRight') || teclas.has('KeyD') ? 1 : 0) - (teclas.has('ArrowLeft') || teclas.has('KeyA') ? 1 : 0);
        naveX = clamp(naveX + dir * 390 * dt, 38, 742);
        cdDisparo = Math.max(0, cdDisparo - dt);
        if (teclas.has('Space') && cdDisparo <= 0) {
          cdDisparo = 0.16;
          balas.push({ x: naveX, y: naveY - 26 });
          audio?.sfx('disparo', { tipo: 'reduce' });
        }
        cdSpawn -= dt;
        if (cdSpawn <= 0) {
          cdSpawn = 0.36;
          const esMeteorito = Math.random() < 0.42;
          objetos.push({
            x: rand(44, 736), y: -20, vy: rand(120, 210), r: esMeteorito ? 18 : 13,
            tipo: esMeteorito ? 'meteorito' : 'orbe', sym: FACIL_SYMS[Math.floor(Math.random() * FACIL_SYMS.length)],
          });
        }
        for (let i = balas.length - 1; i >= 0; i--) {
          balas[i].y -= 620 * dt;
          if (balas[i].y < -15) balas.splice(i, 1);
        }
        for (let i = objetos.length - 1; i >= 0; i--) {
          const o = objetos[i];
          o.y += o.vy * dt;
          if (o.y > 365) { objetos.splice(i, 1); continue; }
          if (o.tipo === 'orbe' && Math.hypot(o.x - naveX, o.y - naveY) < 34) {
            coinsExtra += 2;
            audio?.sfx('moneda');
            objetos.splice(i, 1);
            continue;
          }
          if (o.tipo === 'meteorito') {
            const bi = balas.findIndex((b) => Math.hypot(b.x - o.x, b.y - o.y) < o.r + 8);
            if (bi >= 0) {
              balas.splice(bi, 1);
              coinsExtra += 3;
              audio?.sfx('acierto');
              objetos.splice(i, 1);
            }
          }
        }
        if (tiempo === 0) {
          terminado = true;
          almacen?.sumarMonedas(coinsExtra);
          audio?.sfx('jackpot');
        }
        if (elT) elT.textContent = `${tiempo.toFixed(1)}s`;
        if (elQ) elQ.textContent = `+${coinsExtra} (Total ${coinsAntes + coinsExtra}Q)`;
      }

      c2.clearRect(0, 0, 780, 340);
      for (const b of balas) {
        c2.fillStyle = '#33e1ff';
        c2.fillRect(b.x - 2, b.y - 10, 4, 16);
      }
      for (const o of objetos) {
        c2.save();
        c2.translate(o.x, o.y);
        c2.fillStyle = o.tipo === 'orbe' ? 'rgba(255,210,63,0.24)' : 'rgba(255,59,92,0.28)';
        c2.strokeStyle = o.tipo === 'orbe' ? '#ffd23f' : '#ff3b5c';
        c2.lineWidth = 2;
        c2.beginPath();
        c2.arc(0, 0, o.r, 0, TAU);
        c2.fill();
        c2.stroke();
        c2.fillStyle = '#ffffff';
        c2.font = 'bold 11px system-ui';
        c2.textAlign = 'center';
        c2.textBaseline = 'middle';
        c2.fillText(o.tipo === 'orbe' ? '🪙' : o.sym, 0, 1);
        c2.restore();
      }
      dibujarNave(c2, naveX, naveY, { nivel: nivelNave, t: ahora / 1000, arma: 'reduce', drones });

      if (terminado) {
        c2.fillStyle = 'rgba(6,10,28,0.82)';
        c2.fillRect(150, 95, 480, 140);
        c2.strokeStyle = '#ffd23f';
        c2.lineWidth = 2;
        c2.strokeRect(150, 95, 480, 140);
        c2.fillStyle = '#ffd23f';
        c2.font = '900 22px system-ui';
        c2.textAlign = 'center';
        c2.fillText('🎉 ¡LLUVIA DE ISÓTOPOS COMPLETADA!', 390, 145);
        c2.fillStyle = '#ffffff';
        c2.font = '700 16px system-ui';
        c2.fillText(`Botín ganado: +${coinsBase + coinsExtra} QuimiCoins en total`, 390, 188);
      } else {
        raf = requestAnimationFrame(frame);
      }
    }
    raf = requestAnimationFrame(frame);

    capa.querySelector('#btn-puzzle-otra')?.addEventListener('click', () => {
      audio?.sfx('clic');
      reiniciarPuzzle();
    });
    capa.querySelector('#btn-puzzle-salir')?.addEventListener('click', () => {
      audio?.sfx('clic');
      limpiarBonus();
      alCerrar();
    });
  }

  function render() {
    const actual = cola[0];
    const difBtns = [
      ['facil', 'Fácil (18)'],
      ['normal', 'Normal (28)'],
      ['dificil', 'Difícil (41)'],
    ].map(([id, tx]) => `<button type="button" class="pill${dificultad === id ? ' activo' : ''}" data-pdif="${id}">${tx}</button>`).join('');

    const celdas = [];
    for (let g = 1; g <= 18; g++) {
      celdas.push(`<div class="grupo-num" style="grid-column:${g};grid-row:1">${g}</div>`);
    }
    for (const gn of GASES_NOBLES) {
      celdas.push(`<div class="celda-gas" style="grid-column:18;grid-row:${gn.periodo + 1}">${gn.sym}</div>`);
    }
    for (const [sym, e] of Object.entries(elementos)) {
      const puesta = colocados.has(sym);
      const pistaColor = dificultad === 'facil' ? `border-color:${hexARgba(e.color, 0.5)};` : '';
      celdas.push(`
        <button type="button"
          class="celda-el puzzle-slot ${puesta ? 'grupo-activo' : 'vacia'}"
          data-slot-sym="${sym}"
          style="grid-column:${e.grupo};grid-row:${e.periodo + 1};${puesta ? `--el-color:${e.color};` : pistaColor}"
          ${puesta ? 'disabled' : ''}>
          <span class="z">${e.z}</span>
          <span class="sym" style="color:${puesta ? e.color : '#465378'}">${puesta ? sym : '?'}</span>
        </button>
      `);
    }

    const nombreFicha = actual
      ? (dificultad === 'dificil' ? '¿Dónde encaja?' : `${capitalizar(actual.e.nombre)} · Z=${actual.e.z}`)
      : '';
    const detalleFicha = actual && dificultad === 'facil'
      ? `Valencias: ${actual.e.estadosOx.map(signo).join(', ')}`
      : '';

    capa.innerHTML = `
      <section class="pantalla pantalla-ancha" aria-label="Puzzle de la Tabla Periódica">
        <div class="briefing-cabecera">
          <div>
            <div class="tabs-tabla">
              <button type="button" class="pill" data-tab="inspector">⚛ Inspector</button>
              <button type="button" class="pill activo" data-tab="puzzle">🧩 Puzzle Tabla</button>
              <button type="button" class="pill" data-tab="solitario">🃏 Solitario Químico</button>
            </div>
            <h2 style="margin-top:4px">🧩 PUZZLE DE LA TABLA PERIÓDICA</h2>
          </div>
          <div class="stats-barra">
            <div class="chip-stat"><span>Colocados</span><strong>${colocados.size}/${totalObjetivo}</strong></div>
            <div class="chip-stat oro"><span>Puntos</span><strong>${puntos}</strong></div>
            <div class="chip-stat"><span>Racha</span><strong>×${racha}</strong></div>
          </div>
        </div>

        <div class="puzzle-panel">
          <div class="grupo-pill">${difBtns}</div>
          ${actual ? `
            <div class="puzzle-ficha" id="puzzle-ficha-actual" draggable="true" style="border-color:${dificultad === 'dificil' ? '#5ad1ff' : actual.e.color}">
              <strong style="color:${dificultad === 'dificil' ? '#ffffff' : actual.e.color}">${ESCAPAR(actual.sym)}</strong>
              <div>
                <div style="font-weight:800;font-size:14px">${ESCAPAR(nombreFicha)}</div>
                ${detalleFicha ? `<small style="color:#8a9cc8">${ESCAPAR(detalleFicha)}</small>` : ''}
              </div>
            </div>
          ` : ''}
          <button type="button" class="btn" id="btn-puzzle-reset">↻ Nuevo Puzzle</button>
        </div>

        <div class="tabla-contenedor">
          <div class="tabla-grid">${celdas.join('')}</div>
          <div class="slot-feedback" style="font-size:12.5px;min-height:18px;color:#ffd23f">${ESCAPAR(feedback)}</div>
        </div>

        <div class="fila-acciones" style="justify-content:space-between">
          <button type="button" class="btn" id="btn-puzzle-cerrar">← Volver</button>
          <span style="font-size:12px;color:#8a9cc8">Completa el 100% de la tabla para jugar a la Lluvia de Isótopos con tu nave</span>
        </div>
      </section>
    `;

    capa.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.tab === 'puzzle') return;
        audio?.sfx('clic');
        limpiarBonus();
        alCambiarPestana?.(b.dataset.tab);
      });
    });

    capa.querySelectorAll('[data-pdif]').forEach((b) => {
      b.addEventListener('click', () => {
        audio?.sfx('clic');
        dificultad = b.dataset.pdif;
        reiniciarPuzzle();
      });
    });

    const ficha = capa.querySelector('#puzzle-ficha-actual');
    ficha?.addEventListener('dragstart', (ev) => {
      ev.dataTransfer?.setData('text/plain', actual?.sym || '');
    });

    capa.querySelectorAll('[data-slot-sym]:not([disabled])').forEach((slot) => {
      slot.addEventListener('click', () => intentarColocar(slot.dataset.slotSym));
      slot.addEventListener('dragover', (ev) => ev.preventDefault());
      slot.addEventListener('drop', (ev) => {
        ev.preventDefault();
        intentarColocar(slot.dataset.slotSym);
      });
    });

    capa.querySelector('#btn-puzzle-reset')?.addEventListener('click', () => {
      audio?.sfx('clic');
      reiniciarPuzzle();
    });
    capa.querySelector('#btn-puzzle-cerrar')?.addEventListener('click', () => {
      audio?.sfx('clic');
      limpiarBonus();
      alCerrar();
    });
  }

  reiniciarPuzzle();
}
