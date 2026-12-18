// Entrada de teclado con detección de "recién pulsada" por tick de simulación.

const BLOQUEAR = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab',
]);

export class Entrada {
  constructor() {
    this.abajo = new Set();
    this.recien = new Set();
    /** Si es true, se evita el scroll/foco del navegador con flechas y espacio. */
    this.capturar = false;

    window.addEventListener('keydown', (e) => {
      if (this.capturar && BLOQUEAR.has(e.code)) e.preventDefault();
      if (!e.repeat) this.recien.add(e.code);
      this.abajo.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.abajo.delete(e.code));
    window.addEventListener('blur', () => this.abajo.clear());
  }

  /** ¿Está mantenida alguna de estas teclas? */
  esta(...codigos) {
    return codigos.some((c) => this.abajo.has(c));
  }

  /** ¿Se ha pulsado alguna de estas teclas desde el último tick? */
  pulso(...codigos) {
    return codigos.some((c) => this.recien.has(c));
  }

  limpiar() {
    this.recien.clear();
  }
}
