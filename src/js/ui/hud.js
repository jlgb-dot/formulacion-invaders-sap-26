// ─────────────────────────────────────────────────────────────
//  HUD en canvas:
//   · Visor de Nomenclatura en Vivo (arriba o abajo, configurable)
//   · Barra de estado (fase, puntos, QuimiCoins, escudo, racha, arma)
//   · Banners de oleada, avisos, consejos mnemotécnicos y tarjeta de ensamblaje
// ─────────────────────────────────────────────────────────────
import { ANCHO, VISOR_ALTO, BARRA_ALTO, ARMAS } from '../config.js';
import { describir, formulaBonita, objetivoDe, ionesTexto, filasNombres, etiquetaEspecie, elemento, ventana, capitalizar, secuenciaFormula } from '../quimica/quimica.js';
import { hexARgba, easeOutBack, clamp, TAU } from '../core/util.js';
import { fuente, ajustar, panel, etiqueta, envolver, textoBrillante, MONO } from './dibujo.js';
import { dibujarNemesis } from '../juego/jefes.js';

const COLOR_ESTADO = { neutro: '#c9d4f2', habitual: '#5dff9b', transitorio: '#ffffff', inestable: '#ff3b5c' };

const X_CENTRO = 392;   // inicio del bloque central del visor
const X_REACTOR = 908;  // inicio del bloque del reactor

export class Hud {
  constructor(juego) {
    this.j = juego;
    this.banner = null;
    this.toast = null;
    this.aviso = null;
    this.analisis = null;
    this.analisisT = 9;
    this.pildoraIdx = 0;
    this.pildoraT = 0;
  }

  // ── API usada por el juego ───────────────────────────────
  mostrarBanner(titulo, sub, dur = 2.4) { this.banner = { titulo, sub, t: 0, dur }; }
  mostrarConsejo(texto, titulo = '💡 PÍLDORA MNEMOTÉCNICA', dur = 5.5) { this.toast = { texto, titulo, t: 0, dur }; }
  mostrarAviso(texto, color = '#ffd23f') { this.aviso = { texto, color, t: 0, dur: 1.5 }; }
  reiniciarOleada() { this.analisis = null; this.toast = null; }

  alternarPista() {
    if (this.toast) {
      this.toast = null;
      return;
    }
    if (!this.j.dif.pistasAlFallar) {
      this.mostrarAviso('Modo PAU: ¡sin pistas en combate!', '#ff3b5c');
      return;
    }
    const pista = this.j.compuesto?.pista || this.j.fase?.pildoras?.[0]?.texto;
    if (pista) this.mostrarConsejo(pista, '💡 PISTA DEL COMPUESTO [H · ocultar]', 5);
  }

  analizar(a) {
    const d = describir(a.sym, a.q, a.enlace);
    const [min, max] = ventana(a.sym, a.enlace);
    const estado = (a.q < min || a.q > max) ? 'inestable' : d.estado;
    this.analisis = { ...d, estado, sym: a.sym, color: a.e.color };
    this.analisisT = 0;
  }

  geomReactor() {
    const L = this.j.layout;
    const reqs = this.j.requeridos;
    const n = Math.max(1, reqs.length);
    const numMols = Math.max(1, this.j.unidades || 1);
    const gapMol = numMols > 1 ? 8 : 0;
    const ancho = ANCHO - X_REACTOR - 24;
    const pasoMax = n <= 2 && reqs[0]?.etiqueta ? 72 : 40;
    const paso = Math.min(pasoMax, (ancho - (numMols - 1) * gapMol) / n);
    const totalW = n * paso + (numMols - 1) * gapMol;
    const x0 = X_REACTOR + (ancho - totalW) / 2 + paso / 2;
    return { x0, paso, gapMol, y: L.visorY + 64, r: Math.min(17, paso * 0.42) };
  }

  posReactor(i) {
    const g = this.geomReactor();
    const mol = this.j.requeridos[i]?.mol || 0;
    return { x: g.x0 + i * g.paso + mol * g.gapMol, y: g.y };
  }

  update(dt) {
    for (const k of ['banner', 'toast', 'aviso']) {
      const o = this[k];
      if (o) { o.t += dt; if (o.t > o.dur) this[k] = null; }
    }
    this.analisisT += dt;
    this.pildoraT += dt;
    if (this.pildoraT > 9) { this.pildoraT = 0; this.pildoraIdx++; }
  }

  dibujar(ctx) {
    const L = this.j.layout;
    this.dibujarVisor(ctx, L);
    this.dibujarBarra(ctx, L);
    this.dibujarEstadoTransformacion(ctx, L);
    if (this.j.estadoOleada === 'vanguardia' && this.j.vanguardia?.destructor?.vivo) this.dibujarBarraDestructor(ctx, L);
    if (this.j.estadoOleada === 'jefe' && this.j.jefe) this.dibujarBarraJefe(ctx, L);
    if (this.j.estadoOleada === 'intro') this.dibujarTarjetaPrevia(ctx, L);
    if (this.j.estadoOleada === 'vanguardia_intro') this.dibujarTarjetaVanguardia(ctx, L);
    if (this.j.estadoOleada === 'jefe_intro') this.dibujarTarjetaJefe(ctx, L);
    if (this.j.estadoOleada === 'jefe_huida') this.dibujarDialogoJefe(ctx, L);
    const bloquearSuperposicion = ['ensamblaje', 'portal', 'miniprueba_casa', 'jefe_huida'].includes(this.j.estadoOleada);
    if (!bloquearSuperposicion) {
      this.dibujarBanner(ctx, L);
      this.dibujarToast(ctx, L);
    }
    this.dibujarAviso(ctx, L);
    if (this.j.estadoOleada === 'ensamblaje') this.dibujarTarjeta(ctx, L);
  }

