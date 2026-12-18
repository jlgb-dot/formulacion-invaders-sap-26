// ─────────────────────────────────────────────────────────────
//  Minijuego: Tragaperras Química (Bonus de QuimiCoins)
//  3 rodillos: Fórmula / Tradicional-Aceptado / Sistemática-Stock
// ─────────────────────────────────────────────────────────────
import { formulaBonita, objetivoDe } from '../quimica/quimica.js';
import { elegir, barajar } from '../core/util.js';

const escapar = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function poolCompuestos(datos, almacen) {
  const maxFase = Math.max(1, almacen?.datos?.progreso?.faseDesbloqueada || 0);
  const fases = Object.values(datos.fases || {});
  const desbloqueadas = fases.filter((f) => f.id <= maxFase && f.compuestos?.length);
  const origen = desbloqueadas.length ? desbloqueadas : fases.filter((f) => f.compuestos?.length);
  return origen.flatMap((f) => f.compuestos.map((c) => ({ ...c, faseTitulo: f.titulo })));
}

function textoRodillos(c) {
  const obj = objetivoDe(c);
  const f = formulaBonita(obj.formula);
  if (c.tipo === 'organico') {
    const pista = c.nombres?.tradicional || c.nombres?.aceptado || c.grupoPrincipal || 'Orgánica IUPAC 2005';
    const sist = c.nombres?.iupac || obj.nombre;
    return [f, pista, sist];
  }
  const trad = c.nombres?.tradicional || c.nombres?.aceptado || c.nombres?.progenitor || obj.nombre;
  const sist = c.nombres?.stock || c.nombres?.composicion || c.nombres?.hidrogeno || obj.nombre;
  return [f, trad, sist];
}

/** Genera una ronda dirigida a un compuesto concreto (reutilizada por Tragaperras y Miniprueba de Casas). */
export function generarRondaCompuesto(c, datos, almacen, { pool = null, numOpciones = 4 } = {}) {
  const origen = pool || poolCompuestos(datos, almacen);
  const rodillos = textoRodillos(c);
  const ocultoIdx = Math.random() < 0.5 ? 0 : 2;
  const respuestaCorrecta = rodillos[ocultoIdx];

  const distractores = new Set();
  const candidatos = barajar([...origen]);
  for (const otro of candidatos) {
    if (distractores.size >= numOpciones - 1) break;
    const t = textoRodillos(otro)[ocultoIdx];
    if (t && t !== respuestaCorrecta) distractores.add(t);
  }
  while (distractores.size < numOpciones - 1) {
    distractores.add(ocultoIdx === 0 ? `X${distractores.size + 1}O` : `compuesto ${distractores.size + 1}`);
  }

  const opciones = barajar([
    { texto: respuestaCorrecta, correcta: true },
    ...[...distractores].map((texto) => ({ texto, correcta: false })),
  ]);

  const pregunta = ocultoIdx === 0
    ? '¿Qué FÓRMULA corresponde a estos nombres?'
    : '¿Cuál es el nombre SISTEMÁTICO / STOCK IUPAC correcto?';

  return {
    compuesto: c,
    rodillos,
    ocultoIdx,
    pregunta,
    opciones,
    respuestaCorrecta,
    pista: c.pista || '',
  };
}

/** Genera una ronda completa para la Tragaperras Química con 1 rodillo oculto y 4 opciones. */
export function generarRondaTragaperras(datos, almacen) {
  const pool = poolCompuestos(datos, almacen);
  return generarRondaCompuesto(elegir(pool), datos, almacen, { pool });
}

/** Resuelve premio o penalización de la miniprueba al superar una Casa según dificultad. */
export function resolverResultadoCasa(acierto, difId = 'normal') {
  if (acierto) {
    return {
      acierto: true,
      estado: 'bonus',
      coinsBase: 15,
      puntosDelta: 400,
      escudoDelta: 1,
      multMonedasOleada: 1,
      mensaje: '🎉 ¡BONUS DE CASA! +15 QuimiCoins (×dif), +400 pts y +1 escudo',
    };
  }
  if (difId === 'facil') {
    return {
      acierto: false,
      estado: 'neutro',
      coinsBase: 0,
      puntosDelta: 0,
      escudoDelta: 0,
      multMonedasOleada: 1,
      mensaje: 'Modo Cadete: sin penalización. ¡Repasa la pista y sigue adelante!',
    };
  }
  if (difId === 'dificil') {
    return {
      acierto: false,
      estado: 'penalizado',
      coinsBase: 0,
      puntosDelta: 0,
      escudoDelta: -1,
      multMonedasOleada: 0.5,
      mensaje: 'Modo PAU: pierdes el bonus, −1 bloque de escudo y −50% de monedas de la oleada.',
    };
  }
  return {
    acierto: false,
    estado: 'neutro',
    coinsBase: 0,
    puntosDelta: 0,
    escudoDelta: 0,
    multMonedasOleada: 1,
    mensaje: 'Modo Estándar: pierdes el bonus extra de la Casa, pero completas la oleada.',
  };
}

