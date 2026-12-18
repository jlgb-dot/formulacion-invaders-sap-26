// ─────────────────────────────────────────────────────────────
//  Escuadrón de Mini-Naves Extraterrestres (Compuestos Legibles)
//   · Progresión suave (+1 por oleada, tope 6) + Crucero Especial cada 5
//   · Al estallar muestra el nombre progenitor / principal
//   · Escolta del Destructor Imperial antes del Jefe (escala con fallos)
// ─────────────────────────────────────────────────────────────
import { ANCHO } from '../config.js';
import { formulaBonita, objetivoDe, capitalizar } from '../quimica/quimica.js';
import { TAU, hexARgba, rand } from '../core/util.js';
import { fuente, ajustar, rectRedondeado, panel } from '../ui/dibujo.js';

export const PERFILES_VANGUARDIA = [
  { nombre: 'Sondas Alienígenas',        forma: 'platillo',  patron: 'seno',    cantidad: 4, hp: 2, color: '#5ad1ff', acento: '#b06bff' },
  { nombre: 'Cazas Protón',              forma: 'caza',      patron: 'uve',     cantidad: 5, hp: 2, color: '#4fe0b8', acento: '#e8f0ff' },
  { nombre: 'Drones Pirómanos',          forma: 'dron',      patron: 'barrido', cantidad: 5, hp: 2, color: '#ff4d5e', acento: '#ffb020' },
  { nombre: 'Interceptores Salinos',     forma: 'prisma',    patron: 'seno',    cantidad: 5, hp: 2, color: '#b46bff', acento: '#5ad1ff' },
  { nombre: 'Cápsulas Alcalinas',        forma: 'capsula',   patron: 'uve',     cantidad: 6, hp: 2, color: '#2ed573', acento: '#84ffbe' },
  { nombre: 'Avispas Ácidas',            forma: 'avispa',    patron: 'arco',    cantidad: 6, hp: 3, color: '#9dff6a', acento: '#ffe14d' },
  { nombre: 'Centinelas de Oxisal',      forma: 'centinela', patron: 'barrido', cantidad: 6, hp: 3, color: '#ffd23f', acento: '#b06bff' },
  { nombre: 'Escolta Híbrida de Élite',  forma: 'elite',     patron: 'cruzado', cantidad: 6, hp: 3, color: '#ffb020', acento: '#5ad1ff' },
  // Fases 8–15 (Bloque II Orgánica)
  { nombre: 'Sondas Alcano',             forma: 'platillo',  patron: 'seno',    cantidad: 5, hp: 2, color: '#8ac6ff', acento: '#5ad1ff' },
  { nombre: 'Cazas Insaturados',         forma: 'caza',      patron: 'uve',     cantidad: 6, hp: 3, color: '#ff4fd8', acento: '#5ad1ff' },
  { nombre: 'Anillos Centinela',         forma: 'capsula',   patron: 'arco',    cantidad: 6, hp: 3, color: '#e07bff', acento: '#ffd23f' },
  { nombre: 'Drones Halógenos',          forma: 'dron',      patron: 'barrido', cantidad: 6, hp: 3, color: '#39f08a', acento: '#b46bff' },
  { nombre: 'Espectros Hidroxilo',       forma: 'prisma',    patron: 'seno',    cantidad: 6, hp: 3, color: '#2ed573', acento: '#33e1ff' },
  { nombre: 'Avispas Carbonilo',         forma: 'avispa',    patron: 'arco',    cantidad: 6, hp: 3, color: '#ffb020', acento: '#ff4d5e' },
  { nombre: 'Guardianes Éster',          forma: 'centinela', patron: 'barrido', cantidad: 6, hp: 4, color: '#ff6bd6', acento: '#ffd23f' },
  { nombre: 'Guardia Polifuncional',     forma: 'elite',     patron: 'cruzado', cantidad: 6, hp: 4, color: '#5ad1ff', acento: '#ff3b5c' },
  // Fase 16: Vanguardia del Jefe Final PAU
  { nombre: 'Tribunal de Acceso PAU',    forma: 'elite',     patron: 'cruzado', cantidad: 7, hp: 4, color: '#ffd23f', acento: '#ff3b5c' },
];

export function perfilVanguardia(faseId) {
  return PERFILES_VANGUARDIA[faseId] || PERFILES_VANGUARDIA[0];
}