  dibujarEstadoTransformacion(ctx, L) {
    const p = this.j.jugador;
    if (p.nivel < 3 || this.j.demo) return;
    const x = 14;
    const y = L.campoBottom - 36;
    const esGod = p.nivel >= 4;
    const col = esGod ? '#ff3b5c' : '#ffd23f';
    ctx.save();
    panel(ctx, x, y, 240, 26, { r: 8, fondo: 'rgba(10,12,32,0.82)', borde: hexARgba(col, 0.7), grosor: 1.5 });
    ctx.font = fuente(11, 900);
    ctx.fillStyle = col;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    if (!esGod) {
      ctx.fillText('⚡ SUPER SAIYAN · PUNTOS ×2', x + 10, y + 13);
    } else if (p.overdrive > 0) {
      ctx.fillText(`🔥 OVERDRIVE ACTIVO (${p.overdrive.toFixed(1)}s)`, x + 10, y + 13);
    } else if (p.overdriveCarga >= 1) {
      ctx.fillText('🔥 SS GOD · PULSA [F] OVERDRIVE', x + 10, y + 13);
    } else {
      ctx.fillText(`🔥 SS GOD · CARGA ${Math.round(p.overdriveCarga * 100)}%`, x + 10, y + 13);
    }
    ctx.restore();
  }