export function mostrarTragaperras(capa, { datos, almacen, audio, alCerrar, esBonus = false }) {
  let rachaSlot = 0;
  let ronda = null;
  let girando = false;
  const temporizadores = [];

  const limpiarTimers = () => {
    while (temporizadores.length) {
      const id = temporizadores.pop();
      clearTimeout(id);
      clearInterval(id);
    }
  };

  const cerrar = () => {
    limpiarTimers();
    alCerrar();
  };

  const etiquetas = ['Fórmula', 'Tradicional / Aceptado', 'Sistemática / Stock'];
  const pool = poolCompuestos(datos, almacen);

  function lanzarGiro() {
    limpiarTimers();
    girando = true;
    ronda = generarRondaTragaperras(datos, almacen);
    renderizarBase();

    const rodEls = [0, 1, 2].map((i) => capa.querySelector(`#rodillo-${i}`));
    const opcionesEl = capa.querySelector('#slot-opciones');
    const feedbackEl = capa.querySelector('#slot-feedback');
    const btnGirar = capa.querySelector('#btn-girar-slot');
    if (btnGirar) btnGirar.disabled = true;

    let paso = 0;
    const iv = setInterval(() => {
      paso++;
      audio.sfx('giro', { paso: paso % 6 });
      rodEls.forEach((el, idx) => {
        if (!el || !el.classList.contains('girando')) return;
        const m = pool[(paso + idx * 3) % pool.length];
        el.querySelector('.rodillo-valor').textContent = textoRodillos(m)[idx];
      });
    }, 75);
    temporizadores.push(iv);

    [450, 850, 1250].forEach((ms, idx) => {
      const t = setTimeout(() => {
        const el = rodEls[idx];
        if (!el) return;
        el.classList.remove('girando');
        const valEl = el.querySelector('.rodillo-valor');
        if (idx === ronda.ocultoIdx) {
          el.classList.add('oculto-reel');
          valEl.textContent = '❓';
        } else {
          valEl.textContent = ronda.rodillos[idx];
        }
        audio.sfx('rodillo_stop', { indice: idx });

        if (idx === 2) {
          clearInterval(iv);
          girando = false;
          if (opcionesEl) opcionesEl.classList.remove('oculto');
          if (feedbackEl) feedbackEl.innerHTML = `<span style="color:#5ad1ff">${escapar(ronda.pregunta)}</span>`;
        }
      }, ms);
      temporizadores.push(t);
    });
  }

  function responder(idx) {
    if (girando || !ronda) return;
    const elegida = ronda.opciones[idx];
    const botones = capa.querySelectorAll('.btn-opcion-slot');
    botones.forEach((b, i) => {
      b.disabled = true;
      if (ronda.opciones[i].correcta) b.classList.add('correcta');
      else if (i === idx) b.classList.add('erronea');
    });

    // Revelar el rodillo oculto
    const rodOculto = capa.querySelector(`#rodillo-${ronda.ocultoIdx}`);
    if (rodOculto) {
      rodOculto.classList.remove('oculto-reel');
      rodOculto.querySelector('.rodillo-valor').textContent = ronda.respuestaCorrecta;
    }

    const feedbackEl = capa.querySelector('#slot-feedback');
    const coinsEl = capa.querySelector('#slot-coins');
    const rachaEl = capa.querySelector('#slot-racha');
    const btnGirar = capa.querySelector('#btn-girar-slot');

    if (elegida.correcta) {
      rachaSlot++;
      const mult = Math.min(3, 1 + Math.floor((rachaSlot - 1) / 2) * 0.5);
      const premio = Math.round((esBonus ? 25 : 15) * mult);
      almacen.sumarMonedas(premio);
      audio.sfx('jackpot');
      if (feedbackEl) {
        feedbackEl.innerHTML = `<strong style="color:#ffd23f">🎉 ¡JACKPOT QUÍMICO! +${premio} QuimiCoins</strong> <small style="color:#39f08a">(Racha ×${rachaSlot} · mult. ×${mult.toFixed(1)})</small>`;
      }
    } else {
      rachaSlot = 0;
      audio.sfx('inestable');
      const pista = ronda.pista || `${ronda.rodillos[0]} → ${ronda.rodillos[2]}`;
      if (feedbackEl) {
        feedbackEl.innerHTML = `<strong style="color:#ff7a92">¡Casi! Era ${escapar(ronda.respuestaCorrecta)}.</strong> <span style="color:#ffd23f">💡 ${escapar(pista)}</span>`;
      }
    }

    if (coinsEl) coinsEl.textContent = String(almacen.datos.progreso.quimicoins);
    if (rachaEl) rachaEl.textContent = `×${rachaSlot}`;
    if (btnGirar) btnGirar.disabled = false;
  }

  function renderizarBase() {
    const coins = almacen.datos.progreso.quimicoins;
    const luces = Array.from({ length: 12 }, (_, i) => `<span class="bombilla${i % 2 ? ' par' : ''}"></span>`).join('');
    const rodillosHtml = [0, 1, 2].map((i) => `
      <div class="rodillo girando" id="rodillo-${i}">
        <span class="rodillo-etiq">${etiquetas[i]}</span>
        <strong class="rodillo-valor">⚛</strong>
      </div>
    `).join('');

    const opcionesHtml = ronda.opciones.map((op, i) => `
      <button type="button" class="btn btn-opcion-slot" data-op="${i}">${escapar(op.texto)}</button>
    `).join('');

    capa.innerHTML = `
      <section class="pantalla pantalla-inicio" aria-label="Tragaperras Química">
        <div class="cabecera-inicio">
          <div>
            <h2 style="margin:0;color:#ffd23f;font-size:26px">🎰 TRAGAPERRAS QUÍMICA ${esBonus ? '<span class="badge-kit">BONUS DE RACHA</span>' : ''}</h2>
            <p class="briefing-sub">Acertar el rodillo oculto da Jackpot de QuimiCoins para mejorar tu nave</p>
          </div>
          <div class="stats-barra">
            <div class="chip-stat oro"><span>QuimiCoins</span><strong id="slot-coins">${coins}</strong></div>
            <div class="chip-stat"><span>Racha Slot</span><strong id="slot-racha">×${rachaSlot}</strong></div>
          </div>
        </div>

        <div class="tragaperras-gabinete">
          <div class="luces-arcade">${luces}</div>
          <div class="rodillos-grid">${rodillosHtml}</div>
        </div>

        <div id="slot-feedback" class="slot-feedback">Girando rodillos moleculares…</div>
        <div id="slot-opciones" class="opciones-slot oculto">${opcionesHtml}</div>

        <div class="fila-acciones" style="justify-content:space-between">
          <button type="button" class="btn" id="btn-volver-slot">← Volver</button>
          <button type="button" class="btn btn-primario" id="btn-girar-slot" disabled>🎰 Girar de nuevo</button>
        </div>
      </section>
    `;

    capa.querySelector('#btn-volver-slot')?.addEventListener('click', () => {
      audio.sfx('clic');
      cerrar();
    });
    capa.querySelector('#btn-girar-slot')?.addEventListener('click', () => {
      audio.sfx('clic');
      lanzarGiro();
    });
    capa.querySelectorAll('.btn-opcion-slot').forEach((b) => {
      b.addEventListener('click', () => responder(Number(b.dataset.op)));
    });
  }

  lanzarGiro();
}

