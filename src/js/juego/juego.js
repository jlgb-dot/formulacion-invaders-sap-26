// ─────────────────────────────────────────────────────────────
//  Escena de juego: oleadas de átomos = compuestos objetivo.
//  Ciclo de oleada: intro → combate → ensamblaje → (siguiente | fin)
// ─────────────────────────────────────────────────────────────
import { ANCHO, VISOR_ALTO, BARRA_ALTO, ALTO, ARMAS, DIFICULTADES, LINEA_PELIGRO } from '../config.js';
import { Jugador } from './nave.js';
import { Atomo } from './atomo.js';
import { construirCasas, PortalCuantico } from './casas.js';
import { RetoOrganico } from './organica.js';
import { EscuadronVanguardia } from './vanguardia.js';
import { JefeNemesis } from './jefes.js';
import { Efectos } from '../core/efectos.js';
import { Hud } from '../ui/hud.js';
import { ventana, consejoInestable, etiquetaEspecie, formulaBonita, signo, esGrupo } from '../quimica/quimica.js';
import { rand, barajar, hexARgba, TAU } from '../core/util.js';
import { fuente } from '../ui/dibujo.js';

const VEL_BALA = 920;

export class Juego {
  /**
   * @param {object} o
   * @param {boolean} [o.demo]  modo atracción: piloto automático, invencible, sin sonido ni guardado
   * @param {{alCompletar?:Function, alFallar?:Function}} [o.eventos]
   */
  constructor({ audio, entrada, almacen, demo = false, eventos = {} }) {
    this.audio = audio;
    this.entrada = entrada;
    this.almacen = almacen;
    this.demo = demo;
    this.eventos = eventos;
    this.fx = new Efectos();
    this.t = 0;
    this.atomos = [];
    this.casas = [];
    this.organica = null;
    this.portal = null;
    this.vanguardia = null;
    this.jefe = null;
    this.filasMolecula = [];
    this.balas = [];
    this.balasEnemigas = [];
    this.ondas = [];
    this.requeridos = [];
    this.formacion = { x: 0, y: 0, dir: 1 };
    this.estadoOleada = 'inactivo';
    this.modoOleada = 'ionizacion';
    this.racha = 0;
    this.hud = new Hud(this);
    this.jugador = new Jugador(this);
  }

  // ── Accesos rápidos ──────────────────────────────────────
  get ajustes() { return this.almacen.datos.ajustes; }
  get dif() { return DIFICULTADES[this.demo ? 'normal' : this.ajustes.dificultad] || DIFICULTADES.normal; }
  get layout() {
    const arriba = this.ajustes.visor !== 'abajo';
    return arriba
      ? { arriba, visorY: 0, barraY: ALTO - BARRA_ALTO, campoTop: VISOR_ALTO, campoBottom: ALTO - BARRA_ALTO }
      : { arriba, visorY: ALTO - VISOR_ALTO, barraY: 0, campoTop: BARRA_ALTO, campoBottom: ALTO - VISOR_ALTO };
  }
  get multiplicador() { return Math.min(3, 1 + Math.floor(this.racha / 5) * 0.5); }
  get multiplicadorPuntos() { return this.multiplicador * (this.jugador.nivel >= 3 ? 2 : 1); }
  get mejorasEfectivas() {
    const base = { ...this.almacen.datos.mejoras };
    if (!this.kit) return base;
    const min = this.fase?.id >= 16
      ? { velocidad: 4, cadencia: 4, alcance: 4, escudo: 4, drones: 3 }
      : (this.fase?.id >= 8
        ? { velocidad: 3, cadencia: 2, alcance: 2, escudo: 3, drones: 2 }
        : (this.fase?.id >= 5
          ? { velocidad: 2, cadencia: 2, alcance: 1, escudo: 2, drones: 1 }
          : (this.fase?.id >= 2 ? { velocidad: 1, cadencia: 1, alcance: 1, escudo: 1, drones: 0 } : {})));
    for (const k of Object.keys(min)) base[k] = Math.max(base[k] || 0, min[k]);
    return base;
  }
  get nivelNaveEfectivo() {
    const guardado = this.almacen.datos.transformacion || 0;
    if (!this.kit) return guardado;
    if (this.fase?.id >= 16) return Math.max(guardado, 4);
    if (this.fase?.id >= 12) return Math.max(guardado, 3);
    if (this.fase?.id >= 5) return Math.max(guardado, 2);
    if (this.fase?.id >= 2) return Math.max(guardado, 1);
    return guardado;
  }
  get puedeDisparar() {
    return this.estadoOleada === 'combate'
      || this.estadoOleada === 'vanguardia'
      || this.estadoOleada === 'jefe'
      || this.estadoOleada === 'ensamblaje';
  }
  get totalOleadas() { return this.fase?.compuestos.length || 0; }
  get tieneCanonEnlace() {
    return Boolean(this.kit || (this.fase?.id >= 2) || this.almacen.datos.municion?.canonEnlace);
  }
  get tieneDesintegrador() {
    return Boolean(this.kit || (this.fase?.id >= 8) || this.almacen.datos.municion?.desintegrador);
  }
  get armasDisponibles() {
    const lista = ['oxida', 'reduce'];
    if (this.tieneCanonEnlace) lista.push('enlace');
    if (this.tieneDesintegrador) lista.push('desintegrador');
    return lista;
  }

  sonar(nombre, opc) {
    if (!this.demo) this.audio.sfx(nombre, opc);
  }

  // ── Fase y oleadas ───────────────────────────────────────
  iniciarFase(fase, { kit = false } = {}) {
    this.fase = fase;
    this.kit = kit;
    if (!this.demo && !kit && !this.almacen.datos.progreso.enCurso) {
      this.almacen.datos.progreso.enCurso = true;
      this.almacen.guardar();
    }
    if (fase.id >= 2 && !this.demo && !this.almacen.datos.municion.canonEnlace) {
      this.almacen.datos.municion.canonEnlace = true;
      this.almacen.guardar();
    }
    if (fase.id >= 8 && !this.demo && !this.almacen.datos.municion.desintegrador) {
      this.almacen.datos.municion.desintegrador = true;
      this.almacen.guardar();
    }
    this.organica = null;
    this.oleada = -1;
    this.puntos = 0;
    this.monedasGanadas = 0;
    this.racha = 0;
    this.mejorRacha = 0;
    this.stats = {
      estabilizados: 0, inestables: 0, explosiones: 0, impactos: 0,
      perfectas: 0, enOrden: 0, vanguardiaDerribadas: 0, tiempo: 0,
    };
    this.vanguardia = null;
    this.vanguardiaSuperada = false;
    this.jefe = null;
    this.jefeDerrotado = false;
    this.botinJefe = 0;
    this.consejosPendientes = [];
    this.jugador.reiniciar();
    if (fase.bloque === 'organica' || (fase.id >= 8 && fase.id < 16)) this.jugador.arma = 'desintegrador';
    this.siguienteOleada();
  }

  siguienteOleada() {
    this.oleada++;
    if (this.oleada >= this.totalOleadas) {
      if (!this.jefeDerrotado) {
        this.iniciarJefe();
        return;
      }
      this.terminarFase();
      return;
    }
    this.prepararOleada();
  }