  // ── Visor de Nomenclatura en Vivo ────────────────────────
  dibujarVisor(ctx, L) {
    const y = L.visorY;
    const h = VISOR_ALTO;
    const c = this.j.compuesto;
    if (!c) return;

    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(6,10,30,0.95)');
    g.addColorStop(1, 'rgba(12,6,32,0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, ANCHO, h);
    // Borde neón del lado del campo de juego
    const yb = L.arriba ? y + h - 2 : y;
    ctx.fillStyle = '#5ad1ff';
    ctx.shadowColor = '#5ad1ff';
    ctx.shadowBlur = 12;
    ctx.fillRect(0, yb, ANCHO, 2);
    ctx.shadowBlur = 0;
    // Separadores
    ctx.fillStyle = 'rgba(90,209,255,0.18)';
    ctx.fillRect(X_CENTRO - 12, y + 12, 1, h - 24);
    ctx.fillRect(X_REACTOR - 12, y + 12, 1, h - 24);
    ctx.restore();

    this.dibujarObjetivo(ctx, y, c);
    this.dibujarAnalisis(ctx, y, c);
    this.dibujarReactor(ctx, y);
    etiqueta(ctx, '[V] Mover visor', ANCHO - 16, y + 22, '#5e6f9c', 'right');
  }

  dibujarObjetivo(ctx, y, c) {
    const eo = this.j.estadoOleada;
    const maxW = X_CENTRO - 40;
    if (eo === 'vanguardia' || eo === 'vanguardia_intro') {
      const vg = this.j.vanguardia;
      etiqueta(ctx, 'Alerta · Vanguardia Alienígena', 20, y + 22, '#ffd23f');
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ajustar(ctx, vg?.perfil?.nombre || 'Escuadrón Alien', maxW, 26, 800);
      ctx.fillStyle = vg?.perfil?.color || '#5ad1ff';
      ctx.fillText(vg?.perfil?.nombre || 'Escuadrón Alien', 20, y + 60);
      ctx.font = fuente(14, 700);
      ctx.fillStyle = '#e8f0ff';
      const totVan = vg ? vg.naves.length + (vg.destructor ? 1 : 0) : 0;
      const restVan = vg ? vg.restantesTotal : 0;
      ctx.fillText(`Objetivos restantes: ${restVan}/${totVan}`, 20, y + 86);
      ctx.restore();
      return;
    }
    if (eo === 'jefe_intro' || eo === 'jefe' || eo === 'jefe_huida') {
      const jf = this.j.jefe;
      etiqueta(ctx, `JEFE · ${jf?.perfil?.nombre || 'Némesis'} ${jf?.perfil?.rango || ''}`, 20, y + 22, '#ff3b5c');
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const nom = capitalizar(jf?.reto?.nombreObjetivo || '...');
      ajustar(ctx, nom, maxW, 25, 900);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(nom, 20, y + 60);
      ctx.font = fuente(13, 700);
      ctx.fillStyle = '#ffb020';
      ctx.fillText('Dispara al nodo con la fórmula correcta', 20, y + 86);
      ctx.restore();
      return;
    }

    const modo = this.j.dif.modoObjetivo;
    const obj = objetivoDe(c);
    etiqueta(ctx, `Objetivo · Oleada ${this.j.oleada + 1}/${this.j.totalOleadas}`, 20, y + 22);
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    if (this.j.modoOleada === 'organica') {
      ajustar(ctx, formulaBonita(c.formula), maxW, 30, 800, undefined, 16);
      textoBrillante(ctx, formulaBonita(c.formula), 20, y + 60, '#ffffff', 8);
      const linea2 = modo === 'nombre'
        ? 'Modo PAU: identifica grupo y nombre IUPAC 2005'
        : (c.grupoPrincipal || 'Química orgánica IUPAC 2005');
      ajustar(ctx, linea2, maxW, 15, 700);
      ctx.fillStyle = '#ff8ad4';
      ctx.fillText(linea2, 20, y + 88);
    } else if (modo === 'nombre') {
      ajustar(ctx, obj.nombre, maxW, 26, 800);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(obj.nombre, 20, y + 60);
      ctx.font = fuente(13, 600);
      ctx.fillStyle = '#8a9cc8';
      ctx.fillText('Modo PAU: deduce la fórmula y las cargas', 20, y + 86);
    } else {
      ajustar(ctx, formulaBonita(obj.formula), maxW * 0.55, 34, 800);
      ctx.fillStyle = '#ffffff';
      textoBrillante(ctx, formulaBonita(obj.formula), 20, y + 62, '#ffffff', 8);
      const anchoF = ctx.measureText(formulaBonita(obj.formula)).width;
      if (this.j.unidades > 1) {
        ctx.font = fuente(13, 700);
        ctx.fillStyle = '#8a9cc8';
        ctx.fillText(`×${this.j.unidades}`, 28 + anchoF, y + 62);
      }
      const linea2 = modo === 'iones' ? ionesTexto(c) : obj.nombre;
      ajustar(ctx, linea2, maxW, 16, 700);
      ctx.fillStyle = modo === 'iones' ? '#ffb020' : '#5ad1ff';
      ctx.fillText(linea2, 20, y + 88);
    }
    ctx.restore();
  }

  dibujarAnalisis(ctx, y, c) {
    const x = X_CENTRO;
    const maxW = X_REACTOR - X_CENTRO - 28;
    etiqueta(ctx, 'Visor de nomenclatura en vivo', x, y + 22, '#5ad1ff');
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    if (this.j.estadoOleada === 'vanguardia' || this.j.estadoOleada === 'vanguardia_intro') {
      ctx.font = fuente(22, 800);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('🛸 ¡Intercepta al escuadrón extraterrestre!', x, y + 58);
      ctx.font = fuente(13, 600);
      ctx.fillStyle = '#c9d4f2';
      ctx.fillText('Derriba todas las mini-naves para abrir paso hacia la recta final', x, y + 86);
      ctx.restore();
      return;
    }

    if (this.j.estadoOleada === 'jefe' || this.j.estadoOleada === 'jefe_intro' || this.j.estadoOleada === 'jefe_huida') {
      const jf = this.j.jefe;
      const reto = capitalizar(jf?.reto?.nombreObjetivo || '');
      ctx.font = fuente(15, 700);
      ctx.fillStyle = '#ff7a92';
      ctx.fillText('ESCUDOS DEL NÉMESIS · Elige la fórmula correcta:', x, y + 48);
      ajustar(ctx, reto, maxW, 25, 900);
      textoBrillante(ctx, reto, x, y + 82, '#ffffff', 8);
      ctx.restore();
      return;
    }

    if (this.j.estadoOleada === 'ensamblaje') {
      const obj = objetivoDe(c);
      ctx.font = fuente(34, 800);
      textoBrillante(ctx, formulaBonita(obj.formula), x, y + 62, '#5dff9b', 14);
      const wf = ctx.measureText(formulaBonita(obj.formula)).width;
      ajustar(ctx, obj.nombre, maxW - wf - 20, 24, 700);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(obj.nombre, x + wf + 18, y + 60);
      ctx.font = fuente(13, 600);
      ctx.fillStyle = '#5dff9b';
      ctx.fillText(
        c.tipo === 'organico' ? '✔ Estructura y nombre IUPAC 2005 verificados' : '✔ Compuesto ensamblado: carga total = 0',
        x, y + 88,
      );
    } else if (this.analisis) {
      const a = this.analisis;
      // Destello al actualizar
      if (this.analisisT < 0.3) {
        ctx.fillStyle = hexARgba('#5ad1ff', 0.15 * (1 - this.analisisT / 0.3));
        ctx.fillRect(x - 10, y + 6, maxW + 18, VISOR_ALTO - 12);
      }
      const col = COLOR_ESTADO[a.estado] || '#ffffff';
      ctx.font = fuente(36, 800);
      textoBrillante(ctx, a.titulo, x, y + 64, a.color, 12);
      const wt = Math.max(70, ctx.measureText(a.titulo).width);
      ajustar(ctx, a.nombre, maxW - wt - 22, 26, 800);
      ctx.fillStyle = col;
      ctx.fillText(a.nombre, x + wt + 20, y + 60);
      ajustar(ctx, a.detalle, maxW, 14, 600);
      ctx.fillStyle = '#b8c4e6';
      ctx.fillText(a.detalle, x, y + 89);
    } else if (this.j.modoOleada === 'organica') {
      ctx.font = fuente(18, 700);
      ctx.fillStyle = '#ff8ad4';
      ctx.fillText('Dispara con Desintegrador [4] a la placa correcta', x, y + 58);
      ctx.font = fuente(13, 600);
      ctx.fillStyle = '#b8c4e6';
      const pAct = this.j.organica?.pasoActual;
      const infoOrg = pAct
        ? `Paso ${this.j.organica.pasoIdx + 1}/${this.j.organica.totalPasos}: ${pAct.pregunta}`
        : 'Analiza la cadena y nombra según IUPAC 2005';
      ajustar(ctx, infoOrg, maxW, 13, 600);
      ctx.fillText(infoOrg, x, y + 86);
    } else {
      ctx.font = fuente(20, 600);
      ctx.fillStyle = '#6f7fa8';
      ctx.fillText('Dispara a un átomo para analizarlo…', x, y + 60);
      ctx.font = fuente(13, 600);
      ctx.fillText('−e⁻ arranca electrones (→ catión)  ·  +e⁻ aporta electrones (→ anión)', x, y + 86);
    }
    ctx.restore();
  }

  dibujarReactor(ctx, y) {
    etiqueta(ctx, 'Reactor de ensamblaje', X_REACTOR, y + 22, '#5dff9b');
    const g = this.geomReactor();
    const modo = this.j.dif.modoObjetivo;
    const enlace = this.j.enlace;
    const reqs = this.j.requeridos;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Llave sutil debajo de cada molécula cuando hay varias
    if ((this.j.unidades || 1) > 1 && reqs.length > 0) {
      let ini = 0;
      while (ini < reqs.length) {
        const m = reqs[ini].mol || 0;
        let fin = ini;
        while (fin + 1 < reqs.length && (reqs[fin + 1].mol || 0) === m) fin++;
        const xA = g.x0 + ini * g.paso + m * g.gapMol - g.r;
        const xB = g.x0 + fin * g.paso + m * g.gapMol + g.r;
        ctx.strokeStyle = 'rgba(90,209,255,0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(xA, g.y - g.r - 5);
        ctx.lineTo(xB, g.y - g.r - 5);
        ctx.stroke();
        ini = fin + 1;
      }
    }

    reqs.forEach((r, i) => {
      const x = g.x0 + i * g.paso + (r.mol || 0) * g.gapMol;
      const col = r.color || elemento(r.el).color;
      const esSiguiente = (modo === 'iones' || this.j.modoOleada === 'organica') && this.j.enOrden && i === this.j.ordenIdx && !r.recogido;

      if (esSiguiente) {
        const pul = 0.55 + 0.45 * Math.sin(this.j.t * 8);
        ctx.strokeStyle = hexARgba('#ffd23f', pul);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, g.y, g.r + 4, 0, TAU);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(x, g.y, g.r, 0, TAU);
      if (r.recogido) {
        ctx.fillStyle = hexARgba(col, 0.9);
        ctx.fill();
        ctx.strokeStyle = '#5dff9b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0a0f24';
        ctx.font = fuente(Math.max(9, g.r * 0.72), 900);
        ctx.fillText(r.el, x, g.y);
      } else {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = hexARgba(esSiguiente ? '#ffd23f' : col, esSiguiente ? 0.9 : 0.55);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = hexARgba(col, 0.55);
        ctx.font = fuente(Math.max(9, g.r * 0.7), 800);
        ctx.fillText(r.el, x, g.y);
      }
      // Bajo cada hueco: el ion (completo) o la pista en Modo Cadete
      if (r.etiqueta) {
        if (r.recogido || modo === 'iones') {
          ctx.font = fuente(9.5, 800);
          ctx.fillStyle = r.recogido ? '#5dff9b' : '#ffb020';
          ctx.fillText(r.etiqueta, x, g.y + g.r + 11);
        }
      } else if (r.recogido || modo === 'iones') {
        ctx.font = fuente(10, 800);
        ctx.fillStyle = r.recogido ? '#5dff9b' : (esSiguiente ? '#ffd23f' : 'rgba(255,176,32,0.75)');
        ctx.fillText(etiquetaEspecie(r.el, r.no, enlace), x, g.y + g.r + 11);
      }
    });
    ctx.restore();
  }

  // ── Barra de estado ──────────────────────────────────────
  dibujarBarra(ctx, L) {
    const y = L.barraY;
    const h = BARRA_ALTO;
    const cy = y + h / 2;
    const j = this.j;
    ctx.save();
    ctx.fillStyle = 'rgba(6,8,24,0.92)';
    ctx.fillRect(0, y, ANCHO, h);
    ctx.fillStyle = 'rgba(255,79,216,0.7)';
    ctx.fillRect(0, L.arriba ? y : y + h - 1.5, ANCHO, 1.5);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // Fase (acotada para que títulos largos nunca pisen PUNTOS)
    ctx.font = fuente(12, 800);
    ctx.fillStyle = '#5ad1ff';
    const tituloFase = `FASE ${j.fase?.id ?? 0} · ${(j.fase?.titulo || '').toUpperCase()}`;
    ajustar(ctx, tituloFase, 180, 12, 800, undefined, 8.5);
    ctx.fillText(tituloFase, 14, cy, 180);

    // Puntos
    etiqueta(ctx, 'Puntos', 206, cy - 4);
    ctx.font = fuente(16, 800, MONO);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(j.puntos || 0).padStart(6, '0'), 206, cy + 10);

    // QuimiCoins
    const xc = 296;
    ctx.beginPath();
    ctx.arc(xc + 8, cy, 8, 0, TAU);
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
    ctx.fillStyle = '#7a5600';
    ctx.font = fuente(10, 900);
    ctx.textAlign = 'center';
    ctx.fillText('Q', xc + 8, cy + 1);
    ctx.textAlign = 'left';
    ctx.font = fuente(15, 800);
    ctx.fillStyle = '#ffd23f';
    const monedas = j.demo ? j.monedasGanadas : j.almacen.datos.progreso.quimicoins;
    ctx.fillText(String(monedas), xc + 22, cy + 1);

    // Escudo
    const xe = 374;
    etiqueta(ctx, 'Escudo', xe, cy - 4);
    const p = j.jugador;
    const pasoE = Math.min(18, 96 / Math.max(1, p.escudoMax));
    const anchoE = Math.max(7, pasoE - 4);
    for (let i = 0; i < p.escudoMax; i++) {
      const lleno = i < p.escudo;
      ctx.fillStyle = lleno ? (p.escudo <= 1 ? '#ff3b5c' : '#5ad1ff') : 'rgba(90,209,255,0.15)';
      ctx.fillRect(xe + i * pasoE, cy + 3, anchoE, 9);
    }

    // Contadores de errores (inestables / explosiones) y moléculas en orden
    const xk = 484;
    ctx.font = fuente(11, 800);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`✨ ${j.stats?.enOrden || 0}`, xk, cy - 5);
    ctx.fillStyle = '#ffb020';
    ctx.fillText(`⚠ ${j.stats?.inestables || 0}`, xk + 46, cy - 5);
    ctx.fillStyle = (j.stats?.explosiones || 0) > 0 ? '#ff3b5c' : '#7f8fc0';
    ctx.fillText(`💥 ${j.stats?.explosiones || 0}`, xk + 92, cy - 5);
    ctx.font = fuente(9.5, 700);
    ctx.fillStyle = '#6f7fa8';
    ctx.fillText('ORDEN · INEST · EXPL', xk, cy + 11);

