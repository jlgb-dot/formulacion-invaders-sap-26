// ─────────────────────────────────────────────────────────────
//  Tabla Periódica interactiva estilo neón + Inspector
// ─────────────────────────────────────────────────────────────
import { signo, capitalizar } from '../quimica/quimica.js';

const CATEGORIAS = {
  hidrogeno: 'No metal (Hidrógeno)',
  alcalino: 'Metal alcalino',
  alcalinoterreo: 'Metal alcalinotérreo',
  transicion: 'Metal de transición',
  metal_p: 'Metal del bloque p',
  metaloide: 'Metaloide',
  no_metal: 'No metal',
  halogeno: 'Halógeno',
};

const GASES_NOBLES = [
  { sym: 'He', periodo: 1 },
  { sym: 'Ne', periodo: 2 },
  { sym: 'Ar', periodo: 3 },
  { sym: 'Kr', periodo: 4 },
  { sym: 'Xe', periodo: 5 },
  { sym: 'Rn', periodo: 6 },
];

export function renderizarTabla(contenedor, { elementos, fase = null, alElegirElemento = null } = {}) {
  const gruposActivos = new Set(fase?.gruposProtagonistas || []);
  contenedor.innerHTML = '';

  const grid = document.createElement('div');
  grid.className = 'tabla-grid';

  // Fila de cabeceras de grupo (1..18)
  for (let g = 1; g <= 18; g++) {
    const cab = document.createElement('div');
    cab.className = `grupo-num${gruposActivos.has(g) ? ' protagonista' : ''}`;
    cab.textContent = String(g);
    cab.style.gridColumn = String(g);
    cab.style.gridRow = '1';
    grid.appendChild(cab);
  }

  // Gases nobles tenues para completar la silueta clásica de la tabla
  for (const gn of GASES_NOBLES) {
    const celda = document.createElement('div');
    celda.className = 'celda-gas';
    celda.title = `${gn.sym} · Gas noble (valencia 0)`;
    celda.textContent = gn.sym;
    celda.style.gridColumn = '18';
    celda.style.gridRow = String(gn.periodo + 1);
    grid.appendChild(celda);
  }

  const inspector = document.createElement('div');
  inspector.className = 'inspector-el';

  const botones = new Map();
  let primeroActivo = null;

  for (const [sym, e] of Object.entries(elementos)) {
    const activo = gruposActivos.size === 0 || gruposActivos.has(e.grupo);
    if (!primeroActivo && activo) primeroActivo = sym;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `celda-el ${activo ? 'grupo-activo' : 'atenuada'}`;
    btn.style.gridColumn = String(e.grupo);
    btn.style.gridRow = String(e.periodo + 1);
    btn.style.setProperty('--el-color', e.color);
    btn.innerHTML = `<span class="z">${e.z}</span><span class="sym" style="color:${e.color}">${sym}</span>`;
    btn.title = `${capitalizar(e.nombre)} (${sym}) · Estados: ${e.estadosOx.map(signo).join(', ')}`;

    const seleccionar = () => {
      for (const b of botones.values()) b.classList.remove('seleccionada');
      btn.classList.add('seleccionada');
      actualizarInspector(inspector, sym, e);
      alElegirElemento?.(sym, e);
    };

    btn.addEventListener('click', seleccionar);
    btn.addEventListener('mouseenter', seleccionar);
    botones.set(sym, btn);
    grid.appendChild(btn);
  }

  const inicial = primeroActivo || Object.keys(elementos)[0];
  if (inicial) {
    botones.get(inicial)?.classList.add('seleccionada');
    actualizarInspector(inspector, inicial, elementos[inicial]);
  }

  contenedor.appendChild(grid);
  contenedor.appendChild(inspector);
}

function actualizarInspector(el, sym, e) {
  const estados = e.estadosOx.map(signo).join('  ·  ');
  const cat = CATEGORIAS[e.categoria] || e.categoria;
  const anion = e.anion ? ` · Anión: ${e.anion}` : '';
  el.innerHTML = `
    <div class="inspector-ficha" style="border-color:${e.color}">
      <small>Z = ${e.z}</small>
      <strong style="color:${e.color}">${sym}</strong>
    </div>
    <div class="inspector-datos">
      <h4>${capitalizar(e.nombre)} <small style="color:#8a9cc8;font-weight:600">(${cat} · Grupo ${e.grupo})</small></h4>
      <p>Estados de oxidación: <strong>${estados}</strong> · e⁻ valencia: <strong>${e.ve}</strong>${anion}</p>
    </div>
  `;
}
