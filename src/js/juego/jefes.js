// ─────────────────────────────────────────────────────────────
//  Sistema de Jefe Némesis Evolutivo ("NÉMESIS CAOS")
//  Comienza como espejo oscuro de nuestra Nave Cadete y muta fase a fase
// ─────────────────────────────────────────────────────────────
import { ANCHO } from '../config.js';
import { formulaBonita, objetivoDe } from '../quimica/quimica.js';
import { TAU, hexARgba, barajar, rand } from '../core/util.js';
import { fuente, panel, ajustar, textoBrillante } from '../ui/dibujo.js';

export const PERFILES_JEFE = [
  {
    fase: 0, nombre: 'Sombra Cadete', rango: 'Mk.I', mutacion: 0, rondas: 3, patron: 'simple',
    color: '#ff3b5c', acento: '#ff4fd8',
    amenaza: '«¡Maldición, Cadete! Esto solo era mi chasis inicial... ¡En la Fase 1 asimilaré los HIDRUROS y volveré más rápido!»',
  },
  {
    fase: 1, nombre: 'Sombra Hidruro', rango: 'Mk.II', mutacion: 1, rondas: 3, patron: 'simple',
    color: '#4fe0b8', acento: '#ff3b5c',
    amenaza: '«¡Has roto mi casco protónico! ¡Forjaré un blindaje de ÓXIDOS y PERÓXIDOS en la Fase 2 para calcinarte!»',
  },
  {
    fase: 2, nombre: 'Forjador de Óxidos', rango: 'Mk.III', mutacion: 2, rondas: 3, patron: 'doble',
    color: '#ff6a4a', acento: '#ffd23f',
    amenaza: '«¡Argh! ¡Mis reactores arden, pero en la Fase 3 cristalizaré SALES BINARIAS y AMONIO contra ti!»',
  },
  {
    fase: 3, nombre: 'Corruptor Salino', rango: 'Mk.IV', mutacion: 3, rondas: 4, patron: 'doble',
    color: '#b46bff', acento: '#ff4fd8',
    amenaza: '«¡No cantéis victoria! ¡En la Fase 4 desplegaré escudos alcalinos de HIDRÓXIDOS M(OH)x!»',
  },
  {
    fase: 4, nombre: 'Matriz Alcalina', rango: 'Mk.V', mutacion: 4, rondas: 4, patron: 'abanico',
    color: '#2ed573', acento: '#33e1ff',
    amenaza: '«¡Mi matriz base cae... pero disolveré tu nave en la Fase 5 con ÁCIDOS OXOÁCIDOS!»',
  },
  {
    fase: 5, nombre: 'Leviatán Oxoácido', rango: 'Mk.VI', mutacion: 5, rondas: 4, patron: 'abanico',
    color: '#9dff6a', acento: '#ff3b5c',
    amenaza: '«¡Imposible! ¡Mutaré mis ácidos en OXISALES imperiales y te haré picadillo en la Fase 6!»',
  },
  {
    fase: 6, nombre: 'Emperador Oxisal', rango: 'Mk.VII', mutacion: 6, rondas: 5, patron: 'barrido',
    color: '#ffd23f', acento: '#ff4fd8',
    amenaza: '«¡Has quebrado mi corona cristalina! ¡En la Fase 7 regresaré con la furia de las SALES ÁCIDAS!»',
  },
  {
    fase: 7, nombre: 'Soberano Ácido', rango: 'Mk.VIII', mutacion: 7, rondas: 5, patron: 'barrido',
    color: '#ff3b5c', acento: '#ffb020',
    amenaza: '«¡Dominaste toda la Inorgánica... pero absorberé cadenas de CARBONO y mutaré en la Galaxia Orgánica!»',
  },
  // Perfiles preparados para Bloque II (Sprint 6)
  { fase: 8,  nombre: 'Depredador Alcano',   rango: 'Mk.IX',   mutacion: 7, rondas: 4, patron: 'abanico', color: '#8ac6ff', acento: '#ff3b5c', amenaza: '«¡Mis cadenas se rompen... pero volveré con dobles enlaces!»' },
  { fase: 9,  nombre: 'Hidra Insaturada',    rango: 'Mk.X',    mutacion: 7, rondas: 4, patron: 'abanico', color: '#ff4fd8', acento: '#5ad1ff', amenaza: '«¡Los alquinos no bastaron... cerraré un anillo aromático!»' },
  { fase: 10, nombre: 'Espectro Benceno',    rango: 'Mk.XI',   mutacion: 8, rondas: 5, patron: 'barrido', color: '#e07bff', acento: '#ffd23f', amenaza: '«¡Mi resonancia cae! ¡Asimilaré halógenos letales!»' },
  { fase: 11, nombre: 'Viper Halógeno',      rango: 'Mk.XII',  mutacion: 8, rondas: 5, patron: 'barrido', color: '#39f08a', acento: '#ff3b5c', amenaza: '«¡Volveré oxidado en alcoholes y éteres!»' },
  { fase: 12, nombre: 'Quimera Hidroxilo',   rango: 'Mk.XIII', mutacion: 8, rondas: 5, patron: 'barrido', color: '#2ed573', acento: '#33e1ff', amenaza: '«¡Carbonilos de alta energía me esperan en la siguiente fase!»' },
  { fase: 13, nombre: 'Titán Carbonilo',     rango: 'Mk.XIV',  mutacion: 8, rondas: 5, patron: 'barrido', color: '#ffb020', acento: '#ff3b5c', amenaza: '«¡Aún queda la fuerza de los ácidos carboxílicos!»' },
  { fase: 14, nombre: 'Archiduque Carboxilo',rango: 'Mk.XV',   mutacion: 8, rondas: 5, patron: 'barrido', color: '#ff6bd6', acento: '#ffd23f', amenaza: '«¡Me fusionaré con todos los grupos nitrogenados!»' },
  { fase: 15, nombre: 'Némesis Polifuncional',rango: 'Mk.XVI', mutacion: 9, rondas: 5, patron: 'barrido', color: '#ff3b5c', acento: '#ffd23f', amenaza: '«¡Nos veremos en la prueba definitiva: EL EXAMEN PAU!»' },
  // Fase 16: Boss Final PAU Andalucía
  {
    fase: 16, nombre: 'EL EXAMEN PAU', rango: 'ANDALUCÍA', mutacion: 10, rondas: 9, patron: 'pau', esFinal: true,
    color: '#ffd23f', acento: '#ff3b5c',
    amenaza: '«¡IMPOSIBLE! ¡Dominaste Inorgánica, Orgánica y Polifuncionales bajo presión... EL EXAMEN PAU HA SIDO DESTRUIDO! ¡Enhorabuena, Graduado IUPAC!»',
  },
];

