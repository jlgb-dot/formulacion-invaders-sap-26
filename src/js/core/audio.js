// ─────────────────────────────────────────────────────────────
//  Audio retro/synthwave 100 % sintetizado con Web Audio API.
//  Sin archivos externos: efectos y música se generan en tiempo real.
// ─────────────────────────────────────────────────────────────

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Progresión synthwave en La menor: Am – F – C – G (4 compases de 16 semicorcheas).
const RAICES = [45, 41, 48, 43];
const ACORDES = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [55, 60, 64], // C (1.ª inversión)
  [55, 59, 62], // G
];

export class Audio {
  constructor(almacen) {
    this.almacen = almacen;
    this.ctx = null;
    this.musicaActiva = false;
    this.tempo = 112;
    this.intensidad = 0; // 0 normal · 1 épica (Sprint 6: SS God)
  }

  get ajustes() {
    return this.almacen.datos.ajustes;
  }

  /** Debe llamarse tras un gesto del usuario (política de autoplay). */
  desbloquear() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.compresor = c.createDynamicsCompressor();
      this.compresor.threshold.value = -14;
      this.compresor.ratio.value = 4;
      this.compresor.connect(c.destination);

      this.master = c.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.compresor);

      this.busSfx = c.createGain();
      this.busSfx.connect(this.master);
      this.busMusica = c.createGain();
      this.busMusica.connect(this.master);

      this.filtroBajo = c.createBiquadFilter();
      this.filtroBajo.type = 'lowpass';
      this.filtroBajo.frequency.value = 700;
      this.filtroBajo.Q.value = 6;
      this.filtroBajo.connect(this.busMusica);

      this.ruido = this.crearRuido();
      this.aplicarAjustes();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  aplicarAjustes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.busSfx.gain.setTargetAtTime(this.ajustes.sonido ? 0.9 : 0, t, 0.02);
    this.busMusica.gain.setTargetAtTime(this.ajustes.musica ? 0.28 : 0, t, 0.05);
    if (this.ajustes.musica) this.iniciarMusica();
    else this.pararMusica();
  }

  crearRuido() {
    const len = this.ctx.sampleRate;
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // ── Primitivas ────────────────────────────────────────────
  tono({ tipo = 'square', f = 440, f2 = null, dur = 0.1, vol = 0.1, ataque = 0.004, en = null, bus = null }) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = en ?? c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus || this.busSfx);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  rafaga({ dur = 0.2, vol = 0.2, filtro = 'lowpass', f = 1200, f2 = null, q = 1, en = null, bus = null }) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = en ?? c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const fl = c.createBiquadFilter();
    fl.type = filtro;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    fl.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl);
    fl.connect(g);
    g.connect(bus || this.busSfx);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.03);
  }

  arpegio(notas, { tipo = 'square', paso = 0.06, dur = 0.12, vol = 0.08 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    notas.forEach((n, i) => this.tono({ tipo, f: midi(n), dur, vol, en: t0 + i * paso }));
  }

  // ── Catálogo de efectos ───────────────────────────────────
  sfx(nombre, opc = {}) {
    if (!this.ctx || !this.ajustes.sonido) return;
    switch (nombre) {
      case 'disparo':
        if (opc.tipo === 'reduce') this.tono({ tipo: 'square', f: 620, f2: 1250, dur: 0.07, vol: 0.05 });
        else this.tono({ tipo: 'square', f: 1100, f2: 480, dur: 0.07, vol: 0.05 });
        break;
      case 'impacto':
        this.tono({ tipo: 'triangle', f: 420, f2: 210, dur: 0.06, vol: 0.12 });
        break;
      case 'estable': {
        const base = 72 + Math.min(12, (opc.racha || 0));
        this.arpegio([base, base + 4, base + 7, base + 12], { tipo: 'triangle', paso: 0.045, dur: 0.12, vol: 0.12 });
        break;
      }
      case 'inestable':
        this.tono({ tipo: 'square', f: 880, dur: 0.09, vol: 0.09 });
        this.tono({ tipo: 'square', f: 660, dur: 0.09, vol: 0.09, en: this.ctx.currentTime + 0.11 });
        break;
      case 'tic':
        this.tono({ tipo: 'square', f: opc.urgente ? 1320 : 990, dur: 0.05, vol: 0.06 });
        break;
      case 'destruir':
        this.rafaga({ dur: 0.3, vol: 0.35, f: 3000, f2: 300 });
        this.tono({ tipo: 'square', f: 300, f2: 60, dur: 0.25, vol: 0.12 });
        break;
      case 'explosion':
        this.rafaga({ dur: 0.9, vol: 0.6, f: 1800, f2: 120, q: 0.7 });
        this.tono({ tipo: 'sine', f: 110, f2: 28, dur: 0.8, vol: 0.5 });
        break;
      case 'danio':
        this.tono({ tipo: 'sawtooth', f: 220, f2: 55, dur: 0.35, vol: 0.18 });
        this.rafaga({ dur: 0.25, vol: 0.2, f: 900, f2: 200 });
        break;
      case 'ensamblaje':
        this.arpegio([60, 64, 67, 72, 76, 79, 84], { tipo: 'square', paso: 0.06, dur: 0.18, vol: 0.07 });
        this.arpegio([48, 55, 60], { tipo: 'triangle', paso: 0.12, dur: 0.4, vol: 0.15 });
        break;
      case 'moneda':
        this.tono({ tipo: 'square', f: midi(83), dur: 0.06, vol: 0.06 });
        this.tono({ tipo: 'square', f: midi(88), dur: 0.2, vol: 0.06, en: this.ctx.currentTime + 0.06 });
        break;
      case 'oleada':
        this.tono({ tipo: 'sawtooth', f: 180, f2: 900, dur: 0.5, vol: 0.07 });
        break;
      case 'racha':
        this.arpegio([76, 79, 83, 88], { tipo: 'square', paso: 0.05, dur: 0.1, vol: 0.07 });
        break;
      case 'arma':
        this.tono({ tipo: 'sine', f: opc.tipo === 'reduce' ? 900 : opc.tipo === 'enlace' ? 760 : 600, dur: 0.05, vol: 0.1 });
        this.tono({ tipo: 'sine', f: opc.tipo === 'reduce' ? 1200 : opc.tipo === 'enlace' ? 1050 : 450, dur: 0.06, vol: 0.1, en: this.ctx.currentTime + 0.05 });
        break;
      case 'enlace':
        this.arpegio([67, 74, 79, 86], { tipo: 'sine', paso: 0.035, dur: 0.14, vol: 0.11 });
        break;
      case 'rebote':
        this.tono({ tipo: 'sine', f: 520, f2: 310, dur: 0.06, vol: 0.07 });
        break;
      case 'compuerta':
        this.tono({ tipo: 'triangle', f: 360, f2: 740, dur: 0.14, vol: 0.14 });
        this.rafaga({ dur: 0.09, vol: 0.08, filtro: 'bandpass', f: 1600, q: 2.5 });
        break;
      case 'portal':
        this.tono({ tipo: 'sawtooth', f: 220, f2: 880, dur: 0.65, vol: 0.08 });
        this.arpegio([64, 68, 71, 76, 83], { tipo: 'triangle', paso: 0.08, dur: 0.28, vol: 0.1 });
        break;
      case 'orden':
        this.arpegio([76, 80, 83, 88, 91], { tipo: 'triangle', paso: 0.045, dur: 0.18, vol: 0.12 });
        this.arpegio([64, 68, 71, 76], { tipo: 'square', paso: 0.06, dur: 0.16, vol: 0.05 });
        break;
      case 'giro':
        this.tono({ tipo: 'square', f: 340 + (opc.paso || 0) * 35, dur: 0.03, vol: 0.04 });
        break;
      case 'rodillo_stop':
        this.tono({ tipo: 'triangle', f: 520 + (opc.indice || 0) * 140, f2: 780 + (opc.indice || 0) * 160, dur: 0.09, vol: 0.12 });
        break;
      case 'jackpot':
        this.arpegio([72, 76, 79, 84, 88, 91, 96], { tipo: 'square', paso: 0.055, dur: 0.22, vol: 0.09 });
        this.arpegio([48, 55, 60], { tipo: 'triangle', paso: 0.1, dur: 0.35, vol: 0.14 });
        break;
      case 'mejora':
        this.arpegio([64, 71, 76, 83], { tipo: 'triangle', paso: 0.05, dur: 0.16, vol: 0.11 });
        break;
      case 'transformacion':
        this.tono({ tipo: 'sawtooth', f: 180, f2: 920, dur: 0.5, vol: 0.1 });
        this.arpegio([60, 67, 72, 79, 84, 91], { tipo: 'square', paso: 0.07, dur: 0.26, vol: 0.09 });
        break;
      case 'overdrive':
        this.tono({ tipo: 'sawtooth', f: 140, f2: 1180, dur: 0.45, vol: 0.12 });
        this.arpegio([69, 76, 81, 88, 93], { tipo: 'square', paso: 0.04, dur: 0.2, vol: 0.09 });
        break;
      case 'vanguardia':
        this.arpegio([72, 75, 72, 79], { tipo: 'square', paso: 0.06, dur: 0.12, vol: 0.08 });
        break;
      case 'alerta_jefe':
        this.tono({ tipo: 'sawtooth', f: 280, f2: 560, dur: 0.25, vol: 0.12 });
        this.tono({ tipo: 'sawtooth', f: 560, f2: 260, dur: 0.28, vol: 0.12, en: this.ctx.currentTime + 0.26 });
        break;
      case 'jefe_danio':
        this.rafaga({ dur: 0.32, vol: 0.38, f: 1600, f2: 240 });
        this.tono({ tipo: 'sine', f: 180, f2: 45, dur: 0.3, vol: 0.3 });
        break;
      case 'jefe_amenaza':
        this.arpegio([60, 58, 55, 52], { tipo: 'square', paso: 0.05, dur: 0.08, vol: 0.07 });
        this.rafaga({ dur: 0.14, vol: 0.08, filtro: 'bandpass', f: 2400, q: 3 });
        break;
      case 'jefe_huida':
        this.rafaga({ dur: 0.55, vol: 0.45, f: 2200, f2: 180 });
        this.tono({ tipo: 'sawtooth', f: 240, f2: 1320, dur: 0.5, vol: 0.12, en: this.ctx.currentTime + 0.12 });
        break;
      case 'desintegrar':
        this.tono({ tipo: 'sawtooth', f: 980, f2: 340, dur: 0.14, vol: 0.09 });
        this.arpegio([76, 83], { tipo: 'triangle', paso: 0.04, dur: 0.12, vol: 0.07 });
        break;
      case 'acto_pau':
        this.tono({ tipo: 'sawtooth', f: 220, f2: 660, dur: 0.28, vol: 0.1 });
        this.arpegio([67, 71, 74, 79], { tipo: 'square', paso: 0.055, dur: 0.16, vol: 0.09 });
        break;
      case 'graduacion':
        this.arpegio([60, 64, 67, 72, 76, 79, 84, 88], { tipo: 'square', paso: 0.06, dur: 0.24, vol: 0.1 });
        this.arpegio([48, 55, 60, 67], { tipo: 'triangle', paso: 0.12, dur: 0.4, vol: 0.14 });
        break;
      case 'crucero_especial':
        this.arpegio([72, 76, 79, 84, 88], { tipo: 'triangle', paso: 0.045, dur: 0.18, vol: 0.1 });
        this.tono({ tipo: 'sine', f: 660, f2: 1120, dur: 0.22, vol: 0.09 });
        break;
      case 'destructor_caido':
        this.rafaga({ dur: 0.65, vol: 0.5, f: 1900, f2: 110 });
        this.tono({ tipo: 'sawtooth', f: 160, f2: 42, dur: 0.6, vol: 0.25 });
        this.arpegio([60, 67, 72], { tipo: 'square', paso: 0.08, dur: 0.22, vol: 0.09, en: this.ctx.currentTime + 0.18 });
        break;
      case 'clic':
        this.tono({ tipo: 'triangle', f: 1400, f2: 900, dur: 0.04, vol: 0.08 });
        break;
      case 'victoria':
        this.arpegio([67, 72, 76, 79, 84, 88, 91], { tipo: 'square', paso: 0.09, dur: 0.3, vol: 0.08 });
        break;
      case 'derrota':
        this.arpegio([64, 60, 57, 52], { tipo: 'sawtooth', paso: 0.18, dur: 0.35, vol: 0.08 });
        break;
      default:
        break;
    }
  }

  // ── Música (secuenciador con planificación anticipada) ───
  iniciarMusica() {
    if (!this.ctx || this.musicaActiva) return;
    this.musicaActiva = true;
    this.paso = 0;
    this.siguiente = this.ctx.currentTime + 0.12;
    this.temporizador = setInterval(() => this.programar(), 25);
  }

  pararMusica() {
    clearInterval(this.temporizador);
    this.musicaActiva = false;
  }

  programar() {
    if (!this.ctx) return;
    const tempo = this.tempo * (1 + this.intensidad * 0.18);
    const d = 60 / tempo / 4;
    while (this.siguiente < this.ctx.currentTime + 0.14) {
      this.notaPaso(this.paso, this.siguiente, d);
      this.siguiente += d;
      this.paso = (this.paso + 1) % 64;
    }
  }

  notaPaso(p, t, d) {
    const compas = Math.floor(p / 16);
    const s = p % 16;
    const raiz = RAICES[compas];
    const acorde = ACORDES[compas];
    const bm = this.busMusica;

    // Bajo pulsante en corcheas (octava alterna)
    if (s % 2 === 0) {
      const nota = s % 4 === 2 ? raiz + 12 : raiz;
      this.tono({ tipo: 'sawtooth', f: midi(nota), dur: d * 1.8, vol: 0.22, en: t, bus: this.filtroBajo });
    }
    // Arpegio en semicorcheas
    const n = acorde[s % 3] + 12 * (Math.floor(s / 3) % 2);
    this.tono({ tipo: 'square', f: midi(n), dur: d * 0.85, vol: 0.03, en: t, bus: bm });
    // Bombo, caja y charles
    if (s % 4 === 0) this.tono({ tipo: 'sine', f: 150, f2: 40, dur: 0.2, vol: 0.55, en: t, bus: bm });
    if (s === 4 || s === 12) this.rafaga({ dur: 0.15, vol: 0.16, filtro: 'bandpass', f: 1800, q: 0.8, en: t, bus: bm });
    if (s % 2 === 1) this.rafaga({ dur: 0.03, vol: 0.05, filtro: 'highpass', f: 7000, en: t, bus: bm });
  }
}