  iniciarVanguardia(opc = {}) {
    this.atomos = [];
    this.casas = [];
    this.organica = null;
    this.balas = [];
    this.balasEnemigas = [];
    this.vanguardia = new EscuadronVanguardia({ juego: this, fase: this.fase, ...opc });
    const conBanner = Boolean(opc.conDestructor || opc.conEspecial);
    this.estadoOleada = conBanner ? 'vanguardia_intro' : 'vanguardia';
    this.tEstado = 0;
    this.durIntro = this.demo ? 1.0 : 2.0;
    this.hud.reiniciarOleada();
    if (!conBanner) {
      this.hud.mostrarAviso(`🛸 ¡ESCUADRÓN COMPUESTO (${this.vanguardia.naves.length})!`, this.vanguardia.perfil.color);
    }
    this.sonar('vanguardia');
  }

  iniciarJefe() {
    this.atomos = [];
    this.casas = [];
    this.organica = null;
    this.balas = [];
    this.balasEnemigas = [];
    this.vanguardia = null;
    this.jefe = new JefeNemesis({ juego: this, fase: this.fase });
    this.jefeNombre = `${this.jefe.perfil.nombre} ${this.jefe.perfil.rango}`;
    this.estadoOleada = 'jefe_intro';
    this.tEstado = 0;
    this.durIntro = this.demo ? 1.2 : 2.5;
    this.hud.reiniciarOleada();
    if (!this.demo) this.audio.intensidad = Math.max(this.audio.intensidad, 0.75);
    this.fx.flash('#ff3b5c', 0.22);
    this.sonar('alerta_jefe');
  }

  completarJefe() {
    const esPAU = this.fase?.id === 16;
    const multSS = this.jugador.nivel >= 3 ? 2 : 1;
    const pts = (esPAU ? 3000 : 1000) * multSS;
    const botin = Math.round((esPAU ? 100 : 30) * this.dif.multMonedas);
    this.puntos += pts;
    this.botinJefe = botin;
    this.monedasGanadas += botin;
    this.jefeDerrotado = true;
    if (!this.demo) {
      this.almacen.sumarMonedas(botin);
      this.audio.intensidad = 0;
    }
    this.fx.estallido(this.jefe.x, this.jefe.y, '#ff3b5c', esPAU ? 90 : 65, 480, 0.9, 4);
    this.fx.estallido(this.jefe.x, this.jefe.y, '#ffd23f', esPAU ? 55 : 35, 360, 0.8, 3);
    this.fx.temblor(esPAU ? 16 : 12, 0.5);
    this.fx.flash('#ffffff', 0.25);
    this.sonar(esPAU ? 'graduacion' : 'jefe_huida');
    this.jefe = null;
    this.terminarFase();
  }

  reintentarOleada() {
    this.jugador.escudo = this.jugador.escudoMax;
    this.jugador.invul = 2;
    this.racha = 0;
    this.prepararOleada();
  }

  prepararOleada() {
    const c = (this.compuesto = this.fase.compuestos[this.oleada]);
    this.enlace = c.tipoEnlace || 'ionico';
    this.modoOleada = c.tipo === 'organico' ? 'organica' : (c.modo === 'casas' ? 'casas' : 'ionizacion');
    if (this.fase?.id === 16) {
      if (this.modoOleada === 'organica' && this.tieneDesintegrador) this.jugador.arma = 'desintegrador';
      else if (this.modoOleada !== 'organica' && this.jugador.arma === 'desintegrador') this.jugador.arma = 'oxida';
    }
    this.enOrden = true;
    this.ordenIdx = 0;
    this.oleadaVanguardiaHecha = false;
    this.multMonedasCasa = 1;
    this.atomos = [];
    this.casas = [];
    this.organica = null;
    this.portal = null;
    this.vanguardia = null;
    this.jefe = null;
    this.filasMolecula = [];
    this.balas = [];
    this.balasEnemigas = [];
    this.ondas = [];
    this.formacion = { x: 0, y: 0, dir: Math.random() < 0.5 ? -1 : 1 };

    const L = this.layout;
    if (this.modoOleada === 'organica') {
      this.unidades = 1;
      this.requeridos = (c.pasos || []).map((p, idx) => ({
        el: `P${idx + 1}`,
        etiqueta: idx === 0 ? 'PASO 1' : 'IUPAC',
        detalle: p.objetivo,
        color: idx === 0 ? '#5ad1ff' : '#39f08a',
        mol: 0,
        reservado: false,
        recogido: false,
      }));
      this.organica = new RetoOrganico(this, c);
    } else {
      const porUnidad = c.atomos.reduce((s, a) => s + a.n, 0);

      // Número de moléculas según dificultad y modo
      if (this.modoOleada === 'casas') {
        this.unidades = this.dif.id === 'facil' ? 1 : (porUnidad <= 2 ? 2 : 1);
      } else if (this.dif.id === 'facil') {
        this.unidades = 1; // Modo Cadete: 1 sola molécula didáctica en orden
      } else if (this.dif.id === 'normal') {
        this.unidades = porUnidad <= 2 ? 3 : 2; // Normal: 2–3 moléculas ordenadas por filas
      } else {
        this.unidades = c.unidades ?? Math.max(1, Math.round(6 / porUnidad));
      }

      // Iones/átomos requeridos: molécula a molécula en el orden exacto de la fórmula
      this.requeridos = [];
      for (let u = 0; u < this.unidades; u++) {
        for (const a of c.atomos) {
          for (let k = 0; k < a.n; k++) {
            this.requeridos.push({ el: a.el, no: a.no, mol: u, reservado: false, recogido: false });
          }
        }
      }

      if (this.modoOleada === 'casas') {
        this.casas = construirCasas(this, c, this.unidades);
      } else {
        const n = this.requeridos.length;
        const slots = [];
        if (this.dif.id === 'facil') {
          const sepX = Math.min(130, (ANCHO - 220) / Math.max(1, n));
          const x0 = ANCHO / 2 - ((n - 1) * sepX) / 2;
          const ry = 96;
          for (let i = 0; i < n; i++) {
            slots.push({ x: x0 + i * sepX, y: L.campoTop + ry, ry });
          }
        } else if (this.dif.id === 'normal') {
          const sepX = Math.min(114, (ANCHO - 280) / Math.max(1, porUnidad));
          const sepY = this.unidades >= 3 ? 78 : 94;
          const ry0 = this.unidades >= 3 ? 62 : 76;
          for (let u = 0; u < this.unidades; u++) {
            const x0 = ANCHO / 2 - ((porUnidad - 1) * sepX) / 2;
            const ry = ry0 + u * sepY;
            this.filasMolecula.push({ mol: u, ry, xTag: x0 - 74 });
            for (let col = 0; col < porUnidad; col++) {
              slots.push({ x: x0 + col * sepX, y: L.campoTop + ry, ry });
            }
          }
        } else {
          const filas = n > 6 ? 2 : 1;
          const cols = Math.ceil(n / filas);
          const sepX = 118;
          const sepY = 100;
          const x0 = ANCHO / 2 - ((cols - 1) * sepX) / 2;
          for (let i = 0; i < n; i++) {
            const col = i % cols;
            const fila = Math.floor(i / cols);
            const ry = 82 + fila * sepY;
            slots.push({ x: x0 + col * sepX + (fila % 2) * (sepX / 4), y: L.campoTop + ry, ry });
          }
          barajar(slots);
        }

        this.requeridos.forEach((r, i) => {
          this.atomos.push(new Atomo({
            juego: this, sym: r.el, objetivo: r.no, slot: slots[i], req: i, enlace: this.enlace, retraso: 0.2 + i * 0.07,
          }));
        });
      }
    }

    this.perfecta = true;
    this.estadoOleada = 'intro';
    this.tEstado = 0;
    this.durIntro = this.demo ? 1.5 : 2.8;
    this.tDisparoEnemigo = 2.4;
    this.hud.reiniciarOleada();
    this.sonar('oleada');
  }