export function perfilJefe(faseId) {
  return PERFILES_JEFE[faseId] || PERFILES_JEFE[0];
}

/** Dibuja el chasis evolutivo del Némesis (espejo oscuro de nuestra nave que muta por fase). */
export function dibujarNemesis(ctx, x, y, { mutacion = 0, t = 0, color = '#ff3b5c', acento = '#ff4fd8', golpeT = 0, critico = false, escala = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(escala, escala);
  if (critico) ctx.rotate(Math.sin(t * 28) * 0.08);

  const borde = golpeT > 0 ? '#ffffff' : color;
  const pulso = 0.8 + 0.2 * Math.sin(t * 7);

  // Aura oscura del Jefe
  const auraR = 48 + mutacion * 4;
  const gA = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR);
  gA.addColorStop(0, hexARgba(acento, 0.25 * pulso));
  gA.addColorStop(1, hexARgba(color, 0));
  ctx.fillStyle = gA;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, TAU);
  ctx.fill();

  // Mutación 10 (Boss Final PAU): Anillo octogonal dorado contrarrotatorio
  if (mutacion >= 10) {
    ctx.save();
    ctx.rotate(t * 0.9);
    ctx.strokeStyle = hexARgba('#ffd23f', 0.6 + 0.3 * pulso);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const px = Math.cos(a) * 66;
      const py = Math.sin(a) * 66;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Mutación 4+: Escudo hexagonal oscuro giratorio
  if (mutacion >= 4) {
    ctx.save();
    ctx.rotate(-t * 0.7);
    ctx.strokeStyle = hexARgba(acento, 0.42);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      const px = Math.cos(a) * 52;
      const py = Math.sin(a) * 52;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Mutación 6+: Corona energética superior
  if (mutacion >= 6) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, -24);
    ctx.lineTo(-14, -38);
    ctx.lineTo(0, -28);
    ctx.lineTo(14, -38);
    ctx.lineTo(24, -24);
    ctx.stroke();
  }

  // Propulsores superiores (apuntando hacia arriba, nave mirando abajo)
  ctx.fillStyle = hexARgba(acento, 0.8);
  const fl = 14 + Math.sin(t * 40) * 5;
  ctx.beginPath();
  ctx.moveTo(-8, -22);
  ctx.lineTo(0, -22 - fl);
  ctx.lineTo(8, -22);
  ctx.closePath();
  ctx.fill();

  if (mutacion >= 2) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 26 - 4, -18);
      ctx.lineTo(s * 26, -18 - fl * 0.8);
      ctx.lineTo(s * 26 + 4, -18);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Alas (en mutación 0 es espejo directo de Nave Cadete; luego se ensanchan con puntas dentadas)
  const envergadura = 36 + Math.min(26, mutacion * 4);
  ctx.fillStyle = '#180c24';
  ctx.strokeStyle = borde;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = borde;
  ctx.shadowBlur = 12;

  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 8, 6);
    ctx.lineTo(s * envergadura, -12);
    if (mutacion >= 1) ctx.lineTo(s * (envergadura - 5), 4);
    if (mutacion >= 3) ctx.lineTo(s * (envergadura + 4), 16);
    ctx.lineTo(s * 22, -20);
    ctx.lineTo(s * 10, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mutación 2+: cañones laterales de plasma
    if (mutacion >= 2) {
      ctx.fillStyle = '#2a1030';
      ctx.fillRect(s * 24 - 3, -4, 6, 22);
      ctx.strokeRect(s * 24 - 3, -4, 6, 22);
      ctx.fillStyle = '#180c24';
    }
  }

  // Fuselaje central apuntando hacia abajo (espejo de nuestra nave)
  ctx.fillStyle = '#14081e';
  ctx.beginPath();
  ctx.moveTo(0, 38);
  ctx.bezierCurveTo(11, 24, 13, 0, 10, -20);
  ctx.lineTo(-10, -20);
  ctx.bezierCurveTo(-13, 0, -11, 24, 0, 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Cabina / núcleo amenazante
  const gC = ctx.createRadialGradient(0, 10, 1, 0, 10, 10);
  gC.addColorStop(0, '#ffffff');
  gC.addColorStop(0.4, borde);
  gC.addColorStop(1, hexARgba(borde, 0.2));
  ctx.fillStyle = gC;
  ctx.beginPath();
  ctx.ellipse(0, 10, mutacion >= 3 ? 6.5 : 5, 11, 0, 0, TAU);
  ctx.fill();

  // Mutación 5+: arcos de plasma eléctricos
  if (mutacion >= 5) {
    ctx.strokeStyle = hexARgba('#ffd23f', 0.75);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < (mutacion >= 10 ? 6 : 3); i++) {
      const a = t * 6 + (i * TAU) / (mutacion >= 10 ? 6 : 3);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a + 0.3) * (mutacion >= 10 ? 44 : 34), Math.sin(a + 0.3) * (mutacion >= 10 ? 44 : 34));
      ctx.stroke();
    }
  }

  if (mutacion >= 10) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fuente(10, 900);
    ctx.fillStyle = '#0a0818';
    ctx.fillText('PAU', 0, 10);
  }

  ctx.restore();
}