    // Racha (espaciado amplio para evitar solapamientos)
    const xr = 636;
    if (j.racha >= 2) {
      const pulso = 0.75 + 0.25 * Math.sin(j.t * 8);
      ctx.font = fuente(13, 900);
      ctx.fillStyle = hexARgba('#ffd23f', pulso);
      ctx.fillText(`RACHA LAVOISIER ×${j.racha}`, xr, cy - 5);
      ctx.font = fuente(11, 700);
      ctx.fillStyle = '#ffb020';
      ctx.fillText(`multiplicador ×${j.multiplicador.toFixed(1)}`, xr, cy + 11);
    } else {
      etiqueta(ctx, 'Racha de Lavoisier', xr, cy + 4, '#4a5680');
    }

    // Dificultad y kit
    ctx.textAlign = 'right';
    const xd = 934;
    ctx.font = fuente(11.5, 800);
    ctx.fillStyle = { facil: '#39f08a', normal: '#5ad1ff', dificil: '#ff3b5c' }[j.dif.id];
    ctx.fillText(`${j.dif.nombre.toUpperCase()} · ${j.dif.apodo}`, xd, cy - (j.kit ? 7 : 0));
    if (j.kit) {
      ctx.font = fuente(10.5, 800);
      ctx.fillStyle = '#ff4fd8';
      ctx.fillText('✨ KIT DE PRÁCTICA', xd, cy + 9);
    }

