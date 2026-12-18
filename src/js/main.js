// ─────────────────────────────────────────────────────────────
//  Punto de entrada: bucle 60 FPS, HiDPI, modo atracción y flujo
// ─────────────────────────────────────────────────────────────
import { ANCHO, ALTO, PASO } from './config.js';
import { Almacen } from './core/almacen.js';
import { Entrada } from './core/entrada.js';
import { Audio } from './core/audio.js';
import { cargarDatos, validarTodo } from './datos/cargador.js';
import { Fondo } from './juego/fondo.js';
import { Juego } from './juego/juego.js';
import { Menus } from './ui/menus.js';

const canvas = document.getElementById('juego');
const ctx = canvas.getContext('2d');
const capa = document.getElementById('capa-ui');
const hudFlotante = document.getElementById('hud-flotante');
const avisoServidor = document.getElementById('aviso-servidor');

function ajustarCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = ANCHO * dpr;
  canvas.height = ALTO * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
ajustarCanvas();
window.addEventListener('resize', ajustarCanvas);

const almacen = new Almacen();
const entrada = new Entrada();
const audio = new Audio(almacen);
const fondo = new Fondo();

let datos = null;
let menus = null;
let estado = 'menu'; // 'menu' | 'jugando' | 'pausa'
let juegoActivo = null;
let demo = null;
let demoFaseIdx = 0;

function desbloquearAudio() {
  audio.desbloquear();
  window.removeEventListener('pointerdown', desbloquearAudio);
  window.removeEventListener('keydown', desbloquearAudio);
}
window.addEventListener('pointerdown', desbloquearAudio);
window.addEventListener('keydown', desbloquearAudio);

function alternarVisor() {
  const aj = almacen.datos.ajustes;
  aj.visor = aj.visor === 'abajo' ? 'arriba' : 'abajo';
  almacen.guardar();
  menus?.actualizarFlotante(estado === 'jugando');
  if (juegoActivo && estado !== 'menu') {
    juegoActivo.hud.mostrarAviso(`Visor: ${aj.visor.toUpperCase()}`, '#5ad1ff');
  }
}

function alternarPausa() {
  if (estado === 'jugando') {
    estado = 'pausa';
    audio.intensidad = 0;
    entrada.capturar = false;
    menus.actualizarFlotante(false);
    menus.mostrarPausa(juegoActivo.fase);
  } else if (estado === 'pausa') {
    estado = 'jugando';
    if (juegoActivo?.jugador?.overdrive > 0) audio.intensidad = 1;
    else if (juegoActivo?.estadoOleada === 'jefe') audio.intensidad = 0.75;
    entrada.capturar = true;
    menus.ocultar();
    menus.actualizarFlotante(true);
  }
}

function salirAInicio() {
  estado = 'menu';
  audio.intensidad = 0;
  fondo.setBioma(null);
  entrada.capturar = false;
  menus.actualizarFlotante(false, false);
  menus.mostrarInicio();
}

function iniciarMision(faseId, { kit = false } = {}) {
  const fase = datos.fases[faseId];
  if (!fase) return;
  audio.intensidad = 0;
  fondo.setBioma(faseId);
  juegoActivo = new Juego({
    audio,
    entrada,
    almacen,
    demo: false,
    eventos: {
      alCompletar: (resumen) => {
        entrada.capturar = false;
        menus.mostrarVictoria(resumen);
      },
      alFallar: (resumen) => {
        entrada.capturar = false;
        menus.mostrarDerrota(resumen);
      },
      alBonusTragaperras: () => {
        menus.actualizarFlotante(estado === 'jugando', true);
      },
      alMiniPruebaCasa: (compuesto, alTerminar) => {
        estado = 'pausa';
        audio.intensidad = 0;
        entrada.capturar = false;
        menus.mostrarMiniPruebaCasa(compuesto, (res) => {
          menus.ocultar();
          estado = 'jugando';
          entrada.capturar = true;
          menus.actualizarFlotante(true, false);
          alTerminar(res);
        });
      },
    },
  });
  juegoActivo.iniciarFase(fase, { kit });
  estado = 'jugando';
  entrada.capturar = true;
  menus.ocultar();
  menus.actualizarFlotante(true, false);
}

function iniciarDemo() {
  const disponibles = Object.values(datos.fases);
  if (!disponibles.length) return;
  demo = new Juego({
    audio,
    entrada,
    almacen,
    demo: true,
    eventos: {
      alCompletar: () => {
        demoFaseIdx = (demoFaseIdx + 1) % disponibles.length;
        demo.iniciarFase(disponibles[demoFaseIdx]);
      },
    },
  });
  demo.iniciarFase(disponibles[demoFaseIdx]);
}