export class JefeNemesis {
  constructor({ juego, fase }) {
    this.j = juego;
    this.fase = fase;
    this.perfil = perfilJefe(fase.id);
    this.t = 0;
    this.x = ANCHO / 2;
    this.ry = 100;
    this.hpMax = this.perfil.rondas;
    this.hp = this.hpMax;
    this.golpeT = 0;
    this.cdRonda = 0;
    this.cdDisparo = 1.6;
    this.usados = new Set();
    this.nodos = [];
    this.reto = null;
    this.tiempoRonda = 0;
    this.tiempoRondaMax = 0;
    this.prepararRonda();
  }

  get y() {
    return this.j.layout.campoTop + this.ry;
  }

  get actoActual() {
    if (!this.perfil.esFinal) return null;
    if (this.hp > 6) return { num: 1, titulo: 'ACTO I · INORGÁNICA', color: '#5ad1ff' };
    if (this.hp > 3) return { num: 2, titulo: 'ACTO II · ORGÁNICA', color: '#ff52b8' };
    return { num: 3, titulo: 'ACTO III · ASALTO RELÁMPAGO MIXTO', color: '#ff3b5c' };
  }

  prepararRonda() {
    const base = this.fase.compuestos || [];
    let lista = base;
    if (this.perfil.esFinal) {
      const acto = this.actoActual?.num || 1;
      if (acto === 1) lista = base.filter((c) => c.tipo !== 'organico');
      else if (acto === 2) lista = base.filter((c) => c.tipo === 'organico');
      if (!lista.length) lista = base;
      if (acto === 3) {
        const dId = this.j.dif.id;
        this.tiempoRondaMax = dId === 'facil' ? 22 : (dId === 'normal' ? 16 : 12);
        this.tiempoRonda = this.tiempoRondaMax;
      } else {
        this.tiempoRondaMax = 0;
        this.tiempoRonda = 0;
      }
    }
    const disponibles = lista.filter((c) => !this.usados.has(c.id));
    const pool = disponibles.length ? disponibles : lista;
    const c = pool[Math.floor(Math.random() * pool.length)];
    if (c) this.usados.add(c.id);

    const obj = objetivoDe(c);
    const correcta = formulaBonita(obj.formula);
    this.reto = {
      compuesto: c,
      nombreObjetivo: obj.nombre,
      formulaCorrecta: correcta,
      pista: c.pista || '',
    };

    const numNodos = this.j.dif.id === 'facil' ? 3 : 4;
    const falsas = new Set();
    const otros = barajar([...lista]);
    for (const o of otros) {
      if (falsas.size >= numNodos - 1) break;
      const f = formulaBonita(objetivoDe(o).formula);
      if (f && f !== correcta) falsas.add(f);
    }

    const opciones = barajar([
      { formula: correcta, correcta: true },
      ...[...falsas].map((formula) => ({ formula, correcta: false })),
    ]);

    this.nodos = opciones.map((op, i) => ({
      ...op,
      idx: i,
      x: 0,
      y: 0,
      w: 112,
      h: 40,
      flashT: 0,
      flashColor: '#ffffff',
    }));
    this.actualizarNodos();
  }