/** Miniprueba relámpago de 1 tirada al completar una oleada de Casas. */
export function mostrarMiniPruebaCasa(capa, { compuesto, datos, almacen, dificultad, audio, alResolver }) {
  const pool = poolCompuestos(datos, almacen);
  const ronda = generarRondaCompuesto(compuesto, datos, almacen, { pool, numOpciones: dificultad === 'facil' ? 3 : 4 });
  const etiquetas = ['Fórmula', 'Tradicional / Aceptado', 'Sistemática / Stock'];
  const luces = Array.from({ length: 12 }, (_, i) => `<span class="bombilla${i % 2 ? ' par' : ''}"></span>`).join('');
  const timers = [];
  let resultadoFinal = null;
  let respondido = false;

  const limpiar = () => {
    while (timers.length) {
      const id = timers.pop();
      clearTimeout(id);
      clearInterval(id);
    }
  };

  const riesgoTxt = dificultad === 'facil'
    ? 'Fácil: acierta para +bonus · si fallas no pierdes nada'
    : (dificultad === 'dificil'
      ? 'Difícil: acierta para +bonus · fallar quita −1 escudo y −50% monedas'
      : 'Normal: acierta para +bonus · fallar anula el bonus extra');

  const rodillosHtml = [0, 1, 2].map((i) => `
    <div class="rodillo girando" id="mini-rodillo-${i}">
      <span class="rodillo-etiq">${etiquetas[i]}</span>
      <strong class="rodillo-valor">⚛</strong>
    </div>
  `).join('');

  const opcionesHtml = ronda.opciones.map((op, i) => `
    <button type="button" class="btn btn-opcion-slot" data-op="${i}">${escapar(op.texto)}</button>
  `).join('');

  capa.innerHTML = `
    <section class="pantalla pantalla-compacta" aria-label="Miniprueba de Casas">
      <div style="text-align:center">
        <span class="badge-kit">🏠 DESAFÍO DE LA CASA · MINIPRUEBA RELÁMPAGO</span>
        <h2 style="margin:8px 0 2px;color:#ffd23f;font-size:24px">🎰 CONFIRMA EL COMPUESTO</h2>
        <p class="briefing-sub" style="margin:0">${escapar(riesgoTxt)}</p>
      </div>

      <div class="tragaperras-gabinete" style="width:100%">
        <div class="luces-arcade">${luces}</div>
        <div class="rodillos-grid">${rodillosHtml}</div>
      </div>

      <div id="mini-feedback" class="slot-feedback">Girando rodillos…</div>
      <div id="mini-opciones" class="opciones-slot oculto" style="width:100%">${opcionesHtml}</div>

      <div class="fila-acciones centrada">
        <button type="button" class="btn btn-primario oculto" id="btn-mini-continuar">Continuar →</button>
      </div>
    </section>
  `;

  const rodEls = [0, 1, 2].map((i) => capa.querySelector(`#mini-rodillo-${i}`));
  const opcionesEl = capa.querySelector('#mini-opciones');
  const feedbackEl = capa.querySelector('#mini-feedback');
  const btnCont = capa.querySelector('#btn-mini-continuar');

  let paso = 0;
  const iv = setInterval(() => {
    paso++;
    audio.sfx('giro', { paso: paso % 6 });
    rodEls.forEach((el, idx) => {
      if (!el || !el.classList.contains('girando')) return;
      const m = pool[(paso + idx * 2) % pool.length];
      el.querySelector('.rodillo-valor').textContent = textoRodillos(m)[idx];
    });
  }, 65);
  timers.push(iv);

  [220, 460, 700].forEach((ms, idx) => {
    timers.push(setTimeout(() => {
      const el = rodEls[idx];
      if (el) {
        el.classList.remove('girando');
        const oculto = idx === ronda.ocultoIdx;
        el.classList.toggle('oculto-reel', oculto);
        el.querySelector('.rodillo-valor').textContent = oculto ? '❓' : ronda.rodillos[idx];
        audio.sfx('rodillo_stop', { indice: idx });
      }
      if (idx === 2) {
        clearInterval(iv);
        if (feedbackEl) feedbackEl.innerHTML = `<strong style="color:#5ad1ff">${escapar(ronda.pregunta)}</strong>`;
        opcionesEl?.classList.remove('oculto');
      }
    }, ms));
  });

  capa.querySelectorAll('.btn-opcion-slot').forEach((b) => {
    b.addEventListener('click', () => {
      if (respondido) return;
      respondido = true;
      const idx = Number(b.dataset.op);
      const elegida = ronda.opciones[idx];
      resultadoFinal = resolverResultadoCasa(Boolean(elegida?.correcta), dificultad);

      capa.querySelectorAll('.btn-opcion-slot').forEach((btn, i) => {
        btn.disabled = true;
        if (ronda.opciones[i].correcta) btn.classList.add('correcta');
        else if (i === idx) btn.classList.add('erronea');
      });

      const rodOculto = rodEls[ronda.ocultoIdx];
      if (rodOculto) {
        rodOculto.classList.remove('oculto-reel');
        rodOculto.querySelector('.rodillo-valor').textContent = ronda.respuestaCorrecta;
      }

      audio.sfx(resultadoFinal.acierto ? 'jackpot' : 'inestable');
      if (feedbackEl) {
        const col = resultadoFinal.acierto ? '#39f08a' : (resultadoFinal.estado === 'penalizado' ? '#ff3b5c' : '#ffd23f');
        const extraPista = !resultadoFinal.acierto && ronda.pista ? ` <span style="color:#c9d4f2">💡 ${escapar(ronda.pista)}</span>` : '';
        feedbackEl.innerHTML = `<strong style="color:${col}">${escapar(resultadoFinal.mensaje)}</strong>${extraPista}`;
      }
      btnCont?.classList.remove('oculto');
    });
  });

  btnCont?.addEventListener('click', () => {
    audio.sfx('clic');
    limpiar();
    alResolver(resultadoFinal || resolverResultadoCasa(false, dificultad));
  });
}