export class DestructorImperial {
  constructor({ juego, fase }) {
    this.j = juego;
    this.fase = fase;
    const dif = juego.dif;
    this.fallos = (juego.stats?.inestables || 0) + (juego.stats?.explosiones || 0) * 2;
    const difMult = dif.id === 'facil' ? 0.7 : (dif.id === 'dificil' ? 1.35 : 1.0);
    const multPun = dif.id === 'facil' ? 0.78 : (dif.id === 'dificil' ? 1.15 : 1.0);

    this.hpMax = Math.max(8, Math.round((12 + Math.min(18, this.fallos * 2)) * difMult));
    this.hp = this.hpMax;
    this.punteria = Math.min(0.95, Math.max(0.28, (0.35 + Math.min(0.55, this.fallos * 0.08)) * multPun));
    this.cadencia = Math.max(0.55, (1.55 - Math.min(0.75, this.fallos * 0.09)) / difMult);
    this.alertaNivel = this.fallos >= 6 ? 'CRÍTICA' : (this.fallos >= 3 ? 'MEDIA' : 'BAJA');

    this.x = ANCHO / 2;
    this.ry = -110;
    this.y = 0;
    this.w = 236;
    this.h = 72;
    this.vivo = true;
    this.golpeT = 0;
    this.cd = 1.25;
    this.t = 0;
  }

  update(dt, kEntrada) {
    if (!this.vivo) return;
    this.t += dt;
    this.golpeT = Math.max(0, this.golpeT - dt);
    const L = this.j.layout;
    const vel = this.j.dif.velEnemigos;

    const ryObj = 78 + Math.sin(this.t * 1.4) * 5;
    this.ry = -90 + (ryObj + 90) * kEntrada;
    this.x = ANCHO / 2 + Math.sin(this.t * 0.72 * vel) * 290;
    this.y = L.campoTop + this.ry;

    if (this.j.estadoOleada === 'vanguardia') {
      this.cd -= dt * vel;
      if (this.cd <= 0) {
        this.cd = this.cadencia;
        const p = this.j.jugador;
        const vy = (275 + this.fallos * 7) * vel;
        const sy = this.y + 34;
        const tV = Math.max(0.35, (p.y - sy) / vy);
        const objX = p.x + (p.vx || 0) * tV * this.punteria;
        const vx = Math.max(-210, Math.min(210, ((objX - this.x) / tV) * (0.45 + 0.55 * this.punteria)));

        this.j.balasEnemigas.push({ x: this.x, y: sy, vx, vy, t: 0 });
        if (this.fallos >= 3 || this.j.dif.id === 'dificil') {
          for (const s of [-56, 56]) {
            this.j.balasEnemigas.push({ x: this.x + s, y: sy - 8, vx: vx + s * 0.65, vy: vy * 0.96, t: 0 });
          }
        }
        this.j.fx.chispas(this.x, sy, '#ff3b5c', 6);
      }
    }
  }

  colisionBala(b) {
    if (!this.vivo) return false;
    if (Math.abs(b.x - this.x) < 112 && Math.abs(b.y - this.y) < 36) {
      this.hp--;
      this.golpeT = 0.14;
      this.j.fx.chispas(b.x, b.y, '#ffd23f', 7);
      if (this.hp <= 0) {
        this.vivo = false;
        const pts = Math.round(600 * this.j.multiplicadorPuntos);
        const coins = Math.round(15 * this.j.dif.multMonedas);
        this.j.puntos += pts;
        this.j.monedasGanadas += coins;
        this.j.stats.vanguardiaDerribadas = (this.j.stats.vanguardiaDerribadas || 0) + 1;
        if (!this.j.demo) this.j.almacen.sumarMonedas(coins);
        if (this.j.jugador.nivel >= 4 && this.j.jugador.overdrive <= 0) {
          this.j.jugador.overdriveCarga = Math.min(1, this.j.jugador.overdriveCarga + 0.35);
        }
        this.j.fx.estallido(this.x, this.y, '#ff3b5c', 52, 420, 0.85, 3.8);
        this.j.fx.estallido(this.x, this.y, '#ffd23f', 28, 300, 0.7, 3);
        this.j.fx.estallidoNombre(this.x, this.y, 'DESTRUCTOR IMPERIAL CAÍDO', '#ff3b5c', `+${pts} pts · +${coins}Q`);
        this.j.fx.temblor(11, 0.38);
        this.j.fx.flash('#ff3b5c', 0.16);
        this.j.sonar('destructor_caido');
      } else {
        this.j.sonar('impacto');
      }
      return true;
    }
    return false;
  }

