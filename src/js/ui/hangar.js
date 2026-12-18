// ─────────────────────────────────────────────────────────────
//  Hangar de Mejoras, Munición Especial y Evolución de Nave
// ─────────────────────────────────────────────────────────────
import { MEJORAS_DEF, HITOS_TRANSFORMACION, costeMejora } from '../config.js';
import { dibujarNave } from '../juego/nave.js';

export function mostrarHangar(capa, { almacen, audio, alCerrar }) {
  let nivelPreview = almacen.datos.transformacion || 0;
  let rafId = 0;
  let tPreview = 0;
  let ultimoBanner = '';

  const detenerAnim = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  };

  function iniciarPreview() {
    detenerAnim();
    const cv = capa.querySelector('#hangar-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    let prev = performance.now();

    const frame = (ahora) => {
      if (!cv.isConnected) { detenerAnim(); return; }
      const dt = Math.min(0.05, (ahora - prev) / 1000);
      prev = ahora;
      tPreview += dt;

      ctx.clearRect(0, 0, cv.width, cv.height);
      const grad = ctx.createRadialGradient(130, 110, 10, 130, 110, 130);
      grad.addColorStop(0, 'rgba(90,209,255,0.16)');
      grad.addColorStop(1, 'rgba(4,7,20,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cv.width, cv.height);

      const dronesActivos = (almacen.datos.mejoras.drones || 0) > 0 || nivelPreview >= 2 ? 1 : 0;
      dibujarNave(ctx, 130, 114 + Math.sin(tPreview * 2.5) * 5, {
        nivel: nivelPreview,
        t: tPreview,
        arma: nivelPreview >= 4 ? 'enlace' : 'oxida',
        drones: dronesActivos,
        overdrive: nivelPreview >= 4 ? 1 : 0,
      });
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
  }

  function render() {
    const p = almacen.datos.progreso;
    const m = almacen.datos.mejoras;
    const mun = almacen.datos.municion;
    const tActual = almacen.datos.transformacion || 0;
    const totalMej = almacen.nivelTotalMejoras();
    const hitoActual = HITOS_TRANSFORMACION[tActual];
    const hitoSig = HITOS_TRANSFORMACION[tActual + 1];
    const hitoPrev = HITOS_TRANSFORMACION[nivelPreview];

    const mejorasHtml = MEJORAS_DEF.map((def) => {
      const niv = m[def.id] || 0;
      const coste = costeMejora(def.id, niv);
      const puede = coste !== null && p.quimicoins >= coste;
      const pips = Array.from({ length: 5 }, (_, i) => `<span class="pip${i < niv ? ' lleno' : ''}"></span>`).join('');
      return `
        <div class="mejora-card">
          <div class="mejora-info">
            <strong>${def.icono} ${def.nombre} <small>Nv. ${niv}/5</small></strong>
            <span>${def.desc}</span>
            <div class="pips">${pips}</div>
          </div>
          <button type="button" class="btn ${puede ? 'btn-primario' : ''}" data-mejora="${def.id}" ${puede ? '' : 'disabled'}>
            ${coste === null ? '✔ MÁX' : `🪙 ${coste}`}
          </button>
        </div>
      `;
    }).join('');

    const hitosHtml = HITOS_TRANSFORMACION.map((h) => {
      const desbl = tActual >= h.nivel;
      const sel = nivelPreview === h.nivel;
      return `
        <button type="button" class="pill${sel ? ' activo' : ''}" data-hito="${h.nivel}" style="${desbl ? `color:${h.color}` : 'opacity:0.55'}">
          ${desbl ? '★' : '🔒'} ${h.nombre.replace('Nave ', '')} (${h.minMejoras})
        </button>
      `;
    }).join('');

    capa.innerHTML = `
      <section class="pantalla pantalla-ancha" aria-label="Hangar de Mejoras">
        <div class="briefing-cabecera">
          <div>
            <h2>🛠 HANGAR DE LA GALAXIA IUPAC</h2>
            <p class="briefing-sub">Invierte tus QuimiCoins para evolucionar tu nave hasta Super Saiyan God</p>
          </div>
          <div class="stats-barra">
            <div class="chip-stat oro"><span>QuimiCoins</span><strong>${p.quimicoins}</strong></div>
            <div class="chip-stat"><span>Mejoras totales</span><strong>${totalMej}/25</strong></div>
          </div>
        </div>

        ${ultimoBanner ? `<div class="caja-consejo" style="border-color:${hitoActual.color};background:rgba(255,210,63,0.14)"><strong>✨ ¡TRANSFORMACIÓN DESBLOQUEADA!</strong>${ultimoBanner}</div>` : ''}

        <div class="hangar-layout">
          <div class="hangar-preview">
            <canvas id="hangar-canvas" width="260" height="220"></canvas>
            <strong style="color:${hitoPrev.color};font-size:17px">${hitoPrev.nombre}</strong>
            <p style="margin:4px 0 8px;font-size:12px;color:#c9d4f2;text-align:center">${hitoPrev.ventaja}</p>
            <p style="margin:0 0 8px;font-size:11px;color:#8a9cc8">
              ${hitoSig ? `Próxima evolución (${hitoSig.nombre}): ${totalMej}/${hitoSig.minMejoras} mejoras` : '🏆 ¡Evolución máxima alcanzada!'}
            </p>
            <div class="hitos-bar">${hitosHtml}</div>
          </div>

          <div class="hangar-mejoras">
            ${mejorasHtml}
            <div class="municion-bar">
              <span class="badge-mun ${mun.rayoElectronico ? 'ok' : ''}">⚡ Rayo Electrónico (−e⁻/+e⁻)</span>
              <span class="badge-mun ${mun.canonEnlace ? 'ok' : ''}">🧬 Cañón de Enlace [3] ${mun.canonEnlace ? '✔' : '(Fase 2)'}</span>
              <span class="badge-mun ${mun.desintegrador ? 'ok' : ''}">✂ Desintegrador Radicales [4] ${mun.desintegrador ? '✔' : '(Fase 8)'}</span>
            </div>
          </div>
        </div>

        <div class="fila-acciones" style="justify-content:space-between">
          <button type="button" class="btn" id="btn-salir-hangar">← Volver</button>
          <span style="font-size:12px;color:#8a9cc8">Tu progreso y mejoras se guardan automáticamente</span>
        </div>
      </section>
    `;

    iniciarPreview();

    capa.querySelector('#btn-salir-hangar')?.addEventListener('click', () => {
      audio.sfx('clic');
      detenerAnim();
      alCerrar();
    });

    capa.querySelectorAll('[data-hito]').forEach((b) => {
      b.addEventListener('click', () => {
        audio.sfx('clic');
        nivelPreview = Number(b.dataset.hito);
        render();
      });
    });

    capa.querySelectorAll('[data-mejora]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = almacen.comprarMejora(b.dataset.mejora);
        if (!res.ok) return;
        if (res.ascendio) {
          nivelPreview = res.transformacion;
          const h = HITOS_TRANSFORMACION[res.transformacion];
          ultimoBanner = `Has ascendido a ${h.nombre}: ${h.ventaja}`;
          audio.sfx('transformacion');
        } else {
          ultimoBanner = '';
          audio.sfx('mejora');
        }
        render();
      });
    });
  }

  render();
}