  // ── Bucle ────────────────────────────────────────────────
  update(dt) {
    this.t += dt;
    if (this.fx.hitStop > 0) {
      this.fx.hitStop -= dt;
      return;
    }
    if (this.estadoOleada === 'fin' || this.estadoOleada === 'derrota' || this.estadoOleada === 'inactivo') {
      this.fx.update(dt);
      this.hud.update(dt);
      return;
    }
    this.stats.tiempo += dt;
    this.tEstado += dt;

    const ctrl = this.demo ? this.piloto() : this.controles();
    this.jugador.update(dt, ctrl);

    if (this.estadoOleada === 'intro') {
      const saltar = this.tEstado > 0.35 && !this.demo && this.entrada.pulso('Space', 'Enter', 'NumpadEnter');
      const listos = this.modoOleada === 'casas' || this.modoOleada === 'organica' || this.atomos.every((a) => a.estado !== 'entrando');
      if (saltar || (this.tEstado >= this.durIntro && listos)) {
        for (const a of this.atomos) {
          if (a.estado === 'entrando') { a.retraso = 0; a.k = 1; a.estado = 'formacion'; }
        }
        this.estadoOleada = 'combate';
        this.tEstado = 0;
      }
    }

    if (this.estadoOleada === 'vanguardia_intro') {
      const saltar = this.tEstado > 0.35 && !this.demo && this.entrada.pulso('Space', 'Enter', 'NumpadEnter');
      if (saltar || this.tEstado >= this.durIntro) {
        this.estadoOleada = 'vanguardia';
        this.tEstado = 0;
      }
    }

    if (this.estadoOleada === 'jefe_intro') {
      const saltar = this.tEstado > 0.35 && !this.demo && this.entrada.pulso('Space', 'Enter', 'NumpadEnter');
      if (saltar || this.tEstado >= this.durIntro) {
        this.estadoOleada = 'jefe';
        this.tEstado = 0;
      }
    }

    if (this.estadoOleada === 'jefe_huida') {
      const saltar = this.tEstado > 1.0 && !this.demo && this.entrada.pulso('Space', 'Enter', 'NumpadEnter');
      if (saltar || this.tEstado >= (this.demo ? 1.8 : 3.6)) {
        this.completarJefe();
        return;
      }
    }

    if (this.estadoOleada === 'portal' && this.portal) {
      this.portal.update(dt);
      if (this.portal.terminado) {
        this.portal = null;
        if (!this.demo && this.eventos.alMiniPruebaCasa) {
          this.estadoOleada = 'miniprueba_casa';
          this.tEstado = 0;
          this.eventos.alMiniPruebaCasa(this.compuesto, (res) => this.aplicarResultadoCasa(res));
          return;
        }
        this.iniciarEnsamblaje();
      }
    }

    this.actualizarFormacion(dt);
    for (const casa of this.casas) casa.update(dt);
    if (this.modoOleada === 'organica') this.organica?.update(dt);
    this.vanguardia?.update(dt);
    this.jefe?.update(dt);
    for (const a of this.atomos) a.update(dt);
    this.atomos = this.atomos.filter((a) => a.vivo);
    this.actualizarBalas(dt);
    this.actualizarBalasEnemigas(dt);
    this.actualizarOndas(dt);
    if (this.estadoOleada === 'combate') this.fuegoEnemigo(dt);

    if (this.estadoOleada === 'vanguardia' && this.vanguardia?.derrotado) {
      const eraDestructor = Boolean(this.vanguardia.destructor);
      this.vanguardia = null;
      this.balasEnemigas = [];
      this.hud.mostrarAviso(
        eraDestructor ? '💥 ¡DESTRUCTOR IMPERIAL ABATIDO! El Némesis se acerca…' : '🛸 ¡ESCUADRÓN COMPUESTO DERROTADO!',
        '#ffd23f',
      );
      this.siguienteOleada();
      return;
    }

    if (this.estadoOleada === 'ensamblaje') {
      if (!this.monedaSonada && this.tEstado >= 0.45) {
        this.monedaSonada = true;
        this.sonar('moneda');
      }
      const listo = this.tEstado > 1.2 && !this.demo && this.entrada.pulso('Space', 'Enter', 'NumpadEnter');
      if (listo || this.tEstado > (this.demo ? 3.2 : 7)) {
        this.lanzarEscuadronPostOleada();
        return;
      }
    }

    this.fx.update(dt);
    this.hud.update(dt);
  }

  controles() {
    const e = this.entrada;
    const x = (e.esta('ArrowRight', 'KeyD') ? 1 : 0) - (e.esta('ArrowLeft', 'KeyA') ? 1 : 0);
    const y = (e.esta('ArrowDown', 'KeyS') ? 1 : 0) - (e.esta('ArrowUp', 'KeyW') ? 1 : 0);
    let arma = null;
    if (e.pulso('KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight', 'Tab')) arma = 'alternar';
    if (e.pulso('Digit1', 'Numpad1')) arma = 'oxida';
    if (e.pulso('Digit2', 'Numpad2')) arma = 'reduce';
    if (e.pulso('Digit3', 'Numpad3') && this.tieneCanonEnlace) arma = 'enlace';
    if (e.pulso('Digit4', 'Numpad4', 'KeyX') && this.tieneDesintegrador) arma = 'desintegrador';
    if (e.pulso('KeyH')) this.hud.alternarPista();
    // Disparo directo: J = −e⁻, K = +e⁻, L = Cañón Enlace
    if (e.esta('KeyJ')) arma = 'oxida';
    if (e.esta('KeyK')) arma = 'reduce';
    if (e.esta('KeyL') && this.tieneCanonEnlace) arma = 'enlace';
    const overdrive = e.pulso('KeyF');
    const disparar = e.esta('Space', 'KeyJ', 'KeyK') || (e.esta('KeyL') && this.tieneCanonEnlace);
    return { x, y, arma, disparar, overdrive };
  }

  /** Piloto automático del modo atracción (y para pruebas automáticas). */
  piloto() {
    const p = this.jugador;
    const L = this.layout;
    const c = { x: 0, y: 0, arma: null, disparar: false };
    const yObjetivo = L.campoBottom - 80;
    c.y = Math.abs(p.y - yObjetivo) > 8 ? Math.sign(yObjetivo - p.y) : 0;

    const candidatos = this.atomos.filter((a) => a.golpeable);
    let obj = candidatos.find((a) => a.estado === 'inestable');

    if (this.estadoOleada === 'vanguardia' && !obj && this.vanguardia) {
      const n = this.vanguardia.primeraViva(p.x);
      if (n) {
        const dx = n.x - p.x;
        c.x = Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 50) : 0;
        c.disparar = Math.abs(dx) < 16 && this.balas.length === 0;
      }
      return c;
    }