// Botones flotantes en combate
hudFlotante.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-accion]');
  if (!btn) return;
  audio.desbloquear();
  audio.sfx('clic');
  const ac = btn.dataset.accion;
  if (ac === 'bonus-slot' && estado === 'jugando') {
    estado = 'pausa';
    audio.intensidad = 0;
    entrada.capturar = false;
    menus.actualizarFlotante(false, false);
    menus.mostrarTragaperras('juego', { esBonus: true });
  } else if (ac === 'pista') juegoActivo?.hud.alternarPista();
  else if (ac === 'pausa') alternarPausa();
  else if (ac === 'visor') alternarVisor();
  else if (ac === 'audio') {
    const aj = almacen.datos.ajustes;
    aj.sonido = !aj.sonido;
    aj.musica = aj.sonido;
    almacen.guardar();
    audio.aplicarAjustes();
    menus.actualizarFlotante(estado === 'jugando');
  }
});

// Atajos globales
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if ((e.code === 'Escape' || e.code === 'KeyP') && (estado === 'jugando' || estado === 'pausa')) {
    e.preventDefault();
    alternarPausa();
  } else if (e.code === 'KeyV' && (estado === 'jugando' || estado === 'pausa')) {
    e.preventDefault();
    alternarVisor();
    if (estado === 'pausa') menus.mostrarPausa();
  } else if (e.code === 'KeyM') {
    const aj = almacen.datos.ajustes;
    aj.sonido = !aj.sonido;
    almacen.guardar();
    audio.aplicarAjustes();
    menus?.actualizarFlotante(estado === 'jugando');
  }
});

async function arrancar() {
  if (window.location.protocol === 'file:') {
    avisoServidor.classList.remove('oculto');
    document.body.dataset.estado = 'error-protocolo';
    return;
  }

  try {
    datos = await cargarDatos();
  } catch (err) {
    console.error('[Arranque] Error cargando datos:', err);
    avisoServidor.classList.remove('oculto');
    document.body.dataset.estado = 'error-carga';
    return;
  }

  const errores = validarTodo(datos);
  document.body.dataset.erroresDatos = String(errores.length);
  if (errores.length) console.warn('[Validador]', errores);

  menus = new Menus({
    capa,
    hudFlotante,
    almacen,
    audio,
    datos,
    acciones: {
      iniciarMision,
      reanudar: alternarPausa,
      reintentarOleada: () => {
        if (!juegoActivo) return;
        estado = 'jugando';
        entrada.capturar = true;
        menus.ocultar();
        menus.actualizarFlotante(true);
        juegoActivo.reintentarOleada();
      },
      reiniciarFase: () => {
        if (!juegoActivo) return;
        iniciarMision(juegoActivo.fase.id, { kit: juegoActivo.kit });
      },
      salirInicio: salirAInicio,
      alCambiarVisor: () => menus.actualizarFlotante(estado === 'jugando'),
    },
  });

  iniciarDemo();
  menus.mostrarInicio();

  window.__VI__ = {
    datos,
    almacen,
    audio,
    fondo,
    obtenerEstado: () => ({ estado, fase: juegoActivo?.fase?.id ?? null }),
  };

  document.body.dataset.estado = 'listo';

  // Bucle principal de paso fijo (60 Hz)
  let previo = performance.now();
  let acum = 0;
  function bucle(ahora) {
    const dt = Math.min(0.1, (ahora - previo) / 1000);
    previo = ahora;
    acum += dt;

    while (acum >= PASO) {
      if (estado === 'menu') {
        fondo.velocidad = 0.65;
        fondo.update(PASO);
        demo?.update(PASO);
      } else if (estado === 'jugando') {
        fondo.velocidad = 1.1;
        fondo.update(PASO);
        juegoActivo?.update(PASO);
      } else {
        fondo.velocidad = 0.15;
        fondo.update(PASO);
      }
      entrada.limpiar();
      acum -= PASO;
    }

    ctx.clearRect(0, 0, ANCHO, ALTO);
    fondo.dibujar(ctx);
    if (estado === 'menu') demo?.render(ctx);
    else juegoActivo?.render(ctx);

    requestAnimationFrame(bucle);
  }
  requestAnimationFrame(bucle);

  if (new URLSearchParams(window.location.search).get('selftest') === '1') {
    const { ejecutarSelftest } = await import('./core/selftest.js');
    await ejecutarSelftest({ datos, almacen, audio, entrada, fondo, ctx });
  }
}

arrancar();