  dibujar(ctx, t) {
    if (!this.vivo) return;
    const borde = this.golpeT > 0 ? '#ffffff' : (this.alertaNivel === 'CRÍTICA' ? '#ff3b5c' : '#ff6b81');
    const pulso = 0.75 + 0.25 * Math.sin(t * 7);

    ctx.save();
    ctx.translate(this.x, this.y);
    const esc = 1 + this.golpeT * 0.25;
    ctx.scale(esc, esc);

    // Motores dorsales
    const llama = 12 + Math.sin(t * 36) * 4;
    ctx.fillStyle = hexARgba('#5ad1ff', 0.85);
    for (const ex of [-44, 0, 44]) {
      ctx.beginPath();
      ctx.moveTo(ex - 9, -28);
      ctx.lineTo(ex, -28 - llama);
      ctx.lineTo(ex + 9, -28);
      ctx.closePath();
      ctx.fill();
    }

    // Casco triangular en cuña tipo Destructor Imperial (apuntando hacia abajo)
    ctx.fillStyle = '#141932';
    ctx.strokeStyle = borde;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = borde;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(116, -22);
    ctx.lineTo(74, -30);
    ctx.lineTo(-74, -30);
    ctx.lineTo(-116, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Placas internas de blindaje y líneas turbo-láser
    ctx.strokeStyle = hexARgba('#8a9cc8', 0.42);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.lineTo(0, -28);
    ctx.moveTo(-64, -22);
    ctx.lineTo(-18, 12);
    ctx.moveTo(64, -22);
    ctx.lineTo(18, 12);
    ctx.stroke();

    // Puente elevado con dos domos deflectores
    ctx.fillStyle = '#1f264a';
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 1.5;
    rectRedondeado(ctx, -34, -24, 68, 16, 4);
    ctx.fill();
    ctx.stroke();
    for (const dx of [-18, 18]) {
      ctx.fillStyle = hexARgba('#ff3b5c', pulso);
      ctx.beginPath();
      ctx.arc(dx, -24, 5, 0, TAU);
      ctx.fill();
    }

    // Cápsula de insignia imperial
    panel(ctx, -64, -3, 128, 22, { r: 7, fondo: 'rgba(12,6,22,0.94)', borde: '#ffd23f', grosor: 1.5 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fuente(10, 900);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`DESTRUCTOR · ${this.alertaNivel}`, 0, 8);
    ctx.restore();
  }
}

export class EscuadronVanguardia {
  constructor({ juego, fase, cantidad = null, conEspecial = false, conDestructor = false, compuestosBase = null }) {
    this.j = juego;
    this.fase = fase;
    this.perfil = perfilVanguardia(fase.id);
    this.t = 0;
    this.conEspecial = conEspecial;
    this.destructor = conDestructor ? new DestructorImperial({ juego, fase }) : null;

    const n = cantidad ?? this.perfil.cantidad;
    const compList = compuestosBase?.length ? compuestosBase : (fase.compuestos || []);
    const sepX = Math.min(176, (ANCHO - 220) / Math.max(1, n - 1));
    const x0 = n === 1 ? ANCHO / 2 : ANCHO / 2 - ((n - 1) * sepX) / 2;
    const baseHp = this.perfil.hp + (juego.dif.id === 'dificil' ? 1 : 0);

    const crearNave = (comp, i, total, especial = false) => {
      const insignia = comp ? formulaBonita(comp.formula) : 'IUPAC';
      const nombreEstallido = comp
        ? capitalizar(comp.nombres?.progenitor || objetivoDe(comp).nombre)
        : 'Vanguardia';
      const capW = Math.max(58, Math.min(144, insignia.length * 9.5 + 22));
      const bx = especial ? ANCHO / 2 : (total === 1 ? ANCHO / 2 : x0 + i * sepX);
      let baseRy = especial
        ? (conDestructor ? 142 : 52)
        : (this.perfil.patron === 'uve'
          ? 64 + Math.abs(i - (total - 1) / 2) * 34
          : 68 + (i % 2) * 44);
      if (!especial && conDestructor) baseRy += 62;
      const hpMax = especial ? baseHp * 2 : baseHp;

      return {
        idx: i,
        especial,
        baseX: bx,
        baseRy,
        x: bx,
        ry: -80,
        y: 0,
        r: Math.max(especial ? 34 : 26, capW * 0.44),
        capW,
        hpMax,
        hp: hpMax,
        vivo: true,
        golpeT: 0,
        comp,
        insignia,
        nombreEstallido,
        cd: rand(0.9, 2.2),
      };
    };

    this.naves = Array.from({ length: n }, (_, i) => {
      const comp = compList[i % Math.max(1, compList.length)];
      return crearNave(comp, i, n, false);
    });

    if (conEspecial) {
      const compEsp = compList[n % Math.max(1, compList.length)] || compList[0];
      this.naves.push(crearNave(compEsp, n, n, true));
    }
  }

  get vivas() {
    return this.naves.filter((n) => n.vivo);
  }

  get restantesTotal() {
    return this.vivas.length + (this.destructor?.vivo ? 1 : 0);
  }

  get derrotado() {
    return this.naves.every((n) => !n.vivo) && (!this.destructor || !this.destructor.vivo);
  }

  primeraViva(refX = ANCHO / 2) {
    const lista = [...this.vivas];
    if (this.destructor?.vivo) {
      lista.push({ x: this.destructor.x, y: this.destructor.y, r: 42 });
    }
    if (!lista.length) return null;
    return lista.sort((a, b) => Math.abs(a.x - refX) - Math.abs(b.x - refX))[0];
  }

  update(dt) {
    this.t += dt;
    const L = this.j.layout;
    const vel = this.j.dif.velEnemigos;
    const kEntrada = Math.min(1, this.t / 0.75);
    const pat = this.perfil.patron;

    this.destructor?.update(dt, kEntrada);

    for (const n of this.naves) {
      if (!n.vivo) continue;
      n.golpeT = Math.max(0, n.golpeT - dt);

      let dx = 0;
      let dy = 0;
      if (n.especial) {
        dx = Math.sin(this.t * 1.9 * vel) * 210;
        dy = Math.cos(this.t * 2.4 * vel) * 14;
      } else if (pat === 'seno') {
        dx = Math.sin(this.t * 2.1 * vel + n.idx * 0.8) * 55;
        dy = Math.cos(this.t * 2.6 * vel + n.idx * 0.9) * 18;
      } else if (pat === 'uve') {
        dx = Math.sin(this.t * 1.7 * vel) * 110;
        dy = Math.sin(this.t * 3.1 * vel + n.idx) * 12;
      } else if (pat === 'barrido') {
        dx = Math.sin(this.t * 2.3 * vel + (n.idx % 2) * Math.PI) * 95;
        dy = Math.sin(this.t * 1.5 * vel + n.idx) * 18;
      } else if (pat === 'arco') {
        dx = Math.sin(this.t * 2.4 * vel + n.idx * 1.1) * 75;
        dy = Math.max(0, Math.sin(this.t * 1.9 * vel + n.idx * 0.7)) * 50;
      } else {
        dx = Math.sin(this.t * 2.5 * vel + n.idx * 1.2) * 110;
        dy = Math.cos(this.t * 2.2 * vel + n.idx * 0.8) * 30;
      }

      n.x = Math.max(70, Math.min(ANCHO - 70, n.baseX + dx));
      const objetivoRy = n.baseRy + dy;
      n.ry = -60 + (objetivoRy + 60) * kEntrada;
      n.y = L.campoTop + n.ry;

      if (this.j.estadoOleada === 'vanguardia') {
        n.cd -= dt * vel;
        if (n.cd <= 0) {
          n.cd = n.especial ? rand(1.1, 1.8) : rand(1.6, 3.0);
          const vy = 250 * vel;
          if (n.especial) {
            for (const s of [-28, 28]) {
              this.j.balasEnemigas.push({ x: n.x + s, y: n.y + 20, vx: s * 0.9, vy: vy * 1.05, t: 0 });
            }
          } else {
            const vx = pat === 'cruzado' ? (n.idx % 2 ? -55 : 55) : 0;
            this.j.balasEnemigas.push({ x: n.x, y: n.y + n.r, vx, vy, t: 0 });
          }
          this.j.fx.chispas(n.x, n.y + n.r * 0.7, n.especial ? '#ffd23f' : this.perfil.acento, 4);
        }
      }
    }
  }

  colisionBala(b) {
    for (const n of this.naves) {
      if (!n.vivo) continue;
      const dx = n.x - b.x;
      const dy = n.y - b.y;
      const rx = Math.max(n.r, n.capW * 0.52) + 8;
      const ry = n.r + 8;
      if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) {
        n.hp--;
        n.golpeT = 0.14;
        const colImp = n.especial ? '#ffd23f' : this.perfil.acento;
        this.j.fx.chispas(b.x, b.y, colImp, 6);
        if (n.hp <= 0) {
          n.vivo = false;
          const pts = Math.round((n.especial ? 350 : 150) * this.j.multiplicadorPuntos);
          const coins = Math.round((n.especial ? 6 : 2) * this.j.dif.multMonedas);
          this.j.puntos += pts;
          this.j.monedasGanadas += coins;
          this.j.stats.vanguardiaDerribadas = (this.j.stats.vanguardiaDerribadas || 0) + 1;
          if (!this.j.demo) this.j.almacen.sumarMonedas(coins);
          if (this.j.jugador.nivel >= 4 && this.j.jugador.overdrive <= 0) {
            this.j.jugador.overdriveCarga = Math.min(1, this.j.jugador.overdriveCarga + (n.especial ? 0.22 : 0.12));
          }
          const colEst = n.especial ? '#ffd23f' : this.perfil.color;
          this.j.fx.estallido(n.x, n.y, colEst, n.especial ? 42 : 26, n.especial ? 340 : 280, 0.7, 3.2);
          this.j.fx.anillo(n.x, n.y, colImp, n.especial ? 92 : 68, 0.45, 3);
          this.j.fx.estallidoNombre(n.x, n.y, n.nombreEstallido, colEst, `${n.insignia}  ·  +${coins}Q`);
          this.j.fx.temblor(n.especial ? 8 : 5, 0.2);
          this.j.sonar(n.especial ? 'crucero_especial' : 'destruir');
        } else {
          this.j.sonar('impacto');
        }
        return true;
      }
    }
    if (this.destructor?.colisionBala(b)) return true;
    return false;
  }

  dibujar(ctx, t) {
    this.destructor?.dibujar(ctx, t);
    const P = this.perfil;

    for (const n of this.naves) {
      if (!n.vivo) continue;
      const col = n.especial ? '#ffd23f' : P.color;
      const acento = n.especial ? '#ff4fd8' : P.acento;

      ctx.save();
      ctx.translate(n.x, n.y);
      const esc = (n.especial ? 1.18 : 1) + n.golpeT * 0.85;
      ctx.scale(esc, esc);

      // Halo alienígena
      ctx.fillStyle = hexARgba(col, n.especial ? 0.28 : 0.18);
      ctx.beginPath();
      ctx.arc(0, 0, n.r + 8, 0, TAU);
      ctx.fill();

      if (n.especial) {
        ctx.save();
        ctx.rotate(t * 2.2);
        ctx.strokeStyle = hexARgba('#ffd23f', 0.65);
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      // Silueta alienígena según forma del nivel
      ctx.fillStyle = n.especial ? '#261038' : '#121638';
      ctx.strokeStyle = n.golpeT > 0 ? '#ffffff' : col;
      ctx.lineWidth = 2;

      if (P.forma === 'platillo' || P.forma === 'capsula') {
        ctx.beginPath();
        ctx.ellipse(0, 2, 28, 12, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hexARgba(acento, 0.75);
        ctx.beginPath();
        ctx.arc(0, -5, 10, Math.PI, 0);
        ctx.fill();
        if (P.forma === 'capsula') {
          ctx.strokeStyle = '#39f08a';
          ctx.beginPath();
          ctx.ellipse(0, 2, 33, 15, Math.sin(t * 2) * 0.15, 0, TAU);
          ctx.stroke();
        }
      } else if (P.forma === 'prisma' || P.forma === 'centinela') {
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.lineTo(26, 0);
        ctx.lineTo(15, -20);
        ctx.lineTo(-15, -20);
        ctx.lineTo(-26, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (P.forma === 'avispa' || P.forma === 'elite' || n.especial) {
        ctx.beginPath();
        ctx.moveTo(0, 25);
        ctx.lineTo(28, -9);
        ctx.lineTo(11, -5);
        ctx.lineTo(7, -21);
        ctx.lineTo(-7, -21);
        ctx.lineTo(-11, -5);
        ctx.lineTo(-28, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, 23);
        ctx.lineTo(24, -12);
        ctx.lineTo(7, -8);
        ctx.lineTo(0, -19);
        ctx.lineTo(-7, -8);
        ctx.lineTo(-24, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Cápsula oscura de alto contraste para leer la fórmula compuesta sin confusión
      const cw = n.capW;
      panel(ctx, -cw / 2, -10, cw, 24, {
        r: 7,
        fondo: 'rgba(6,9,26,0.94)',
        borde: n.golpeT > 0 ? '#ffffff' : col,
        grosor: 1.6,
        brillo: 6,
      });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ajustar(ctx, n.insignia, cw - 12, 13.5, 900, undefined, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(n.insignia, 0, 2);

      // Pips de vida
      const wPip = 9;
      const x0 = -((n.hpMax * (wPip + 3) - 3) / 2);
      for (let i = 0; i < n.hpMax; i++) {
        ctx.fillStyle = i < n.hp ? acento : 'rgba(255,255,255,0.16)';
        rectRedondeado(ctx, x0 + i * (wPip + 3), -30, wPip, 4, 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
