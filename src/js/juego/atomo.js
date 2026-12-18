// Enemigo "átomo": recibe electrones, cambia de carga en tiempo real,
// se estabiliza al alcanzar su objetivo o se vuelve inestable si se pasa.
import { elemento, electronesVisibles, cargaTexto, signo, etiquetaEspecie, esGrupo, formulaBonita } from '../quimica/quimica.js';
import { TAU, lerp, rand, hexARgba, easeOutCubic, easeInOutCubic } from '../core/util.js';
import { fuente, ajustar } from '../ui/dibujo.js';

export class Atomo {
  /**
   * @param {object} o
   * @param {string} o.sym       símbolo químico
   * @param {number} o.objetivo  carga / n.o. que debe alcanzar
   * @param {{x:number,y:number}} o.slot  posición en la formación
   * @param {number} o.req       índice en la lista de iones requeridos (reactor)
   * @param {'ionico'|'covalente'} o.enlace
   */
  constructor({ juego, sym, objetivo, slot, req, enlace, retraso = 0, desdeCasa = false, qInicial = 0, origen = null }) {
    this.j = juego;
    this.sym = sym;
    this.e = elemento(sym);
    this.q = qInicial;
    this.objetivo = objetivo;
    this.slot = slot;
    this.req = req;
    this.enlace = enlace;
    this.desdeCasa = desdeCasa;
    this.esGrupo = esGrupo(sym);
    this.r = this.esGrupo ? 34 : 30;
    this.estado = 'entrando'; // entrando | formacion | inestable | estable | recogido | eliminado
    this.retraso = retraso;
    this.k = 0;
    this.t = 0;
    this.fase = Math.random() * TAU;
    this.giro = Math.random() * TAU;
    this.golpeT = 0;
    this.origen = origen || { x: slot.x + rand(-260, 260), y: -80 };
    this.x = this.origen.x;
    this.y = this.origen.y;
    this.vidaInestable = 0;
    this.vidaMax = 1;
    this.hp = 0;
    this.ultimoTic = 0;
  }

  get golpeable() {
    return this.estado === 'formacion' || this.estado === 'inestable';
  }

  get vivo() {
    return this.estado !== 'recogido' && this.estado !== 'eliminado';
  }

  posicionFormacion() {
    const F = this.j.formacion;
    const tt = this.j.t;
    const baseY = this.j.layout.campoTop + (this.slot.ry ?? (this.slot.y - this.j.layout.campoTop));
    return {
      x: this.slot.x + F.x + Math.sin(tt * 2 + this.fase) * 6,
      y: baseY + F.y + Math.cos(tt * 2.4 + this.fase) * 4,
    };
  }

  update(dt) {
    this.t += dt;
    this.golpeT = Math.max(0, this.golpeT - dt);
    this.giro += dt * (this.estado === 'inestable' ? 5 : 1.2);

    switch (this.estado) {
      case 'entrando': {
        if (this.retraso > 0) { this.retraso -= dt; return; }
        this.k = Math.min(1, this.k + dt / 0.9);
        const p = this.posicionFormacion();
        const e = easeOutCubic(this.k);
        this.x = lerp(this.origen.x, p.x, e);
        this.y = lerp(this.origen.y, p.y, e);
        if (this.k >= 1) this.estado = 'formacion';
        break;
      }
      case 'formacion': {
        const p = this.posicionFormacion();
        this.x = p.x;
        this.y = p.y;
        break;
      }
      case 'inestable': {
        const vel = this.j.dif.velEnemigos;
        this.y += 34 * vel * dt;
        this.x += Math.sin(this.t * 34) * 1.4;
        this.vidaInestable -= dt;
        const seg = Math.ceil(this.vidaInestable);
        if (seg !== this.ultimoTic && this.vidaInestable > 0) {
          this.ultimoTic = seg;
          this.j.sonar('tic', { urgente: this.vidaInestable < 1.5 });
        }
        if (this.vidaInestable <= 0) this.j.detonar(this);
        break;
      }
      case 'estable': {
        this.k = Math.min(1, this.k + dt / 0.75);
        const dest = this.j.hud.posReactor(this.req);
        const e = easeInOutCubic(this.k);
        // Trayectoria curva hacia el reactor
        this.x = lerp(this.desde.x, dest.x, e) + Math.sin(e * Math.PI) * this.curva;
        this.y = lerp(this.desde.y, dest.y, e);
        if (Math.random() < 0.6) this.j.fx.estela(this.x, this.y, '#5dff9b');
        if (this.k >= 1) {
          this.estado = 'recogido';
          this.j.recoger(this);
        }
        break;
      }
      default:
        break;
    }
  }