  actualizarNodos() {
    const n = this.nodos.length;
    const anchoExtra = this.perfil.esFinal || this.nodos.some((nd) => nd.formula.length > 10);
    const gap = anchoExtra ? 12 : 14;
    const w = anchoExtra ? 138 : 112;
    const totalW = n * w + Math.max(0, n - 1) * gap;
    const x0 = this.x - totalW / 2;
    const ny = this.y + (this.perfil.esFinal ? 74 : 62);
    this.nodos.forEach((nd, i) => {
      nd.w = w;
      nd.h = 40;
      nd.x = x0 + i * (w + gap);
      nd.y = ny;
      nd.cx = nd.x + w / 2;
      nd.cy = nd.y + nd.h / 2;
    });
  }

  nodoCorrecto() {
    return this.nodos.find((n) => n.correcta) || this.nodos[0];
  }

  update(dt) {
    this.t += dt;
    this.golpeT = Math.max(0, this.golpeT - dt);
    this.cdRonda = Math.max(0, this.cdRonda - dt);
    for (const nd of this.nodos) nd.flashT = Math.max(0, nd.flashT - dt);

    const vel = this.j.dif.velEnemigos;
    if (this.j.estadoOleada === 'jefe') {
      const amp = 260;
      this.x = ANCHO / 2 + Math.sin(this.t * (0.85 + this.perfil.mutacion * 0.06) * vel) * amp;
      this.ry = 98 + Math.cos(this.t * 1.9) * 10;
      this.dispararPatron(dt, vel);
      if (this.perfil.esFinal && this.actoActual?.num === 3 && this.tiempoRondaMax > 0) {
        this.tiempoRonda -= dt;
        if (this.tiempoRonda <= 0) {
          this.tiempoRonda = this.tiempoRondaMax;
          this.j.hud?.mostrarAviso('⏱ ¡TIEMPO AGOTADO EN EL ASALTO! ¡Rápido!', '#ff3b5c');
          for (const vx of [-140, -55, 55, 140]) {
            this.j.balasEnemigas.push({ x: this.x, y: this.y + 40, vx, vy: 280 * vel, t: 0 });
          }
          if (!this.j.demo) this.j.danarJugador();
        }
      }
    } else if (this.j.estadoOleada === 'jefe_huida') {
      if (Math.random() < 0.45) {
        this.j.fx.chispas(this.x + rand(-40, 40), this.y + rand(-25, 25), this.perfil.color, 4);
      }
    }
    this.actualizarNodos();
  }