    // Arma activa o Rayo de Valencia (Casas)
    const w = 318;
    const xa = ANCHO - 12 - w;
    if (j.modoOleada === 'casas') {
      panel(ctx, xa, y + 7, w, h - 14, { r: 8, fondo: 'rgba(255,79,216,0.14)', borde: '#ff4fd8', grosor: 1.5 });
      ctx.textAlign = 'left';
      ctx.font = fuente(11, 800);
      ctx.fillStyle = '#ffb8f0';
      ctx.fillText('🏠 CASAS', xa + 10, cy + 1);
      ctx.font = fuente(13, 900);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'right';
      ctx.fillText('Dispara a la valencia correcta', xa + w - 10, cy + 1);
    } else {
      const arma = ARMAS[p.arma];
      panel(ctx, xa, y + 7, w, h - 14, { r: 8, fondo: hexARgba(arma.color, 0.14), borde: arma.color, grosor: 1.5 });
      ctx.textAlign = 'left';
      ctx.font = fuente(11, 800);
      ctx.fillStyle = '#8a9cc8';
      const etqArma = j.tieneDesintegrador ? '[Q/1-4]' : (j.tieneCanonEnlace ? '[Q/1-3]' : '[Q] ARMA');
      ctx.fillText(etqArma, xa + 10, cy + 1);
      ajustar(ctx, arma.etiqueta, 128, 14, 900, undefined, 11);
      ctx.fillStyle = arma.color;
      ctx.fillText(arma.etiqueta, xa + 64, cy + 1);
      ctx.font = fuente(11.5, 700);
      ctx.fillStyle = '#e8f0ff';
      ctx.textAlign = 'right';
      ctx.fillText(arma.ayuda, xa + w - 10, cy + 1);
    }
    ctx.restore();
  }

  // ── Píldora visible en Modo Cadete ───────────────────────
  dibujarPildora(ctx, L) {
    const ps = this.j.fase.pildoras;
    const p = ps[this.pildoraIdx % ps.length];
    const w = 430;
    ctx.save();
    ctx.font = fuente(13, 600);
    const lineas = envolver(ctx, p.texto, w - 24).slice(0, 3);
    const h = 30 + lineas.length * 17;
    const x = 14;
    const y = L.arriba ? L.campoBottom - h - 10 : L.campoTop + 10;
    const a = Math.min(1, this.pildoraT * 3, (9 - this.pildoraT) * 3);
    ctx.globalAlpha = 0.85 * clamp(a, 0, 1);
    panel(ctx, x, y, w, h, { r: 10, fondo: 'rgba(10,14,36,0.85)', borde: 'rgba(57,240,138,0.6)' });
    ctx.font = fuente(12, 900);
    ctx.fillStyle = '#39f08a';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`💊 ${p.titulo.toUpperCase()}`, x + 12, y + 20);
    ctx.font = fuente(13, 600);
    ctx.fillStyle = '#e8f0ff';
    lineas.forEach((l, i) => ctx.fillText(l, x + 12, y + 38 + i * 17));
    ctx.restore();
  }

  // ── Mensajes ─────────────────────────────────────────────
  dibujarBanner(ctx, L) {
    const b = this.banner;
    if (!b) return;
    const k = b.t / b.dur;
    const a = Math.min(1, b.t * 4, (1 - k) * 5);
    const cy = L.campoTop + (L.campoBottom - L.campoTop) * 0.5;
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const esc = 0.9 + 0.1 * easeOutBack(Math.min(1, b.t * 3));
    ctx.translate(ANCHO / 2, cy);
    ctx.scale(esc, esc);
    ctx.font = fuente(54, 900);
    textoBrillante(ctx, b.titulo, 0, -18, '#5ad1ff', 24);
    if (b.sub) {
      ajustar(ctx, b.sub, 900, 26, 700);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(b.sub, 0, 30);
    }
    ctx.restore();
  }

  dibujarAviso(ctx, L) {
    const v = this.aviso;
    if (!v) return;
    const a = Math.min(1, (v.dur - v.t) * 3);
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fuente(30, 900);
    const y = L.campoTop + 150 - v.t * 20;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(5,8,22,0.85)';
    ctx.strokeText(v.texto, ANCHO / 2, y);
    textoBrillante(ctx, v.texto, ANCHO / 2, y, v.color, 18);
    ctx.restore();
  }

  dibujarToast(ctx, L) {
    const t = this.toast;
    if (!t) return;
    const a = Math.min(1, t.t * 5, (t.dur - t.t) * 2);
    const w = 680;
    ctx.save();
    ctx.font = fuente(16, 600);
    const lineas = envolver(ctx, t.texto, w - 40).slice(0, 3);
    const h = 42 + lineas.length * 21;
    const x = (ANCHO - w) / 2;
    // Franja intermedia despejada: bajo Casas (40..176) y sobre la línea de peligro
    const y = L.campoTop + 260;
    ctx.globalAlpha = clamp(a, 0, 1) * 0.94;
    panel(ctx, x, y, w, h, { r: 12, fondo: 'rgba(12,10,36,0.92)', borde: '#ffd23f', grosor: 2, brillo: 14 });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = fuente(12, 900);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(t.titulo, x + 18, y + 24);
    ctx.font = fuente(16, 600);
    ctx.fillStyle = '#ffffff';
    lineas.forEach((l, i) => ctx.fillText(l, x + 18, y + 48 + i * 21));
    // Barra de tiempo
    ctx.fillStyle = 'rgba(255,210,63,0.5)';
    ctx.fillRect(x + 14, y + h - 6, (w - 28) * (1 - t.t / t.dur), 2);
    ctx.restore();
  }

  // ── Tarjeta previa de inicio de oleada (Nombre en GRANDE) ──
  dibujarTarjetaPrevia(ctx, L) {
    const c = this.j.compuesto;
    if (!c) return;
    const obj = objetivoDe(c);
    const j = this.j;
    const dur = j.durIntro || 2.8;
    const tt = j.tEstado;
    const esCasas = j.modoOleada === 'casas';
    const esOrganica = j.modoOleada === 'organica';
    const borde = esOrganica ? '#ff52b8' : (esCasas ? '#ff4fd8' : '#5ad1ff');

    const w = 780;
    ctx.save();
    ctx.font = fuente(13, 600);
    const lineasPista = (j.dif.id === 'facil' && c.pista) ? envolver(ctx, `💡 ${c.pista}`, w - 72).slice(0, 2) : [];
    ctx.restore();

    const h = j.dif.id === 'facil' ? (212 + lineasPista.length * 18) : 186;
    const x = (ANCHO - w) / 2;
    const cy = L.campoTop + (L.campoBottom - L.campoTop) * 0.56;
    const y = cy - h / 2;
    const esc = 0.72 + 0.28 * easeOutBack(Math.min(1, tt / 0.28));

    const salida = clamp((dur - tt) / 0.22, 0, 1);
    ctx.save();
    ctx.translate(ANCHO / 2, cy);
    ctx.scale(esc, esc);
    ctx.translate(-ANCHO / 2, -cy);
    ctx.globalAlpha = Math.min(1, tt * 5) * salida;
    panel(ctx, x, y, w, h, { r: 18, fondo: 'rgba(6,12,34,0.94)', borde, grosor: 2.5, brillo: 20 });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const cab = esOrganica
      ? `✂ QUÍMICA ORGÁNICA · OLEADA ${j.oleada + 1}/${j.totalOleadas}`
      : (esCasas
        ? `🏠 CASAS DE LOS ELEMENTOS · OLEADA ${j.oleada + 1}/${j.totalOleadas}`
        : `OBJETIVO · OLEADA ${j.oleada + 1}/${j.totalOleadas}`);
    etiqueta(ctx, cab, ANCHO / 2, y + 32, borde, 'center');

    // Nombre principal (Inorgánica) o Fórmula (Orgánica, sin desvelar la respuesta) en GRANDE
    const tituloGrande = esOrganica ? formulaBonita(obj.formula) : capitalizar(obj.nombre);
    ajustar(ctx, tituloGrande, w - 72, 48, 900);
    textoBrillante(ctx, tituloGrande, ANCHO / 2, y + 92, '#ffffff', 16);

    // Debajo en pequeño según dificultad y bloque
    if (esOrganica) {
      if (j.dif.id === 'facil') {
        ctx.font = fuente(20, 800);
        ctx.fillStyle = '#ff8ad4';
        ctx.fillText(c.grupoPrincipal || 'Compuesto orgánico', ANCHO / 2, y + 132);
        ctx.font = fuente(14, 700);
        ctx.fillStyle = '#ffd23f';
        ctx.fillText('Paso 1: Estructura / Prioridad  →  Paso 2: Nombre IUPAC 2005', ANCHO / 2, y + 160);
        ctx.font = fuente(13, 600);
        ctx.fillStyle = '#9ef7c4';
        lineasPista.forEach((l, i) => ctx.fillText(l, ANCHO / 2, y + 184 + i * 18));
      } else if (j.dif.id === 'normal') {
        ctx.font = fuente(20, 800);
        ctx.fillStyle = '#ff8ad4';
        ctx.fillText(`${c.grupoPrincipal || 'Química Orgánica'}   ·   Desintegrador [4]`, ANCHO / 2, y + 136);
      } else {
        ctx.font = fuente(15, 700);
        ctx.fillStyle = '#ffb020';
        ctx.fillText('Modo PAU: identifica prioridad, localizadores y nombre IUPAC 2005', ANCHO / 2, y + 134);
      }
    } else if (j.dif.id === 'facil') {
      ctx.font = fuente(20, 800);
      ctx.fillStyle = '#5ad1ff';
      ctx.fillText(`Fórmula: ${formulaBonita(obj.formula)}   ·   ${ionesTexto(c)}`, ANCHO / 2, y + 132);
      ctx.font = fuente(14, 700);
      ctx.fillStyle = '#ffd23f';
      const pistaOrden = esCasas
        ? `Dispara a las compuertas en orden: ${secuenciaFormula(c)}`
        : `✨ Premio en orden (${secuenciaFormula(c)})`;
      ctx.fillText(pistaOrden, ANCHO / 2, y + 160);
      ctx.font = fuente(13, 600);
      ctx.fillStyle = '#9ef7c4';
      lineasPista.forEach((l, i) => ctx.fillText(l, ANCHO / 2, y + 184 + i * 18));
    } else if (j.dif.id === 'normal') {
      ctx.font = fuente(21, 800);
      ctx.fillStyle = '#5ad1ff';
      const txtMol = `${j.unidades} ${j.unidades === 1 ? 'molécula' : 'moléculas'}`;
      ctx.fillText(`Fórmula: ${formulaBonita(obj.formula)}   ·   ${txtMol}`, ANCHO / 2, y + 136);
    } else {
      ctx.font = fuente(15, 700);
      ctx.fillStyle = '#ffb020';
      ctx.fillText('Modo PAU: deduce la fórmula y los estados de oxidación', ANCHO / 2, y + 134);
    }

    // Barra de tiempo + aviso de salto
    const k = clamp(1 - tt / dur, 0, 1);
    ctx.fillStyle = 'rgba(90,209,255,0.18)';
    ctx.fillRect(x + 28, y + h - 22, w - 56, 4);
    ctx.fillStyle = borde;
    ctx.fillRect(x + 28, y + h - 22, (w - 56) * k, 4);

    if (!j.demo && tt > 0.35) {
      ctx.font = fuente(11, 800);
      ctx.fillStyle = '#8a9cc8';
      ctx.fillText('ESPACIO / ENTER para empezar ya', ANCHO / 2, y + h - 7);
    }
    ctx.restore();
  }

  // ── Tarjeta de compuesto ensamblado ──────────────────────
  dibujarTarjeta(ctx, L) {
    const tj = this.j.tarjeta;
    if (!tj) return;
    const c = tj.compuesto;
    const obj = objetivoDe(c);
    const filas = filasNombres(c);
    const w = 820;
    const h = 154 + filas.length * 36 + (c.nota ? 28 : 0) + (tj.enOrden ? 26 : 0) + 30;
    const x = (ANCHO - w) / 2;
    const cy = L.campoTop + (L.campoBottom - L.campoTop) / 2;
    const y = cy - h / 2;
    const tt = this.j.tEstado;
    const esc = 0.6 + 0.4 * easeOutBack(Math.min(1, tt / 0.35));

    ctx.save();
    ctx.translate(ANCHO / 2, cy);
    ctx.scale(esc, esc);
    ctx.translate(-ANCHO / 2, -cy);
    ctx.globalAlpha = Math.min(1, tt * 4);
    panel(ctx, x, y, w, h, { r: 18, fondo: 'rgba(8,14,34,0.95)', borde: '#5dff9b', grosor: 2.5, brillo: 22 });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    etiqueta(ctx, '¡Compuesto ensamblado!', ANCHO / 2, y + 30, '#5dff9b', 'center');
    ctx.font = fuente(58, 900);
    textoBrillante(ctx, formulaBonita(obj.formula), ANCHO / 2, y + 92, '#ffffff', 20);
    ctx.font = fuente(15, 700);
    ctx.fillStyle = '#ffb020';
    ctx.fillText(ionesTexto(c), ANCHO / 2, y + 118);

    // Filas de nomenclatura
    let fy = y + 158;
    for (const [et, valor, nota] of filas) {
      ctx.fillStyle = 'rgba(90,209,255,0.06)';
      ctx.fillRect(x + 24, fy - 24, w - 48, 32);
      ctx.textAlign = 'left';
      ctx.font = fuente(14, 700);
      ctx.fillStyle = '#8a9cc8';
      ctx.fillText(et, x + 40, fy - 3);
      ctx.textAlign = 'right';
      ajustar(ctx, valor, w - 360, 21, 800);
      ctx.fillStyle = nota ? '#9aa6c8' : '#ffffff';
      ctx.fillText(valor, x + w - 40 - (nota ? 92 : 0), fy - 2);
      if (nota) {
        ctx.font = fuente(11, 800);
        ctx.fillStyle = '#ff9b54';
        ctx.fillText(`(${nota})`, x + w - 40, fy - 3);
      }
      fy += 36;
    }
    if (c.nota) {
      ctx.textAlign = 'center';
      ctx.font = fuente(13, 600);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(`ℹ ${c.nota}`, ANCHO / 2, fy - 4);
      fy += 28;
    }

    // Recompensa
    ctx.textAlign = 'center';
    if (tj.enOrden) {
      ctx.font = fuente(15, 900);
      textoBrillante(ctx, '✨ ¡MOLÉCULA EN ORDEN! (+300 pts · bonus QuimiCoins)', ANCHO / 2, fy + 4, '#ffd23f', 10);
      fy += 24;
    }
    ctx.font = fuente(16, 800);
    ctx.fillStyle = '#ffd23f';
    const extra = tj.perfecta ? '  ·  ¡PERFECTO! (sin inestables ni daños)' : '';
    ctx.fillText(`+${tj.monedas} QuimiCoins${extra}`, ANCHO / 2, fy + 8);
    if (tt > 1.2 && !this.j.demo && Math.floor(tt * 2.5) % 2 === 0) {
      ctx.font = fuente(12, 800);
      ctx.fillStyle = '#8a9cc8';
      ctx.fillText('ESPACIO / ENTER para continuar', ANCHO / 2, y + h - 10);
    }
    ctx.restore();
  }

  dibujarBarraJefe(ctx, L) {
    const jf = this.j.jefe;
    if (!jf) return;
    const esFinal = Boolean(jf.perfil.esFinal);
    const acto = jf.actoActual;
    const w = esFinal ? 560 : 420;
    const h = esFinal ? 30 : 24;
    const x = (ANCHO - w) / 2;
    const y = L.campoTop + 10;
    ctx.save();
    panel(ctx, x, y, w, h, { r: 8, fondo: 'rgba(18,6,24,0.9)', borde: acto?.color || jf.perfil.color, grosor: 1.5 });
    ctx.fillStyle = 'rgba(255,59,92,0.18)';
    ctx.fillRect(x + 8, y + (esFinal ? 20 : 14), w - 16, 5);
    ctx.fillStyle = acto?.color || jf.perfil.color;
    ctx.fillRect(x + 8, y + (esFinal ? 20 : 14), (w - 16) * Math.max(0, jf.hp / jf.hpMax), 5);
    ctx.font = fuente(10.5, 900);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titulo = esFinal && acto ? `🏆 ${jf.perfil.nombre} · ${acto.titulo}` : `☠ ${jf.perfil.nombre.toUpperCase()} ${jf.perfil.rango}`;
    ctx.fillText(titulo, x + 10, y + (esFinal ? 11 : 8));
    ctx.textAlign = 'right';
    ctx.fillStyle = jf.tiempoRondaMax > 0 && jf.tiempoRonda <= 6 ? '#ff3b5c' : '#ffd23f';
    const der = jf.tiempoRondaMax > 0
      ? `⏱ ${jf.tiempoRonda.toFixed(1)}s  ·  ESCUDOS ${jf.hp}/${jf.hpMax}`
      : `ESCUDOS ${jf.hp}/${jf.hpMax}`;
    ctx.fillText(der, x + w - 10, y + (esFinal ? 11 : 8));
    ctx.restore();
  }

  dibujarBarraDestructor(ctx, L) {
    const d = this.j.vanguardia?.destructor;
    if (!d || !d.vivo) return;
    const w = 520;
    const h = 28;
    const x = (ANCHO - w) / 2;
    const y = L.campoTop + 10;
    const col = d.alertaNivel === 'CRÍTICA' ? '#ff3b5c' : (d.alertaNivel === 'MEDIA' ? '#ffb020' : '#5ad1ff');
    ctx.save();
    panel(ctx, x, y, w, h, { r: 8, fondo: 'rgba(18,10,28,0.9)', borde: col, grosor: 1.5 });
    ctx.fillStyle = 'rgba(255,59,92,0.18)';
    ctx.fillRect(x + 8, y + 18, w - 16, 5);
    ctx.fillStyle = col;
    ctx.fillRect(x + 8, y + 18, (w - 16) * Math.max(0, d.hp / d.hpMax), 5);
    ctx.font = fuente(10.5, 900);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⚔ DESTRUCTOR IMPERIAL · ALERTA ${d.alertaNivel}`, x + 10, y + 10);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`${d.fallos} fallos · Puntería ${Math.round(d.punteria * 100)}% · ${d.hp}/${d.hpMax}`, x + w - 10, y + 10);
    ctx.restore();
  }

  dibujarTarjetaVanguardia(ctx, L) {
    const vg = this.j.vanguardia;
    if (!vg) return;
    const P = vg.perfil;
    const w = 720;
    const h = 168;
    const x = (ANCHO - w) / 2;
    const cy = L.campoTop + (L.campoBottom - L.campoTop) * 0.56;
    const y = cy - h / 2;
    const cab = vg.destructor
      ? `⚠ GRAN VANGUARDIA + DESTRUCTOR IMPERIAL · ALERTA ${vg.destructor.alertaNivel}`
      : (vg.conEspecial
        ? '★ ALERTA DE RADAR · ESCUADRÓN + CRUCERO QUÍMICO ESPECIAL'
        : '🛸 ALERTA DE RADAR · ESCUADRÓN EXTRATERRESTRE');
    const sub = vg.destructor
      ? `Escolta de ${vg.naves.length} compuestos + Destructor (${vg.destructor.fallos} fallos acumulados)`
      : (vg.conEspecial
        ? `¡${vg.naves.length} naves-compuesto + Crucero Élite bloquean el paso!`
        : `¡${vg.naves.length} naves-compuesto bloquean el paso!`);
    ctx.save();
    panel(ctx, x, y, w, h, { r: 16, fondo: 'rgba(8,12,34,0.94)', borde: vg.destructor ? '#ff3b5c' : P.color, grosor: 2.5, brillo: 18 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    etiqueta(ctx, cab, ANCHO / 2, y + 32, vg.destructor ? '#ff3b5c' : P.color, 'center');
    ajustar(ctx, vg.destructor ? 'DESTRUCTOR IMPERIAL' : P.nombre.toUpperCase(), w - 60, 38, 900);
    textoBrillante(ctx, vg.destructor ? 'DESTRUCTOR IMPERIAL' : P.nombre.toUpperCase(), ANCHO / 2, y + 86, '#ffffff', 14);
    ctx.font = fuente(16, 700);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(sub, ANCHO / 2, y + 124);
    ctx.restore();
  }

  dibujarTarjetaJefe(ctx, L) {
    const jf = this.j.jefe;
    if (!jf) return;
    const P = jf.perfil;
    const w = 740;
    const h = 186;
    const x = (ANCHO - w) / 2;
    const cy = L.campoTop + (L.campoBottom - L.campoTop) * 0.56;
    const y = cy - h / 2;
    ctx.save();
    panel(ctx, x, y, w, h, { r: 18, fondo: 'rgba(20,6,22,0.95)', borde: P.color, grosor: 2.5, brillo: 24 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    etiqueta(ctx, P.esFinal ? `🏆 JEFE FINAL · LA PRUEBA PAU (${P.rango})` : `⚠ JEFE DE FASE · ${P.rango}`, ANCHO / 2, y + 32, P.esFinal ? '#ffd23f' : '#ff3b5c', 'center');
    ajustar(ctx, P.nombre.toUpperCase(), w - 60, 44, 900);
    textoBrillante(ctx, P.nombre.toUpperCase(), ANCHO / 2, y + 92, '#ffffff', 18);
    ctx.font = fuente(17, 700);
    ctx.fillStyle = '#ffb020';
    ctx.fillText(
      P.esFinal
        ? '3 Actos: Inorgánica → Orgánica → Asalto Relámpago Mixto'
        : `Dispara al nodo con la fórmula correcta para fracturar sus ${jf.hpMax} escudos`,
      ANCHO / 2, y + 132,
    );
    ctx.font = fuente(13, 700);
    ctx.fillStyle = '#8a9cc8';
    ctx.fillText(
      P.esFinal
        ? 'Usa todo tu arsenal y [F] Overdrive Super Saiyan God (los falsos liberan inestables)'
        : 'Los nodos falsos liberan átomos inestables',
      ANCHO / 2, y + 158,
    );
    ctx.restore();
  }

  dibujarDialogoJefe(ctx, L) {
    const jf = this.j.jefe;
    if (!jf) return;
    const P = jf.perfil;
    const w = 780;
    const h = 164;
    const x = (ANCHO - w) / 2;
    const y = L.campoBottom - h - 22;
    ctx.save();
    panel(ctx, x, y, w, h, { r: 16, fondo: 'rgba(22,6,24,0.95)', borde: P.color, grosor: 2.5, brillo: 22 });

    // Retrato del Némesis
    dibujarNemesis(ctx, x + 76, y + 82, { mutacion: P.mutacion, t: this.j.t, color: P.color, acento: P.acento, critico: true, escala: 0.78 });

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = fuente(13, 900);
    ctx.fillStyle = P.color;
    ctx.fillText(
      P.esFinal ? '🎓 EXAMEN PAU DESTRUIDO · VICTORIA FINAL' : `☠ TRANSMISIÓN ENEMIGA · ${P.nombre.toUpperCase()} ${P.rango}`,
      x + 148, y + 34,
    );

    ctx.font = fuente(17, 700);
    ctx.fillStyle = '#ffffff';
    const lineas = envolver(ctx, P.amenaza, w - 178).slice(0, 4);
    lineas.forEach((l, i) => ctx.fillText(l, x + 148, y + 66 + i * 24));

    if (!this.j.demo && this.j.tEstado > 1.0) {
      ctx.font = fuente(11, 800);
      ctx.fillStyle = '#ffd23f';
      ctx.textAlign = 'right';
      ctx.fillText('ESPACIO / ENTER para continuar', x + w - 18, y + h - 12);
    }
    ctx.restore();
  }
}