  volverseInestable(segundos) {
    this.estado = 'inestable';
    this.vidaInestable = segundos;
    this.vidaMax = segundos;
    this.hp = 3;
    this.ultimoTic = Math.ceil(segundos);
  }

  estabilizar() {
    this.estado = 'estable';
    this.k = 0;
    this.desde = { x: this.x, y: this.y };
    this.curva = rand(-120, 120);
  }

  dibujar(ctx, t, dif) {
    if (!this.vivo) return;
    if (this.estado === 'entrando' && this.retraso > 0) return;

    const r = this.r;
    const inestable = this.estado === 'inestable';
    const urgente = inestable && this.vidaInestable < 1.5;
    const parpadeo = inestable && Math.floor(t * (urgente ? 18 : 8)) % 2 === 0;
    const col = inestable ? (parpadeo ? '#ff2b4a' : '#ffb3c0') : this.e.color;
    const estable = this.estado === 'estable';
    let escala = 1 + this.golpeT * 1.4;
    if (estable) escala = lerp(1, 0.5, this.k);
    if (inestable) escala *= 1 + Math.sin(t * 30) * 0.04;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(escala, escala);

    // Halo
    const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2);
    halo.addColorStop(0, hexARgba(estable ? '#5dff9b' : col, 0.38));
    halo.addColorStop(1, hexARgba(col, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2, 0, TAU);
    ctx.fill();

    // Órbita con electrones de valencia
    const orb = r + 10;
    const { n, lleno } = electronesVisibles(this.sym, this.q);
    ctx.strokeStyle = hexARgba(lleno ? '#5dff9b' : col, 0.45);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, orb, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = lleno ? '#5dff9b' : '#ffffff';
    for (let i = 0; i < n; i++) {
      const a = this.giro + (i * TAU) / n;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * orb, Math.sin(a) * orb, 3.2, 0, TAU);
      ctx.fill();
    }

    // Núcleo
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, col);
    g.addColorStop(1, '#0b1030');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = estable ? '#5dff9b' : col;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (this.esGrupo) {
      ctx.strokeStyle = hexARgba('#39f08a', 0.55);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + this.giro * 0.4;
        const px = Math.cos(a) * (r + 4);
        const py = Math.sin(a) * (r + 4);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Símbolo o fórmula del grupo poliatómico
    const txtSym = this.esGrupo ? formulaBonita(this.sym) : this.sym;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ajustar(ctx, txtSym, r * 1.65, this.esGrupo ? 20 : (txtSym.length > 1 ? 23 : 27), 800, undefined, 11);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(5,8,22,0.75)';
    ctx.strokeText(txtSym, 0, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(txtSym, 0, 1);

    // Insignia de carga / n.º de oxidación
    if (this.q !== 0) {
      const txt = this.enlace === 'covalente' ? signo(this.q) : cargaTexto(this.q);
      const bx = r * 0.82;
      const by = -r * 0.82;
      ctx.font = fuente(13, 900);
      const w = Math.max(24, ctx.measureText(txt).width + 10);
      ctx.fillStyle = this.q > 0 ? '#ffb020' : '#33e1ff';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx - w / 2, by - 11, w, 22, 11) : ctx.rect(bx - w / 2, by - 11, w, 22);
      ctx.fill();
      ctx.fillStyle = '#0a0f24';
      ctx.fillText(txt, bx, by + 1);
    }

    // Estado inestable: anillo de peligro + cuenta atrás + vida
    if (inestable) {
      ctx.save();
      ctx.rotate(this.giro);
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#ff2b4a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 18, 0, TAU * (this.vidaInestable / this.vidaMax));
      ctx.stroke();
      ctx.restore();
      ctx.font = fuente(24, 900);
      ctx.fillStyle = urgente ? '#ff2b4a' : '#ffd0d6';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(5,8,22,0.85)';
      const seg = Math.max(0, this.vidaInestable).toFixed(1);
      ctx.strokeText(seg, 0, -r - 30);
      ctx.fillText(seg, 0, -r - 30);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < this.hp ? '#ff2b4a' : 'rgba(255,43,74,0.2)';
        ctx.fillRect(-16 + i * 12, r + 14, 9, 5);
      }
    } else if (dif.objetivoVisibleEnAtomo && this.estado === 'formacion') {
      // Modo Cadete: pista del ion objetivo bajo el átomo
      ctx.font = fuente(14, 800);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(5,8,22,0.8)';
      const pista = `→ ${etiquetaEspecie(this.sym, this.objetivo, this.enlace)}`;
      ctx.strokeText(pista, 0, r + 22);
      ctx.fillText(pista, 0, r + 22);
    }

    ctx.restore();
  }
}