  dispararPatron(dt, vel) {
    this.cdDisparo -= dt * vel;
    if (this.cdDisparo > 0) return;

    const p = this.j.jugador;
    const vy = 260 * vel;
    const pat = this.perfil.patron;
    const sx = this.x;
    const sy = this.y + 38;

    if (pat === 'simple') {
      this.cdDisparo = 1.45;
      const tV = Math.max(0.4, (p.y - sy) / vy);
      const vx = Math.max(-140, Math.min(140, ((p.x - sx) / tV) * 0.65));
      this.j.balasEnemigas.push({ x: sx, y: sy, vx, vy, t: 0 });
    } else if (pat === 'doble') {
      this.cdDisparo = 1.35;
      for (const s of [-28, 28]) {
        this.j.balasEnemigas.push({ x: sx + s, y: sy - 10, vx: s * 1.4, vy, t: 0 });
      }
    } else if (pat === 'abanico') {
      this.cdDisparo = 1.4;
      for (const vx of [-110, 0, 110]) {
        this.j.balasEnemigas.push({ x: sx, y: sy, vx, vy, t: 0 });
      }
    } else if (pat === 'pau') {
      const acto = this.actoActual?.num || 1;
      if (acto === 1) {
        this.cdDisparo = 1.3;
        for (const vx of [-110, 0, 110]) this.j.balasEnemigas.push({ x: sx, y: sy, vx, vy, t: 0 });
      } else if (acto === 2) {
        this.cdDisparo = 1.15;
        const tV = Math.max(0.4, (p.y - sy) / vy);
        const vxDir = Math.max(-150, Math.min(150, (p.x - sx) / tV));
        for (const off of [-75, 0, 75]) this.j.balasEnemigas.push({ x: sx, y: sy, vx: vxDir + off, vy: vy * 1.05, t: 0 });
      } else {
        this.cdDisparo = 0.95;
        for (const vx of [-150, -75, 0, 75, 150]) this.j.balasEnemigas.push({ x: sx, y: sy, vx, vy: vy * 1.1, t: 0 });
      }
    } else {
      this.cdDisparo = 1.25;
      const tV = Math.max(0.4, (p.y - sy) / vy);
      const vxDir = Math.max(-150, Math.min(150, (p.x - sx) / tV));
      for (const off of [-70, 0, 70]) {
        this.j.balasEnemigas.push({ x: sx, y: sy, vx: vxDir + off, vy: vy * 1.05, t: 0 });
      }
    }
    this.j.fx.chispas(sx, sy, this.perfil.acento, 5);
  }

  colisionBala(b) {
    if (this.cdRonda > 0) return null;
    this.actualizarNodos();
    for (const nd of this.nodos) {
      if (b.x >= nd.x - 6 && b.x <= nd.x + nd.w + 6 && b.y >= nd.y - 6 && b.y <= nd.y + nd.h + 8) {
        return nd;
      }
    }
    return null;
  }

  dibujar(ctx, t) {
    this.actualizarNodos();
    const critico = this.j.estadoOleada === 'jefe_huida';
    const P = this.perfil;

    ctx.save();
    // Líneas de energía desde el Jefe hasta sus nodos-escudo
    if (!critico) {
      ctx.strokeStyle = hexARgba(P.color, 0.35);
      ctx.lineWidth = 1.5;
      for (const nd of this.nodos) {
        ctx.beginPath();
        ctx.moveTo(this.x, this.y + 24);
        ctx.lineTo(nd.cx, nd.y);
        ctx.stroke();
      }
    }

    dibujarNemesis(ctx, this.x, this.y, {
      mutacion: P.mutacion,
      t,
      color: P.color,
      acento: P.acento,
      golpeT: this.golpeT,
      critico,
    });

    if (!critico) {
      for (const nd of this.nodos) {
        const borde = nd.flashT > 0 ? nd.flashColor : hexARgba(P.color, 0.8);
        const fondo = nd.flashT > 0 ? hexARgba(nd.flashColor, 0.3) : 'rgba(12,16,42,0.92)';
        panel(ctx, nd.x, nd.y, nd.w, nd.h, { r: 9, fondo, borde, grosor: 2 });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ajustar(ctx, nd.formula, nd.w - 14, 17, 900, undefined, 11);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(nd.formula, nd.cx, nd.cy + 1);
      }
    }
    ctx.restore();
  }
}