    if (this.estadoOleada === 'jefe' && !obj && this.jefe) {
      const nd = this.jefe.nodoCorrecto();
      if (nd) {
        const dx = nd.cx - p.x;
        c.x = Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 50) : 0;
        c.disparar = Math.abs(dx) < 18 && this.balas.length === 0;
      }
      return c;
    }

    if (this.modoOleada === 'organica' && !obj && this.estadoOleada === 'combate' && this.organica) {
      const pl = this.organica.placaCorrecta();
      if (pl) {
        const dx = pl.cx - p.x;
        c.x = Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 50) : 0;
        c.disparar = Math.abs(dx) < 16 && this.balas.length === 0;
      }
      for (const s of this.balasEnemigas) {
        if (s.y < p.y && p.y - s.y < 150 && Math.abs(s.x - p.x) < 36) {
          c.x = s.x > p.x ? -1 : 1;
          c.disparar = false;
        }
      }
      return c;
    }

    if (this.modoOleada === 'casas' && !obj && this.estadoOleada === 'combate') {
      const esperado = this.requeridos[this.ordenIdx];
      const casaObj = esperado
        ? this.casas.find((cs) => cs.sym === esperado.el && cs.faltan > 0)
        : this.casas.find((cs) => cs.faltan > 0);
      const comp = casaObj?.compuertas.find((cp) => cp.val === casaObj.objetivo);
      if (comp) {
        const dx = comp.cx - p.x;
        c.x = Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 50) : 0;
        c.disparar = Math.abs(dx) < 12 && this.balas.length === 0;
      }
      for (const s of this.balasEnemigas) {
        if (s.y < p.y && p.y - s.y < 150 && Math.abs(s.x - p.x) < 36) {
          c.x = s.x > p.x ? -1 : 1;
          c.disparar = false;
        }
      }
      return c;
    }

    if (!obj) {
      const pendientes = candidatos.filter((a) => a.q !== a.objetivo);
      pendientes.sort((a, b) => b.y - a.y || Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
      obj = pendientes.find((a) => !candidatos.some((o) => o !== a && o.y > a.y + 10 && Math.abs(o.x - a.x) < a.r + 10)) || pendientes[0];
    }
    if (!obj) {
      const dx = ANCHO / 2 - p.x;
      c.x = Math.abs(dx) > 20 ? Math.sign(dx) * 0.5 : 0;
      return c;
    }
    const dx = obj.x - p.x;
    c.x = Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 50) : 0;
    if (obj.estado !== 'inestable') {
      const deseada = (obj.esGrupo && this.tieneCanonEnlace)
        ? 'enlace'
        : (obj.objetivo > obj.q ? 'oxida' : 'reduce');
      if (deseada !== p.arma) c.arma = deseada;
    }
    c.disparar = Math.abs(dx) < 16 && this.balas.length === 0;
    for (const s of this.balasEnemigas) {
      if (s.y < p.y && p.y - s.y < 150 && Math.abs(s.x - p.x) < 36) {
        c.x = s.x > p.x ? -1 : 1;
        c.disparar = false;
      }
    }
    return c;
  }

  actualizarFormacion(dt) {
    const F = this.formacion;
    const vivos = this.atomos.filter((a) => a.estado === 'formacion' || a.estado === 'entrando');
    if (!vivos.length) return;
    const vel = this.dif.velEnemigos;
    const vx = (52 + this.oleada * 3.5) * vel;
    F.x += vx * F.dir * dt;
    if (this.estadoOleada === 'combate') F.y += 4 * vel * dt;

    let minX = Infinity;
    let maxX = -Infinity;
    for (const a of vivos) {
      minX = Math.min(minX, a.slot.x);
      maxX = Math.max(maxX, a.slot.x);
    }
    if ((minX + F.x < 60 && F.dir < 0) || (maxX + F.x > ANCHO - 60 && F.dir > 0)) {
      F.dir *= -1;
      if (this.estadoOleada === 'combate') F.y += 16;
    }

    // ¡Invasión! Los átomos alcanzan la línea de peligro
    const L = this.layout;
    const enFormacion = this.atomos.filter((a) => a.estado === 'formacion');
    const masBajo = Math.max(...enFormacion.map((a) => a.y), -Infinity);
    if (masBajo > L.campoBottom - LINEA_PELIGRO) {
      F.y = Math.max(0, F.y - 230);
      this.hud.mostrarAviso('¡INVASIÓN! Escudo dañado', '#ff3b5c');
      this.danarJugador();
    }
  }

  // ── Disparo y colisiones ─────────────────────────────────
  disparar(x, y, tipo) {
    const alc = this.mejorasEfectivas.alcance || 0;
    const vel = VEL_BALA + alc * 85;
    const teledirigido = this.jugador.overdrive > 0;
    this.balas.push({
      x, y, vx: 0, vy: -vel, vel, tipo,
      vida: 1.2 + alc * 0.15,
      teledirigido,
      precision: teledirigido,
      dron: false,
    });
    this.sonar('disparo', { tipo });
    this.fx.chispas(x, y, ARMAS[tipo].color, 3, -1);
  }

  dispararDron(x, y) {
    const vel = VEL_BALA * 0.85;
    this.balas.push({
      x, y, vx: 0, vy: -vel, vel, tipo: this.jugador.arma,
      vida: 1.15,
      teledirigido: true,
      precision: true,
      dron: true,
    });
    this.fx.chispas(x, y, '#39f08a', 2, -1);
  }

  objetivoTeledirigido(b) {
    const inestable = this.atomos.find((a) => a.estado === 'inestable');
    if (inestable) return { x: inestable.x, y: inestable.y };

    if (this.estadoOleada === 'vanguardia' && this.vanguardia) {
      const n = this.vanguardia.primeraViva(b.x);
      return n ? { x: n.x, y: n.y } : null;
    }
    if (this.estadoOleada === 'jefe' && this.jefe) {
      const nd = this.jefe.nodoCorrecto();
      return nd ? { x: nd.cx, y: nd.cy } : null;
    }

    if (this.modoOleada === 'organica' && this.organica) {
      const pl = this.organica.placaCorrecta();
      return pl ? { x: pl.cx, y: pl.y + pl.h / 2 } : null;
    }
    const esperado = this.requeridos[this.ordenIdx];
    if (this.modoOleada === 'casas') {
      const casaObj = esperado
        ? this.casas.find((cs) => cs.sym === esperado.el && cs.faltan > 0)
        : this.casas.find((cs) => cs.faltan > 0);
      const comp = casaObj?.compuertas.find((cp) => cp.val === casaObj.objetivo);
      return comp ? { x: comp.cx, y: comp.y + comp.h / 2 } : null;
    }

    const candidatos = this.atomos.filter((a) => a.golpeable && a.q !== a.objetivo);
    if (!candidatos.length) return null;
    if (esperado) {
      const exacto = candidatos.find((a) => a.sym === esperado.el && a.objetivo === esperado.no);
      if (exacto) return exacto;
    }
    return candidatos.sort((a, c) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 - ((c.x - b.x) ** 2 + (c.y - b.y) ** 2))[0];
  }

  actualizarBalas(dt) {
    const L = this.layout;
    for (let i = this.balas.length - 1; i >= 0; i--) {
      const b = this.balas[i];
      if (b.teledirigido) {
        const obj = this.objetivoTeledirigido(b);
        if (obj) {
          const dx = obj.x - b.x;
          const dy = obj.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          const tasa = Math.min(1, dt * (this.jugador.overdrive > 0 ? 14 : 9));
          b.vx = b.vx + ((dx / d) * b.vel - b.vx) * tasa;
          b.vy = b.vy + ((dy / d) * b.vel - b.vy) * tasa;
        }
      }
      b.x += (b.vx || 0) * dt;
      b.y += (b.vy ?? -VEL_BALA) * dt;
      b.vida -= dt;
      if (b.y < L.campoTop - 10 || b.vida <= 0) {
        this.balas.splice(i, 1);
        continue;
      }
      let golpe = null;
      for (const a of this.atomos) {
        if (!a.golpeable) continue;
        // Las balas de precisión (drones / Overdrive) no sobre-ionizan átomos que ya están listos
        if (b.precision && a.estado !== 'inestable' && a.q === a.objetivo) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        if (dx * dx + dy * dy < (a.r + 7) ** 2) { golpe = a; break; }
      }
      if (golpe) {
        this.balas.splice(i, 1);
        if (b.precision && golpe.estado !== 'inestable') {
          const delta = Math.sign(golpe.objetivo - golpe.q);
          if (delta !== 0) {
            const tipoPrecision = (golpe.esGrupo && this.tieneCanonEnlace) ? 'enlace' : (delta > 0 ? 'oxida' : 'reduce');
            this.impactar(golpe, { ...b, tipo: tipoPrecision });
          }
        } else {
          this.impactar(golpe, b);
        }
        continue;
      }
      if (this.estadoOleada === 'vanguardia' && this.vanguardia) {
        if (this.vanguardia.colisionBala(b)) {
          this.balas.splice(i, 1);
          continue;
        }
      }
      if (this.estadoOleada === 'jefe' && this.jefe) {
        const nodo = this.jefe.colisionBala(b);
        if (nodo) {
          this.balas.splice(i, 1);
          const objetivoNodo = b.precision ? this.jefe.nodoCorrecto() : nodo;
          this.impactarNodoJefe(objetivoNodo);
          continue;
        }
      }
      if (this.modoOleada === 'casas' && this.estadoOleada === 'combate') {
        for (const casa of this.casas) {
          const comp = casa.colisionBala(b);
          if (comp) {
            this.balas.splice(i, 1);
            // En modo precisión nunca golpea compuerta equivocada accidentalmente
            if (b.precision && comp.val !== casa.objetivo) {
              const okComp = casa.compuertas.find((cp) => cp.val === casa.objetivo);
              if (okComp && casa.faltan > 0) this.impactarCasa(casa, okComp);
            } else {
              this.impactarCasa(casa, comp);
            }
            break;
          }
        }
      }
      if (this.modoOleada === 'organica' && this.estadoOleada === 'combate' && this.organica) {
        const pl = this.organica.colisionBala(b);
        if (pl) {
          this.balas.splice(i, 1);
          const objetivoPl = (b.precision && !pl.correcta) ? (this.organica.placaCorrecta() || pl) : pl;
          this.impactarOrganica(objetivoPl, b);
          continue;
        }
      }
    }
  }

  asignarSlotOrden(sym, no) {
    const esp = this.requeridos[this.ordenIdx];
    if (this.enOrden && esp && !esp.reservado && esp.el === sym && esp.no === no) {
      esp.reservado = true;
      const idx = this.ordenIdx;
      this.ordenIdx++;
      return idx;
    }
    this.enOrden = false;
    const alt = this.requeridos.findIndex((r) => !r.reservado && r.el === sym && r.no === no);
    if (alt >= 0) {
      this.requeridos[alt].reservado = true;
      return alt;
    }
    return 0;
  }

  impactarOrganica(pl, bala = {}) {
    const org = this.organica;
    if (!org || !pl) return;
    if (pl.correcta) {
      const idx = org.pasoIdx;
      pl.flashT = 0.35;
      pl.flashColor = '#39f08a';
      org.golpeT = 0.3;
      if (this.requeridos[idx]) {
        this.requeridos[idx].reservado = true;
        this.requeridos[idx].recogido = true;
      }
      this.hud.analisis = {
        titulo: '✂',
        nombre: pl.texto,
        detalle: `Paso ${idx + 1}/${org.totalPasos} · ${this.compuesto.grupoPrincipal || 'IUPAC 2005'}`,
        estado: 'habitual',
        color: '#ff52b8',
      };
      this.hud.analisisT = 0;
      const bonusDes = bala.tipo === 'desintegrador' ? 140 : 100;
      this.puntos += Math.round(bonusDes * this.multiplicadorPuntos);
      this.racha++;
      this.mejorRacha = Math.max(this.mejorRacha, this.racha);
      this.stats.estabilizados++;
      if (this.jugador.nivel >= 4 && this.jugador.overdrive <= 0) {
        this.jugador.overdriveCarga = Math.min(1, this.jugador.overdriveCarga + 0.22);
      }
      this.fx.estallido(pl.cx, pl.y + pl.h / 2, '#ff52b8', 18, 220, 0.45, 2.5);
      this.sonar('desintegrar');
      const completado = org.avanzar();
      if (completado) this.iniciarEnsamblaje();
    } else {
      this.enOrden = false;
      pl.flashT = 0.42;
      pl.flashColor = '#ff3b5c';
      const a = new Atomo({
        juego: this,
        sym: 'C',
        objetivo: 4,
        slot: { x: pl.cx, y: pl.bottom + 24, ry: pl.bottom - this.layout.campoTop + 24 },
        req: 0,
        enlace: 'covalente',
        desdeCasa: true,
        qInicial: 0,
        origen: { x: pl.cx, y: pl.y + pl.h / 2 },
      });
      this.atomos.push(a);
      this.hud.analizar(a);
      const aviso = pl.esTrampa
        ? `¡Norma antigua PAU! ${this.compuesto.pista}`
        : `«${pl.texto}» no corresponde. ${this.compuesto.pista}`;
      this.desestabilizar(a, aviso);
    }
  }

  impactarNodoJefe(nodo) {
    const j = this.jefe;
    if (!j || !nodo) return;
    if (nodo.correcta) {
      const actoPrevio = j.actoActual?.num || 0;
      nodo.flashT = 0.3;
      nodo.flashColor = '#39f08a';
      j.hp--;
      j.cdRonda = 0.35;
      j.golpeT = 0.28;
      const pts = Math.round(400 * this.multiplicadorPuntos);
      this.puntos += pts;
      this.racha++;
      this.mejorRacha = Math.max(this.mejorRacha, this.racha);
      if (this.jugador.nivel >= 4 && this.jugador.overdrive <= 0) {
        this.jugador.overdriveCarga = Math.min(1, this.jugador.overdriveCarga + 0.25);
      }
      this.fx.estallido(j.x, j.y, '#ffd23f', 30, 340, 0.7, 3.5);
      this.fx.anillo(j.x, j.y, j.perfil.color, 110, 0.45, 4);
      this.fx.texto(j.x, j.y + 42, `¡ESCUDO FRACTURADO! +${pts}`, '#ffd23f', 20, 1.1);
      this.fx.temblor(8, 0.25);
      this.fx.congelar(0.075);
      this.sonar('jefe_danio');

      if (j.hp <= 0) {
        this.balasEnemigas = [];
        this.atomos = [];
        this.estadoOleada = 'jefe_huida';
        this.tEstado = 0;
        this.sonar('jefe_amenaza');
      } else {
        const actoNuevo = j.actoActual;
        if (j.perfil.esFinal && actoNuevo && actoNuevo.num !== actoPrevio) {
          this.hud.mostrarAviso(`⚡ ${actoNuevo.titulo}`, actoNuevo.color);
          this.fx.flash('#ffd23f', 0.22);
          this.sonar('acto_pau');
        }
        j.prepararRonda();
      }
    } else {
      nodo.flashT = 0.4;
      nodo.flashColor = '#ff3b5c';
      const c = j.reto?.compuesto;
      const a0 = c?.atomos?.[0];
      const sym = a0?.el || 'H';
      const objNo = a0?.no ?? 1;
      const a = new Atomo({
        juego: this,
        sym,
        objetivo: objNo,
        slot: { x: nodo.cx, y: nodo.cy + 20, ry: nodo.cy - this.layout.campoTop + 20 },
        req: 0,
        enlace: c?.tipoEnlace || 'ionico',
        desdeCasa: true,
        qInicial: objNo,
        origen: { x: nodo.cx, y: nodo.cy + 20 },
      });
      this.atomos.push(a);
      this.desestabilizar(a, `¡Escudo falso (${nodo.formula})! ${j.reto?.pista || ''}`);
    }
  }

  impactarCasa(casa, comp) {
    casa.golpeT = 0.14;
    const origen = { x: comp.cx, y: comp.bottom + 14 };
    if (comp.val === casa.objetivo && casa.faltan > 0) {
      comp.flashT = 0.35;
      comp.flashColor = '#39f08a';
      comp.abiertaT = 0.5;
      casa.faltan--;
      this.sonar('compuerta');
      const a = new Atomo({
        juego: this,
        sym: casa.sym,
        objetivo: casa.objetivo,
        slot: { x: comp.cx, y: comp.bottom + 14, ry: comp.bottom - this.layout.campoTop + 14 },
        req: 0,
        enlace: this.enlace,
        desdeCasa: true,
        qInicial: comp.val,
        origen,
      });
      this.atomos.push(a);
      this.hud.analizar(a);
      this.estabilizar(a);
    } else {
      comp.flashT = 0.42;
      comp.flashColor = '#ff3b5c';
      const a = new Atomo({
        juego: this,
        sym: casa.sym,
        objetivo: casa.objetivo,
        slot: { x: comp.cx, y: comp.bottom + 24, ry: comp.bottom - this.layout.campoTop + 24 },
        req: 0,
        enlace: this.enlace,
        desdeCasa: true,
        qInicial: comp.val,
        origen,
      });
      this.atomos.push(a);
      this.hud.analizar(a);
      const aviso = casa.faltan <= 0
        ? `La Casa del ${casa.e.nombre} ya está completa; apunta a la otra Casa.`
        : `${casa.sym} con ${signo(comp.val)} no forma ${formulaBonita(this.compuesto.formula)}. ${this.compuesto.pista}`;
      this.desestabilizar(a, aviso);
    }
  }

  impactar(a, bala) {
    const arma = ARMAS[bala.tipo];
    if (a.estado === 'inestable') {
      a.hp--;
      a.golpeT = 0.12;
      this.fx.chispas(a.x, a.y + a.r, '#ff2b4a', 8);
      this.sonar('impacto');
      if (a.hp <= 0) this.destruirInestable(a);
      return;
    }

    if (bala.tipo === 'enlace') {
      if (a.esGrupo || a.sym === 'H') {
        a.q = a.objetivo;
        a.golpeT = 0.18;
        this.hud.analizar(a);
        this.fx.anillo(a.x, a.y, '#39f08a', 72, 0.35, 3);
        this.puntos += 50;
        this.sonar('enlace');
        this.estabilizar(a);
      } else {
        this.sonar('rebote');
        this.fx.texto(a.x, a.y - a.r - 14, 'Usa −e⁻ / +e⁻', '#8a9cc8', 14, 0.8);
      }
      return;
    }

    a.q += arma.delta;
    a.golpeT = 0.15;
    this.hud.analizar(a);
    const [min, max] = ventana(a.sym, a.enlace);

    if (a.q === a.objetivo) {
      this.estabilizar(a);
    } else if (a.q < min || a.q > max) {
      this.desestabilizar(a);
    } else {
      this.fx.texto(a.x, a.y - a.r - 14, arma.simbolo, arma.color, 18, 0.7);
      this.fx.chispas(a.x, a.y + a.r * 0.6, arma.color, 7);
      this.sonar('impacto');
    }
  }

  estabilizar(a) {
    a.req = this.asignarSlotOrden(a.sym, a.objetivo);
    a.estabilizar();
    this.racha++;
    this.mejorRacha = Math.max(this.mejorRacha, this.racha);
    const ganados = Math.round(100 * this.multiplicadorPuntos);
    this.puntos += ganados;
    this.stats.estabilizados++;
    if (this.jugador.nivel >= 4 && this.jugador.overdrive <= 0) {
      this.jugador.overdriveCarga = Math.min(1, this.jugador.overdriveCarga + 0.16);
    }
    this.fx.estallido(a.x, a.y, '#5dff9b', 22, 260, 0.55, 3);
    this.fx.estallido(a.x, a.y, a.e.color, 10, 180, 0.5, 2.5);
    this.fx.anillo(a.x, a.y, '#5dff9b', 80, 0.45, 4);
    this.fx.texto(a.x, a.y - a.r - 18, `¡${etiquetaEspecie(a.sym, a.q, a.enlace)} estable! +${ganados}`, '#5dff9b', 20, 1.1);
    this.fx.congelar(0.045);
    this.sonar('estable', { racha: this.racha });
    if (this.racha > 0 && this.racha % 10 === 0 && !this.demo) {
      this.hud.mostrarAviso(`🎰 ¡RACHA ×${this.racha}! Bonus Tragaperras listo`, '#ffd23f');
      this.sonar('racha');
      this.eventos.alBonusTragaperras?.(this.racha);
    } else if (this.racha > 0 && this.racha % 5 === 0) {
      this.hud.mostrarAviso(`¡RACHA DE LAVOISIER ×${this.racha}!`, '#ffd23f');
      this.sonar('racha');
    }
  }

  desestabilizar(a, consejoForzado = null) {
    a.volverseInestable(this.dif.cuentaAtras);
    this.racha = 0;
    this.perfecta = false;
    this.stats.inestables++;
    this.fx.temblor(4, 0.2);
    this.fx.flash('#ff2b4a', 0.12);
    this.fx.texto(a.x, a.y - a.r - 22, '¡INESTABLE! ¡Destrúyelo!', '#ff3b5c', 20, 1.3);
    this.sonar('inestable');
    const consejo = consejoForzado || consejoInestable(a.sym, a.q, a.enlace);
    if (this.dif.pistasAlFallar) this.hud.mostrarConsejo(consejo);
    else if (!this.consejosPendientes.includes(consejo)) this.consejosPendientes.push(consejo);
  }

  destruirInestable(a) {
    a.estado = 'eliminado';
    this.puntos += 50;
    this.fx.estallido(a.x, a.y, '#ff9b54', 36, 340, 0.7, 3.5);
    this.fx.estallido(a.x, a.y, '#ffffff', 12, 200, 0.4, 2);
    this.fx.anillo(a.x, a.y, '#ff9b54', 90, 0.4, 5);
    this.fx.texto(a.x, a.y, 'Neutralizado +50', '#ffb020', 18, 0.9);
    this.fx.temblor(7, 0.22);
    this.fx.congelar(0.07);
    this.sonar('destruir');
    if (!a.desdeCasa) this.reaparecer(a);
  }

  detonar(a) {
    a.estado = 'eliminado';
    this.stats.explosiones++;
    this.ondas.push({ x: a.x, y: a.y, r: 12, rMax: 300, golpeado: false });
    this.fx.estallido(a.x, a.y, '#ff2b4a', 60, 480, 0.9, 4);
    this.fx.estallido(a.x, a.y, '#ffd23f', 24, 300, 0.7, 3);
    this.fx.temblor(13, 0.45);
    this.fx.flash('#ff2b4a', 0.3);
    this.fx.congelar(0.09);
    this.sonar('explosion');
    if (!a.desdeCasa) this.reaparecer(a);
  }

  reaparecer(a) {
    this.atomos.push(new Atomo({
      juego: this, sym: a.sym, objetivo: a.objetivo, slot: a.slot, req: a.req, enlace: a.enlace, retraso: 0.7,
    }));
  }

  recoger(a) {
    this.requeridos[a.req].recogido = true;
    const p = this.hud.posReactor(a.req);
    this.fx.estallido(p.x, p.y, '#5dff9b', 10, 120, 0.4, 2);
    const enJuego = this.estadoOleada === 'combate' || this.estadoOleada === 'intro';
    if (enJuego && this.requeridos.every((r) => r.recogido)) {
      if (this.modoOleada === 'casas') {
        this.estadoOleada = 'portal';
        this.tEstado = 0;
        this.balasEnemigas = [];
        this.portal = new PortalCuantico(this);
        this.sonar('portal');
      } else {
        this.iniciarEnsamblaje();
      }
    }
  }

  actualizarBalasEnemigas(dt) {
    const p = this.jugador;
    const L = this.layout;
    for (let i = this.balasEnemigas.length - 1; i >= 0; i--) {
      const s = this.balasEnemigas[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.t += dt;
      if (s.y > L.campoBottom + 10) { this.balasEnemigas.splice(i, 1); continue; }
      const dx = s.x - p.x;
      const dy = s.y - p.y;
      if (dx * dx + dy * dy < (p.radio + 7) ** 2) {
        this.balasEnemigas.splice(i, 1);
        this.fx.estallido(s.x, s.y, '#ff4fd8', 12, 160, 0.4, 2.5);
        this.danarJugador();
      }
    }
    // Átomos inestables que alcanzan la nave o el fondo detonan
    for (const a of this.atomos) {
      if (a.estado !== 'inestable') continue;
      const dx = a.x - p.x;
      const dy = a.y - p.y;
      if (dx * dx + dy * dy < (a.r + p.radio) ** 2 || a.y > L.campoBottom - 20) this.detonar(a);
    }
  }

  fuegoEnemigo(dt) {
    this.tDisparoEnemigo -= dt * this.dif.velEnemigos;
    if (this.tDisparoEnemigo > 0) return;
    this.tDisparoEnemigo = rand(1.1, 2.1) / (1 + this.oleada * 0.03);
    const p = this.jugador;
    const vy = 240 * this.dif.velEnemigos;

    if (this.modoOleada === 'organica' && this.organica?.placas?.length) {
      const pl = this.organica.placas[Math.floor(Math.random() * this.organica.placas.length)];
      const sx = pl.cx + rand(-pl.w * 0.25, pl.w * 0.25);
      const sy = pl.bottom;
      const tiempo = Math.max(0.5, (p.y - sy) / vy);
      const vx = Math.max(-120, Math.min(120, ((p.x - sx) / tiempo) * 0.45));
      this.balasEnemigas.push({ x: sx, y: sy, vx, vy, t: 0 });
      this.fx.chispas(sx, sy, '#ff4fd8', 4);
      return;
    }

    if (this.modoOleada === 'casas') {
      const activas = this.casas.filter((cs) => cs.faltan > 0);
      const fuente = activas.length ? activas[Math.floor(Math.random() * activas.length)] : this.casas[0];
      if (!fuente) return;
      const sx = fuente.x + rand(-fuente.w * 0.32, fuente.w * 0.32);
      const sy = fuente.y + fuente.h;
      const tiempo = Math.max(0.5, (p.y - sy) / vy);
      const vx = Math.max(-120, Math.min(120, ((p.x - sx) / tiempo) * 0.45));
      this.balasEnemigas.push({ x: sx, y: sy, vx, vy, t: 0 });
      this.fx.chispas(sx, sy, '#ff4fd8', 4);
      return;
    }

    const tiradores = this.atomos.filter((a) => a.estado === 'formacion');
    if (!tiradores.length) return;
    const a = tiradores[Math.floor(Math.random() * tiradores.length)];
    const tiempo = Math.max(0.5, (p.y - a.y) / vy);
    const vx = Math.max(-120, Math.min(120, ((p.x - a.x) / tiempo) * 0.45));
    this.balasEnemigas.push({ x: a.x, y: a.y + a.r, vx, vy, t: 0 });
    this.fx.chispas(a.x, a.y + a.r, '#ff4fd8', 4);
  }

  actualizarOndas(dt) {
    const p = this.jugador;
    for (let i = this.ondas.length - 1; i >= 0; i--) {
      const o = this.ondas[i];
      o.r += 560 * dt;
      if (!o.golpeado && Math.hypot(p.x - o.x, p.y - o.y) < o.r + p.radio) {
        o.golpeado = true;
        this.danarJugador(true);
      }
      if (o.r >= o.rMax) this.ondas.splice(i, 1);
    }
  }

  danarJugador(explosion = false) {
    const p = this.jugador;
    if (p.invul > 0 || this.estadoOleada === 'ensamblaje') return;
    this.stats.impactos++;
    this.racha = 0;
    this.perfecta = false;
    p.invul = 1.5;
    this.fx.temblor(explosion ? 14 : 9, 0.35);
    this.fx.flash('#ff3b5c', 0.28);
    this.fx.estallido(p.x, p.y, '#ff3b5c', 26, 260, 0.6, 3);
    if (this.demo) return; // el modo atracción es invencible
    p.escudo--;
    this.sonar('danio');
    if (p.escudo <= 0) this.fallar();
  }

  aplicarResultadoCasa(res) {
    if (!res) {
      this.iniciarEnsamblaje();
      return;
    }
    const multSS = this.jugador.nivel >= 3 ? 2 : 1;
    if (res.coinsBase > 0) {
      const extraCoins = Math.round(res.coinsBase * this.dif.multMonedas);
      this.monedasGanadas += extraCoins;
      if (!this.demo) this.almacen.sumarMonedas(extraCoins);
    }
    if (res.puntosDelta) this.puntos = Math.max(0, this.puntos + res.puntosDelta * multSS);
    if (res.escudoDelta) {
      this.jugador.escudo = Math.max(1, Math.min(this.jugador.escudoMax, this.jugador.escudo + res.escudoDelta));
    }
    this.multMonedasCasa = res.multMonedasOleada ?? 1;
    if (res.acierto) this.hud.mostrarAviso('🎰 ¡BONUS DE CASA APLICADO!', '#39f08a');
    else if (res.estado === 'penalizado') this.hud.mostrarAviso('⚠ Penalización PAU: −1 escudo', '#ff3b5c');
    this.iniciarEnsamblaje();
  }

  lanzarEscuadronPostOleada() {
    if (this.oleadaVanguardiaHecha) {
      this.siguienteOleada();
      return;
    }
    this.oleadaVanguardiaHecha = true;

    const esPreJefe = this.oleada + 1 === this.totalOleadas - 2 && !this.vanguardiaSuperada && this.totalOleadas >= 4;
    if (esPreJefe) {
      this.vanguardiaSuperada = true;
      this.iniciarVanguardia({ conDestructor: true });
      return;
    }

    const anteriores = this.fase.compuestos.slice(0, this.oleada + 1).reverse();
    this.iniciarVanguardia({
      cantidad: Math.min(6, this.oleada + 1),
      conEspecial: (this.oleada + 1) % 5 === 0,
      compuestosBase: anteriores,
    });
  }

  // ── Fin de oleada / fase ─────────────────────────────────
  iniciarEnsamblaje() {
    this.estadoOleada = 'ensamblaje';
    this.tEstado = 0;
    this.balasEnemigas = [];
    let monedas = Math.round((5 + (this.perfecta ? 3 : 0)) * this.dif.multMonedas * (this.multMonedasCasa ?? 1));
    this.multMonedasCasa = 1;
    const multSS = this.jugador.nivel >= 3 ? 2 : 1;
    this.puntos += (500 + (this.perfecta ? 250 : 0)) * multSS;
    if (this.perfecta) this.stats.perfectas++;
    if (this.enOrden) {
      this.stats.enOrden++;
      const extraM = Math.round(3 * this.dif.multMonedas);
      monedas += extraM;
      this.puntos += 300 * multSS;
      this.hud.mostrarAviso('✨ ¡MOLÉCULA EN ORDEN! +300', '#ffd23f');
      this.sonar('orden');
    }
    this.monedasGanadas += monedas;
    if (!this.demo) this.almacen.sumarMonedas(monedas);
    this.tarjeta = { compuesto: this.compuesto, monedas, perfecta: this.perfecta, enOrden: this.enOrden };
    this.monedaSonada = false;
    this.fx.flash('#5dff9b', 0.18);
    this.sonar('ensamblaje');
  }

  terminarFase() {
    this.estadoOleada = 'fin';
    if (!this.demo) this.audio.intensidad = 0;
    if (this.demo) {
      this.eventos.alCompletar?.(null);
      return;
    }
    const bonus = Math.round(20 * this.dif.multMonedas);
    this.monedasGanadas += bonus;
    this.almacen.sumarMonedas(bonus);
    const estrellas = this.almacen.registrarFase(this.fase.id, {
      puntos: this.puntos, perfectas: this.stats.perfectas, total: this.totalOleadas,
    });
    const rindeCredito = (this.stats.perfectas >= Math.ceil(this.totalOleadas * 0.8) || this.stats.explosiones === 0) && estrellas >= 2;
    const creditoGanado = rindeCredito ? this.almacen.ganarCreditoFase(this.fase.id) : false;
    this.sonar('victoria');
    this.eventos.alCompletar?.(this.resumen({ estrellas, bonus, creditoGanado }));
  }

  fallar() {
    this.estadoOleada = 'derrota';
    if (!this.demo) this.audio.intensidad = 0;
    this.sonar('derrota');
    this.fx.estallido(this.jugador.x, this.jugador.y, '#ffd23f', 70, 420, 1, 4);
    const ultimo = this.consejosPendientes.at(-1) || this.compuesto?.pista;
    this.eventos.alFallar?.(this.resumen({ consejo: ultimo }));
  }

  resumen(extra = {}) {
    const esFinalPAU = this.fase.id === 16;
    const notaPAU = esFinalPAU && this.jefeDerrotado
      ? Number(Math.min(10, Math.max(5, 6.2 + (this.stats.perfectas / Math.max(1, this.totalOleadas)) * 3.3 + (this.stats.explosiones === 0 ? 0.5 : 0))).toFixed(2))
      : null;
    return {
      faseId: this.fase.id,
      titulo: this.fase.titulo,
      puntos: this.puntos,
      monedas: this.monedasGanadas,
      perfectas: this.stats.perfectas,
      enOrden: this.stats.enOrden,
      total: this.totalOleadas,
      oleada: this.oleada + 1,
      mejorRacha: this.mejorRacha,
      tiempo: this.stats.tiempo,
      inestables: this.stats.inestables,
      explosiones: this.stats.explosiones,
      vanguardiaDerribadas: this.stats.vanguardiaDerribadas,
      jefeDerrotado: this.jefeDerrotado,
      jefeNombre: this.jefeNombre || '',
      botinJefe: this.botinJefe,
      esFinalPAU,
      notaPAU,
      consejos: [...this.consejosPendientes],
      kit: this.kit,
      ...extra,
    };
  }

  // ── Render ───────────────────────────────────────────────
  render(ctx) {
    const L = this.layout;
    const [ox, oy] = this.fx.desplazamiento();
    ctx.save();
    ctx.translate(ox, oy);

    // Línea de peligro
    ctx.save();
    ctx.setLineDash([10, 12]);
    ctx.strokeStyle = 'rgba(255,59,92,0.18)';
    ctx.lineWidth = 1.5;
    const yp = L.campoBottom - LINEA_PELIGRO;
    ctx.beginPath();
    ctx.moveTo(0, yp);
    ctx.lineTo(ANCHO, yp);
    ctx.stroke();
    ctx.restore();

    // Ondas expansivas
    for (const o of this.ondas) {
      const k = o.r / o.rMax;
      ctx.save();
      ctx.strokeStyle = hexARgba('#ff2b4a', 0.9 * (1 - k));
      ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = hexARgba('#ff2b4a', 0.12 * (1 - k));
      ctx.fill();
      ctx.restore();
    }

    // Etiquetas de fila en Modo Normal (1 molécula por fila)
    if (this.filasMolecula.length > 1 && this.estadoOleada !== 'ensamblaje') {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = fuente(10, 800);
      ctx.fillStyle = 'rgba(90,209,255,0.45)';
      for (const f of this.filasMolecula) {
        const ym = L.campoTop + f.ry + this.formacion.y;
        ctx.fillText(`MOL ${f.mol + 1}`, Math.max(66, f.xTag + this.formacion.x), ym);
      }
      ctx.restore();
    }

    if (this.estadoOleada === 'combate') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.tEstado / 0.22);
      for (const casa of this.casas) casa.dibujar(ctx, this.t, this.dif);
      if (this.modoOleada === 'organica') this.organica?.dibujar(ctx, this.t, this.dif);
      ctx.restore();
    }
    this.vanguardia?.dibujar(ctx, this.t);
    this.jefe?.dibujar(ctx, this.t, this.dif);
    for (const a of this.atomos) if (a.estado !== 'estable') a.dibujar(ctx, this.t, this.dif);
    this.dibujarBalas(ctx);
    if (this.estadoOleada !== 'derrota') this.jugador.dibujar(ctx, this.t);
    this.portal?.dibujar(ctx, this.t);
    this.fx.dibujar(ctx);
    ctx.restore();

    this.hud.dibujar(ctx);
    // Los átomos estabilizados vuelan por encima del HUD hasta el reactor
    for (const a of this.atomos) if (a.estado === 'estable') a.dibujar(ctx, this.t, this.dif);
    this.fx.dibujarFlash(ctx);
  }

  dibujarBalas(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.balas) {
      const col = b.dron ? '#39f08a' : (b.teledirigido ? '#ff3b5c' : ARMAS[b.tipo].color);
      const g = ctx.createLinearGradient(b.x, b.y - 14, b.x, b.y + 16);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, col);
      g.addColorStop(1, hexARgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.dron ? 3 : 4, b.dron ? 11 : 14, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = hexARgba(col, 0.25);
      ctx.beginPath();
      ctx.arc(b.x, b.y - 4, b.dron ? 7 : 9, 0, TAU);
      ctx.fill();
    }
    for (const s of this.balasEnemigas) {
      const pul = 1 + Math.sin(s.t * 20) * 0.2;
      ctx.fillStyle = hexARgba('#ff4fd8', 0.3);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 12 * pul, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffd0f4';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}
