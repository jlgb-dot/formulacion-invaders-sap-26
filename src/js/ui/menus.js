// ─────────────────────────────────────────────────────────────
//  Gestión de pantallas HTML superpuestas:
//   · Inicio (con selector de dificultad, visor, audio y Botón Mágico)
//   · Briefing + Tabla Periódica Interactiva + Píldoras Mnemotécnicas
//   · Modal ✨ Botón Mágico (17 fases en 3 bloques)
//   · Pausa, Victoria y Derrota
// ─────────────────────────────────────────────────────────────
import { DIFICULTADES, HITOS_TRANSFORMACION } from '../config.js';
import { formatearTiempo } from '../core/util.js';
import { renderizarTabla } from './tabla.js';
import { mostrarHangar } from './hangar.js';
import { mostrarTragaperras, mostrarMiniPruebaCasa } from './tragaperras.js';
import { mostrarPuzzleTabla } from './puzzle_tabla.js';
import { mostrarSolitario } from './solitario.js';

const escapar = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export class Menus {
  constructor({ capa, hudFlotante, almacen, audio, datos, acciones }) {
    this.capa = capa;
    this.hudFlotante = hudFlotante;
    this.almacen = almacen;
    this.audio = audio;
    this.datos = datos;
    this.acciones = acciones;
    this.faseActual = null;
    this.bonusDisponible = false;
  }

  ocultar() {
    this.capa.innerHTML = '';
  }

  actualizarFlotante(visible, bonusDisponible = this.bonusDisponible) {
    this.bonusDisponible = Boolean(bonusDisponible);
    this.hudFlotante.classList.toggle('oculto', !visible);
    const aj = this.almacen.datos.ajustes;
    this.hudFlotante.classList.toggle('visor-abajo', aj.visor === 'abajo');
    const btnAudio = this.hudFlotante.querySelector('[data-accion="audio"]');
    if (btnAudio) btnAudio.textContent = aj.sonido ? '🔊 Audio' : '🔇 Silencio';
    const btnPista = this.hudFlotante.querySelector('[data-accion="pista"]');
    if (btnPista) btnPista.classList.toggle('oculto', aj.dificultad === 'dificil');
    const btnBonus = this.hudFlotante.querySelector('[data-accion="bonus-slot"]');
    if (btnBonus) btnBonus.classList.toggle('oculto', !this.bonusDisponible);
  }

  /** Fase jugable actual en Modo Historia (limitada a las disponibles en este sprint). */
  faseHistoriaActual() {
    const desbl = this.almacen.datos.progreso.faseDesbloqueada || 0;
    const disponibles = this.datos.curriculo.fases.filter((f) => f.disponible);
    const exacta = disponibles.find((f) => f.id === desbl);
    return exacta || disponibles.at(-1) || this.datos.curriculo.fases[0];
  }

  // ── Pantalla de Inicio ────────────────────────────────────
  mostrarInicio() {
    this.actualizarFlotante(false);
    const p = this.almacen.datos.progreso;
    const aj = this.almacen.datos.ajustes;
    const meta = this.faseHistoriaActual();
    const mejorRecord = Math.max(0, ...Object.values(p.records || {}));
    const creditos = p.creditos ?? 2;
    const hayPartida = Boolean(p.enCurso || p.faseDesbloqueada > 0 || (this.almacen.datos.transformacion || 0) > 0);
    const difActual = DIFICULTADES[aj.dificultad] || DIFICULTADES.normal;

    const tarjetasDif = Object.values(DIFICULTADES).map((d) => `
      <button type="button" class="tarjeta-dif${aj.dificultad === d.id ? ' activa' : ''}" data-dif="${d.id}">
        <strong>${d.nombre} · ${d.apodo}</strong>
        <span>${d.id === 'facil' ? 'Velocidad ×0,7 · Píldoras en combate' : d.id === 'normal' ? 'Velocidad estándar · 4 s inestable' : 'Velocidad ×1,25 · QuimiCoins ×1,5'}</span>
      </button>
    `).join('');

    this.capa.innerHTML = `
      <section class="pantalla pantalla-inicio" aria-label="Menú principal">
        <div class="cabecera-inicio">
          <div>
            <h1 class="titulo-juego">VALENCIA INVADERS</h1>
            <p class="subtitulo-juego">Camino a la PAU · Normativa IUPAC 2005 (Andalucía)</p>
          </div>
          <div class="stats-barra">
            <div class="chip-stat oro"><span>QuimiCoins</span><strong>${p.quimicoins}</strong></div>
            <div class="chip-stat oro"><span>Créditos</span><strong>🪙 ${creditos}</strong></div>
            <div class="chip-stat"><span>Nave</span><strong style="color:${HITOS_TRANSFORMACION[this.almacen.datos.transformacion || 0].color}">${escapar(HITOS_TRANSFORMACION[this.almacen.datos.transformacion || 0].nombre.replace('Nave ', ''))}</strong></div>
            <div class="chip-stat"><span>Fase historia</span><strong>${meta.etiqueta}</strong></div>
            ${p.completadas?.[16] ? '<div class="chip-stat oro"><span>Rango</span><strong>🎓 Graduado PAU</strong></div>' : ''}
            <div class="chip-stat"><span>Mejor récord</span><strong>${String(mejorRecord).padStart(6, '0')}</strong></div>
          </div>
        </div>

        <div class="fila-acciones">
          <button type="button" class="btn btn-primario" id="btn-jugar">
            ${hayPartida ? `${meta.id === 16 ? '🏆' : '▶'} Continuar · ${escapar(meta.etiqueta)} (🪙 ${creditos})` : '🚀 Empezar Misión · Fase 0 (🪙 2 créditos)'}
          </button>
          ${hayPartida ? '<button type="button" class="btn" id="btn-nueva-partida">🆕 Nueva Partida</button>' : ''}
          <button type="button" class="btn btn-magico" id="btn-magico">
            ✨ Botón Mágico
          </button>
          <button type="button" class="btn" id="btn-hangar">
            🛠 Hangar
          </button>
          <button type="button" class="btn" id="btn-tragaperras">
            🎰 Tragaperras
          </button>
          <button type="button" class="btn" id="btn-tabla">
            ⚛ Tabla Periódica
          </button>
          <button type="button" class="btn" id="btn-puzzle-ini">
            🧩 Puzzle Tabla
          </button>
          <button type="button" class="btn" id="btn-solitario-ini">
            🃏 Solitario
          </button>
        </div>

        <div>
          <p class="bloque-titulo">Nivel de Dificultad</p>
          <div class="selector-dif">${tarjetasDif}</div>
          <div class="dif-desc" id="dif-desc">${escapar(difActual.descripcion)}</div>
        </div>

        <div class="fila-opciones">
          <div class="grupo-pill">
            <span>Visor de nomenclatura:</span>
            <button type="button" class="pill${aj.visor !== 'abajo' ? ' activo' : ''}" data-visor="arriba">Arriba</button>
            <button type="button" class="pill${aj.visor === 'abajo' ? ' activo' : ''}" data-visor="abajo">Abajo</button>
          </div>
          <div class="grupo-pill">
            <span>Audio retro:</span>
            <button type="button" class="pill${aj.sonido ? ' activo' : ''}" id="btn-sfx">${aj.sonido ? 'SFX ON' : 'SFX OFF'}</button>
            <button type="button" class="pill${aj.musica ? ' activo' : ''}" id="btn-mus">${aj.musica ? 'Música ON' : 'Música OFF'}</button>
          </div>
          <div class="grupo-pill">
            <button type="button" class="pill" id="btn-reset-logros" title="Restablece nave, créditos y logros (ideal para ordenadores compartidos)">🗑 Reiniciar logros</button>
          </div>
        </div>

        <div class="controles-leyenda">
          <span><kbd>WASD</kbd> / <kbd>Flechas</kbd> Mover</span>
          <span><kbd>Espacio</kbd> Disparar</span>
          <span><kbd>Q</kbd> / <kbd>1</kbd>–<kbd>4</kbd> Cambiar arma (−e⁻ / +e⁻ / Enlace / Desintegrador)</span>
          <span><kbd>J</kbd> / <kbd>K</kbd> / <kbd>L</kbd> Disparo directo</span>
          <span><kbd>F</kbd> Overdrive (SS God)</span>
          <span><kbd>H</kbd> Pista</span>
          <span><kbd>V</kbd> Mover visor</span>
          <span><kbd>Esc</kbd> / <kbd>P</kbd> Pausa</span>
        </div>
      </section>
    `;

    this.enlazarClick('#btn-jugar', () => {
      if (!hayPartida) this.almacen.iniciarNuevaPartida({ borrarLogros: false });
      const metaActual = this.faseHistoriaActual();
      const f = this.datos.fases[metaActual.id];
      this.mostrarBriefing(f, { kit: false, volverA: 'inicio' });
    });
    const btnNueva = this.capa.querySelector('#btn-nueva-partida');
    btnNueva?.addEventListener('click', () => {
      this.audio.desbloquear();
      this.audio.sfx('clic');
      if (btnNueva.dataset.confirmando !== '1') {
        btnNueva.dataset.confirmando = '1';
        btnNueva.textContent = '⚠ ¿Empezar desde 0? Pulsa otra vez';
        setTimeout(() => {
          if (btnNueva.isConnected) {
            btnNueva.dataset.confirmando = '0';
            btnNueva.textContent = '🆕 Nueva Partida';
          }
        }, 3500);
        return;
      }
      this.almacen.iniciarNuevaPartida({ borrarLogros: false });
      this.mostrarBriefing(this.datos.fases[0], { kit: false, volverA: 'inicio' });
    });
    const btnReset = this.capa.querySelector('#btn-reset-logros');
    btnReset?.addEventListener('click', () => {
      this.audio.desbloquear();
      this.audio.sfx('clic');
      if (btnReset.dataset.confirmando !== '1') {
        btnReset.dataset.confirmando = '1';
        btnReset.textContent = '⚠ Pulsa otra vez para borrar logros';
        setTimeout(() => {
          if (btnReset.isConnected) {
            btnReset.dataset.confirmando = '0';
            btnReset.textContent = '🗑 Reiniciar logros';
          }
        }, 3500);
        return;
      }
      this.almacen.iniciarNuevaPartida({ borrarLogros: true });
      this.mostrarInicio();
    });
    this.enlazarClick('#btn-magico', () => this.mostrarMagico('inicio'));
    this.enlazarClick('#btn-hangar', () => this.mostrarHangar('inicio'));
    this.enlazarClick('#btn-tragaperras', () => this.mostrarTragaperras('inicio'));
    this.enlazarClick('#btn-tabla', () => {
      const f = this.datos.fases[meta.id];
      this.mostrarBriefing(f, { kit: false, soloConsulta: true, volverA: 'inicio' });
    });
    this.enlazarClick('#btn-puzzle-ini', () => this.mostrarPuzzleTabla('inicio'));
    this.enlazarClick('#btn-solitario-ini', () => this.mostrarSolitario('inicio'));

    this.capa.querySelectorAll('[data-dif]').forEach((b) => {
      b.addEventListener('click', () => {
        this.audio.desbloquear();
        this.audio.sfx('clic');
        aj.dificultad = b.dataset.dif;
        this.almacen.guardar();
        this.mostrarInicio();
      });
    });

    this.capa.querySelectorAll('[data-visor]').forEach((b) => {
      b.addEventListener('click', () => {
        this.audio.desbloquear();
        this.audio.sfx('clic');
        aj.visor = b.dataset.visor;
        this.almacen.guardar();
        this.acciones.alCambiarVisor?.();
        this.mostrarInicio();
      });
    });

    this.enlazarClick('#btn-sfx', () => {
      aj.sonido = !aj.sonido;
      this.almacen.guardar();
      this.audio.aplicarAjustes();
      this.mostrarInicio();
    });
    this.enlazarClick('#btn-mus', () => {
      aj.musica = !aj.musica;
      this.almacen.guardar();
      this.audio.aplicarAjustes();
      this.mostrarInicio();
    });
  }

  // ── Briefing + Tabla Periódica Interactiva ────────────────
  mostrarBriefing(fase, { kit = false, soloConsulta = false, volverA = 'inicio' } = {}) {
    this.actualizarFlotante(false);
    const meta = this.datos.curriculo.fases.find((f) => f.id === fase.id);
    const pildorasHtml = (fase.pildoras || []).map((p) => `
      <article class="pildora-card">
        <strong>💊 ${escapar(p.titulo)}</strong>
        <p>${escapar(p.texto)}</p>
      </article>
    `).join('');

    this.capa.innerHTML = `
      <section class="pantalla pantalla-ancha" aria-label="Mapa de Misión y Tabla Periódica">
        <div class="briefing-cabecera">
          <div>
            <div class="tabs-tabla" style="margin-bottom:4px">
              <button type="button" class="pill activo" data-tab-brief="inspector">⚛ Inspector</button>
              <button type="button" class="pill" data-tab-brief="puzzle">🧩 Puzzle Tabla</button>
              <button type="button" class="pill" data-tab-brief="solitario">🃏 Solitario Químico</button>
            </div>
            <h2>${escapar(meta?.etiqueta || `Fase ${fase.id}`)} · ${escapar(fase.titulo)} ${kit ? '<span class="badge-kit">✨ Kit de Práctica equipado</span>' : ''}</h2>
            <p class="briefing-sub">${escapar(fase.subtitulo)} · ${fase.compuestos.length} compuestos · Grupos protagonistas iluminados</p>
          </div>
          <button type="button" class="btn btn-magico" id="btn-magico-tabla">✨ Botón Mágico (Elegir Fase)</button>
        </div>

        <div class="briefing-cuerpo">
          <div class="col-tabla">
            <div class="tabla-contenedor" id="tabla-slot"></div>
          </div>
          <div class="col-pildoras">
            <p class="intro-fase">${escapar(fase.intro)}</p>
            <div class="pildoras-lista">${pildorasHtml}</div>
          </div>
        </div>

        <div class="fila-acciones" style="justify-content:space-between">
          <button type="button" class="btn" id="btn-volver">← Volver</button>
          <div class="fila-acciones">
            ${soloConsulta
              ? '<button type="button" class="btn btn-primario" id="btn-despegar">🚀 Jugar esta fase</button>'
              : '<button type="button" class="btn btn-primario" id="btn-despegar">🚀 Despegar (Iniciar Misión)</button>'}
          </div>
        </div>
      </section>
    `;

    renderizarTabla(this.capa.querySelector('#tabla-slot'), {
      elementos: this.datos.elementos,
      fase,
    });

    this.enlazarClick('#btn-magico-tabla', () => this.mostrarMagico('briefing', fase, { kit, soloConsulta }));
    this.capa.querySelectorAll('[data-tab-brief]').forEach((b) => {
      b.addEventListener('click', () => {
        const dest = b.dataset.tabBrief;
        if (dest === 'inspector') return;
        this.audio.desbloquear();
        this.audio.sfx('clic');
        if (dest === 'puzzle') this.mostrarPuzzleTabla(volverA);
        else if (dest === 'solitario') this.mostrarSolitario(volverA);
      });
    });
    this.enlazarClick('#btn-volver', () => {
      if (volverA === 'pausa') this.mostrarPausa();
      else this.mostrarInicio();
    });
    this.enlazarClick('#btn-despegar', () => this.acciones.iniciarMision(fase.id, { kit }));
  }

  // ── Modal ✨ Botón Mágico (Salto Cuántico / 17 Fases) ─────
  mostrarMagico(origen = 'inicio', fasePrevia = null, optsPrevios = {}) {
    const desbl = this.almacen.datos.progreso.faseDesbloqueada || 0;
    const comp = this.almacen.datos.progreso.completadas || {};

    const bloquesHtml = this.datos.curriculo.bloques.map((b) => {
      const cards = b.fases.map((fid) => {
        const f = this.datos.curriculo.fases.find((x) => x.id === fid);
        if (!f) return '';
        const est = comp[f.id]?.estrellas || 0;
        const estrellasTxt = est > 0 ? '★'.repeat(est) + '☆'.repeat(3 - est) : '';
        const requiereKit = f.disponible && f.id > desbl;
        const badge = f.disponible
          ? (requiereKit ? '<span class="tag-kit">✨ Kit de Práctica</span>' : (estrellasTxt ? `<span style="color:#ffd23f">${estrellasTxt}</span>` : '<span style="color:#39f08a">Disponible</span>'))
          : `<span class="tag-sprint">Próximamente · Sprint ${f.sprint}</span>`;

        return `
          <button type="button" class="fase-card${f.disponible ? '' : ' bloqueada'}${f.id === 16 ? ' fase-card-boss' : ''}" data-fase-id="${f.id}" ${f.disponible ? '' : 'disabled'}>
            <div class="fase-card-top">
              <span>${escapar(f.etiqueta)} · ${f.id === 16 ? '10 retos + Boss Final' : (f.compuestos > 0 ? `${f.compuestos} comp.` : 'Jefe Final')}</span>
              ${badge}
            </div>
            <strong>${escapar(f.titulo)}</strong>
            <span>${escapar(f.subtitulo)}</span>
          </button>
        `;
      }).join('');

      return `
        <div>
          <h3 class="bloque-titulo-sec">${escapar(b.nombre)} <small>${escapar(b.lema)}</small></h3>
          <div class="fases-grid">${cards}</div>
        </div>
      `;
    }).join('');

    this.capa.innerHTML = `
      <section class="pantalla pantalla-ancha" aria-label="Botón Mágico: Elegir Fase">
        <div class="briefing-cabecera">
          <div>
            <h2>✨ Botón Mágico · Salto Cuántico</h2>
            <p class="briefing-sub">Salta directamente a cualquier fase para repasar. Si aún no la has desbloqueado, tu nave equipará el Kit de Práctica automáticamente.</p>
          </div>
          <button type="button" class="btn" id="btn-cerrar-magico">✕ Cerrar</button>
        </div>
        <div class="bloques-magico">${bloquesHtml}</div>
      </section>
    `;

    this.enlazarClick('#btn-cerrar-magico', () => {
      if (origen === 'briefing' && fasePrevia) this.mostrarBriefing(fasePrevia, optsPrevios);
      else this.mostrarInicio();
    });

    this.capa.querySelectorAll('[data-fase-id]:not([disabled])').forEach((b) => {
      b.addEventListener('click', () => {
        this.audio.desbloquear();
        this.audio.sfx('clic');
        const id = Number(b.dataset.faseId);
        const f = this.datos.fases[id];
        const kit = id > desbl;
        this.mostrarBriefing(f, { kit, volverA: 'inicio' });
      });
    });
  }

  // ── Pausa (con cambios en vivo de dificultad y visor) ─────
  mostrarPausa(fase) {
    if (fase) this.faseActual = fase;
    const aj = this.almacen.datos.ajustes;
    const difs = Object.values(DIFICULTADES).map((d) => `
      <button type="button" class="pill${aj.dificultad === d.id ? ' activo' : ''}" data-dif="${d.id}">${d.nombre}</button>
    `).join('');

    this.capa.innerHTML = `
      <section class="pantalla pantalla-compacta" aria-label="Pausa">
        <h2 style="margin:0;font-size:28px;color:#5ad1ff">⏸ MISIÓN EN PAUSA</h2>
        <p style="margin:0;color:#8a9cc8">${escapar(this.faseActual?.titulo || '')}</p>

        <div class="grupo-pill" style="justify-content:center">
          <span>Dificultad:</span>${difs}
        </div>

        <div class="grupo-pill" style="justify-content:center">
          <span>Visor:</span>
          <button type="button" class="pill${aj.visor !== 'abajo' ? ' activo' : ''}" data-visor="arriba">Arriba</button>
          <button type="button" class="pill${aj.visor === 'abajo' ? ' activo' : ''}" data-visor="abajo">Abajo</button>
          <button type="button" class="pill${aj.sonido ? ' activo' : ''}" id="p-sfx">${aj.sonido ? '🔊 SFX' : '🔇 SFX'}</button>
          <button type="button" class="pill${aj.musica ? ' activo' : ''}" id="p-mus">${aj.musica ? '🎵 Música' : '🎵 Off'}</button>
        </div>

        <div class="fila-acciones centrada">
          <button type="button" class="btn btn-primario" id="btn-reanudar">▶ Reanudar</button>
          <button type="button" class="btn" id="btn-pausa-tabla">⚛ Tabla y Píldoras</button>
          <button type="button" class="btn" id="btn-reiniciar">↻ Reiniciar fase</button>
          <button type="button" class="btn btn-peligro" id="btn-salir">Salir al inicio</button>
        </div>
      </section>
    `;

    this.enlazarClick('#btn-reanudar', () => this.acciones.reanudar());
    this.enlazarClick('#btn-reiniciar', () => this.acciones.reiniciarFase());
    this.enlazarClick('#btn-salir', () => this.acciones.salirInicio());
    this.enlazarClick('#btn-pausa-tabla', () => {
      if (this.faseActual) this.mostrarBriefing(this.faseActual, { soloConsulta: true, volverA: 'pausa' });
    });

    this.capa.querySelectorAll('[data-dif]').forEach((b) => {
      b.addEventListener('click', () => {
        this.audio.sfx('clic');
        aj.dificultad = b.dataset.dif;
        this.almacen.guardar();
        this.mostrarPausa();
      });
    });
    this.capa.querySelectorAll('[data-visor]').forEach((b) => {
      b.addEventListener('click', () => {
        this.audio.sfx('clic');
        aj.visor = b.dataset.visor;
        this.almacen.guardar();
        this.acciones.alCambiarVisor?.();
        this.mostrarPausa();
      });
    });
    this.enlazarClick('#p-sfx', () => {
      aj.sonido = !aj.sonido;
      this.almacen.guardar();
      this.audio.aplicarAjustes();
      this.mostrarPausa();
    });
    this.enlazarClick('#p-mus', () => {
      aj.musica = !aj.musica;
      this.almacen.guardar();
      this.audio.aplicarAjustes();
      this.mostrarPausa();
    });
  }

  // ── Victoria ──────────────────────────────────────────────
  mostrarVictoria(r) {
    this.actualizarFlotante(false);
    const estrellas = '★'.repeat(r.estrellas) + '☆'.repeat(3 - r.estrellas);
    const siguiente = this.datos.curriculo.fases.find((f) => f.id === r.faseId + 1 && f.disponible);
    const esPAU = r.faseId === 16;
    const nota = r.notaPAU ?? 7.5;
    const mencion = nota >= 9.5 ? 'Matrícula de Honor' : (nota >= 9 ? 'Sobresaliente' : (nota >= 7 ? 'Notable' : 'Aprobado'));
    const gradBanner = esPAU ? `
      <div class="banner-graduacion">
        <div>
          <strong>🎓 Calificación PAU Andalucía</strong>
          <span>${mencion} · Has dominado la Galaxia IUPAC</span>
        </div>
        <div class="nota-pau">${nota.toFixed(2).replace('.', ',')} / 10</div>
      </div>
    ` : '';
    const badgeJefe = r.jefeDerrotado
      ? `<div class="badge-kit" style="border-color:${esPAU ? '#ffd23f' : '#ff3b5c'};color:${esPAU ? '#fff3a1' : '#ffd0d8'};background:${esPAU ? 'rgba(255,210,63,0.18)' : 'rgba(255,59,92,0.18)'}">${esPAU ? '🎓 Medalla de Graduado PAU' : `☠ ${escapar(r.jefeNombre || 'Némesis')} derrotado`} (+${r.botinJefe} QuimiCoins)</div>`
      : '';

    this.capa.innerHTML = `
      <section class="pantalla pantalla-compacta" aria-label="Fase completada">
        <div class="estrellas">${estrellas}</div>
        <h2 style="margin:0;color:${esPAU ? '#ffd23f' : '#39f08a'}">${esPAU ? '🏆 ¡PAU SUPERADA! CADETE GRADUADO EN LA GALAXIA IUPAC' : `¡FASE ${r.faseId} COMPLETADA!`}</h2>
        <p style="margin:0;color:#c9d4f2">${escapar(r.titulo)}</p>
        ${gradBanner}
        ${badgeJefe}
        ${r.creditoGanado ? '<div class="badge-kit" style="border-color:#ffd23f;color:#fff3a1;background:rgba(255,210,63,0.18)">🪙 +1 CRÉDITO EXTRA DESBLOQUEADO (Excelente precisión)</div>' : ''}

        <div class="resumen-grid">
          <div class="resumen-celda"><span>Puntuación</span><strong>${r.puntos}</strong></div>
          <div class="resumen-celda"><span>QuimiCoins</span><strong style="color:#ffd23f">+${r.monedas}</strong></div>
          <div class="resumen-celda"><span>✨ En orden</span><strong style="color:#ffd23f">${r.enOrden ?? 0}/${r.total}</strong></div>
          <div class="resumen-celda"><span>Oleadas perfectas</span><strong>${r.perfectas}/${r.total}</strong></div>
          <div class="resumen-celda"><span>Mejor racha</span><strong>×${r.mejorRacha}</strong></div>
          <div class="resumen-celda"><span>Tiempo</span><strong>${formatearTiempo(r.tiempo)}</strong></div>
          <div class="resumen-celda"><span>⚠ Inestables</span><strong style="color:#ffb020">${r.inestables}</strong></div>
          <div class="resumen-celda"><span>💥 Explosiones</span><strong style="color:${r.explosiones > 0 ? '#ff3b5c' : '#39f08a'}">${r.explosiones}</strong></div>
        </div>

        <div class="fila-acciones centrada">
          ${siguiente ? `<button type="button" class="btn btn-primario" id="btn-sig">🚀 Siguiente: ${escapar(siguiente.etiqueta)}</button>` : ''}
          <button type="button" class="btn" id="btn-hangar-vic">🛠 Hangar</button>
          <button type="button" class="btn" id="btn-slot-vic">🎰 Tragaperras</button>
          <button type="button" class="btn" id="btn-rep">↻ Repetir</button>
          <button type="button" class="btn btn-magico" id="btn-mag-vic">✨ Botón Mágico</button>
          <button type="button" class="btn" id="btn-ini-vic">Inicio</button>
        </div>
      </section>
    `;

    if (siguiente) {
      this.enlazarClick('#btn-sig', () => this.mostrarBriefing(this.datos.fases[siguiente.id], { kit: false, volverA: 'inicio' }));
    }
    this.enlazarClick('#btn-hangar-vic', () => this.mostrarHangar('victoria', r));
    this.enlazarClick('#btn-slot-vic', () => this.mostrarTragaperras('victoria', { resumenPrevio: r }));
    this.enlazarClick('#btn-rep', () => this.acciones.reiniciarFase());
    this.enlazarClick('#btn-mag-vic', () => this.mostrarMagico('inicio'));
    this.enlazarClick('#btn-ini-vic', () => this.acciones.salirInicio());
  }

  mostrarHangar(volverA = 'inicio', resumenPrevio = null) {
    this.actualizarFlotante(false);
    mostrarHangar(this.capa, {
      almacen: this.almacen,
      audio: this.audio,
      alCerrar: () => {
        if (volverA === 'victoria' && resumenPrevio) this.mostrarVictoria(resumenPrevio);
        else this.mostrarInicio();
      },
    });
  }

  mostrarMiniPruebaCasa(compuesto, alResolver) {
    this.actualizarFlotante(false);
    mostrarMiniPruebaCasa(this.capa, {
      compuesto,
      datos: this.datos,
      almacen: this.almacen,
      dificultad: this.almacen.datos.ajustes.dificultad || 'normal',
      audio: this.audio,
      alResolver,
    });
  }

  mostrarTragaperras(volverA = 'inicio', { esBonus = false, resumenPrevio = null } = {}) {
    this.actualizarFlotante(false);
    mostrarTragaperras(this.capa, {
      datos: this.datos,
      almacen: this.almacen,
      audio: this.audio,
      esBonus,
      alCerrar: () => {
        if (volverA === 'juego') this.acciones.reanudar();
        else if (volverA === 'victoria' && resumenPrevio) this.mostrarVictoria(resumenPrevio);
        else this.mostrarInicio();
      },
    });
  }

  mostrarPuzzleTabla(volverA = 'inicio') {
    this.actualizarFlotante(false);
    const cerrar = () => {
      if (volverA === 'pausa') this.mostrarPausa();
      else this.mostrarInicio();
    };
    mostrarPuzzleTabla(this.capa, {
      elementos: this.datos.elementos,
      almacen: this.almacen,
      audio: this.audio,
      alCerrar: cerrar,
      alCambiarPestana: (tab) => {
        if (tab === 'inspector') {
          const f = this.datos.fases[this.faseHistoriaActual().id];
          this.mostrarBriefing(f, { soloConsulta: true, volverA });
        } else if (tab === 'solitario') {
          this.mostrarSolitario(volverA);
        }
      },
    });
  }

  mostrarSolitario(volverA = 'inicio') {
    this.actualizarFlotante(false);
    const cerrar = () => {
      if (volverA === 'pausa') this.mostrarPausa();
      else this.mostrarInicio();
    };
    mostrarSolitario(this.capa, {
      datos: this.datos,
      almacen: this.almacen,
      audio: this.audio,
      alCerrar: cerrar,
      alCambiarPestana: (tab) => {
        if (tab === 'inspector') {
          const f = this.datos.fases[this.faseHistoriaActual().id];
          this.mostrarBriefing(f, { soloConsulta: true, volverA });
        } else if (tab === 'puzzle') {
          this.mostrarPuzzleTabla(volverA);
        }
      },
    });
  }

  // ── Derrota (Sistema de Créditos / Game Over) ────────────
  mostrarDerrota(r) {
    this.actualizarFlotante(false);
    const consejo = r.consejo || 'Revisa el grupo del elemento en la Tabla Periódica: su posición te chiva la valencia.';
    const creditos = this.almacen.datos.progreso.creditos ?? 0;
    const gameOver = !r.kit && creditos <= 0;

    const botonesHtml = r.kit
      ? `
        <button type="button" class="btn btn-primario" id="btn-reintentar-ol">↻ Reintentar repaso (oleada ${r.oleada})</button>
        <button type="button" class="btn btn-magico" id="btn-mag-der">✨ Botón Mágico</button>
        <button type="button" class="btn" id="btn-ini-der">Inicio</button>
      `
      : (gameOver
        ? `
          <button type="button" class="btn btn-primario" id="btn-empezar-cero">🆕 Empezar desde cero (🪙 2 créditos)</button>
          <button type="button" class="btn btn-magico" id="btn-mag-der">✨ Botón Mágico</button>
          <button type="button" class="btn" id="btn-ini-der">Inicio</button>
        `
        : `
          <button type="button" class="btn btn-primario" id="btn-usar-credito">🪙 Continuar (usar 1 crédito · quedan ${creditos})</button>
          <button type="button" class="btn" id="btn-reiniciar-der">Reiniciar fase</button>
          <button type="button" class="btn" id="btn-ini-der">Inicio</button>
        `);

    this.capa.innerHTML = `
      <section class="pantalla pantalla-compacta" aria-label="Escudo agotado">
        <h2 style="margin:0;color:#ff3b5c">${gameOver ? '☠ GAME OVER · SIN CRÉDITOS' : '💥 ESCUDO AGOTADO'}</h2>
        <p style="margin:0;color:#c9d4f2">
          ${gameOver
            ? `Te quedaste sin créditos en la oleada ${r.oleada}/${r.total} de <strong>${escapar(r.titulo)}</strong>. Reinicia tu nave para intentarlo de nuevo.`
            : `¡Ánimo, cadete! Te quedaste en la oleada ${r.oleada}/${r.total} de <strong>${escapar(r.titulo)}</strong>.`}
        </p>

        <div class="resumen-grid">
          <div class="resumen-celda"><span>Puntuación</span><strong>${r.puntos}</strong></div>
          <div class="resumen-celda"><span>QuimiCoins</span><strong style="color:#ffd23f">+${r.monedas}</strong></div>
          <div class="resumen-celda"><span>🪙 Créditos</span><strong style="color:${creditos > 0 ? '#ffd23f' : '#ff3b5c'}">${creditos}</strong></div>
        </div>

        <div class="caja-consejo">
          <strong>💡 CONSEJO DEL PROFE PARA RETOMARLO</strong>
          ${escapar(consejo)}
        </div>

        <div class="fila-acciones centrada">${botonesHtml}</div>
      </section>
    `;

    this.enlazarClick('#btn-reintentar-ol', () => this.acciones.reintentarOleada());
    this.enlazarClick('#btn-usar-credito', () => {
      if (this.almacen.usarCredito()) this.acciones.reintentarOleada();
      else this.mostrarDerrota(r);
    });
    this.enlazarClick('#btn-empezar-cero', () => {
      this.almacen.iniciarNuevaPartida({ borrarLogros: false });
      this.acciones.iniciarMision(0, { kit: false });
    });
    this.enlazarClick('#btn-reiniciar-der', () => this.acciones.reiniciarFase());
    this.enlazarClick('#btn-mag-der', () => this.mostrarMagico('inicio'));
    this.enlazarClick('#btn-ini-der', () => this.acciones.salirInicio());
  }

  enlazarClick(selector, fn) {
    const el = this.capa.querySelector(selector);
    if (!el) return;
    el.addEventListener('click', () => {
      this.audio.desbloquear();
      this.audio.sfx('clic');
      fn();
    });
  }
}
