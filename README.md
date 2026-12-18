# VALENCIA INVADERS: CAMINO A LA PAU

Videojuego arcade *shoot 'em up* educativo diseñado para dominar la formulación y nomenclatura química según la normativa **IUPAC 2005** y los criterios de la **PAU de Andalucía**.

## Cómo jugar en local

Este proyecto usa módulos ES6 nativos y archivos JSON curriculares (sin dependencias externas; no requiere Node.js ni Python), por lo que debe servirse mediante HTTP local:

1. Haz doble clic en **`jugar.bat`** (o ejecuta `.\jugar.ps1` en PowerShell).
2. Se iniciará un servidor estático ligero en `http://127.0.0.1:8080/` y se abrirá tu navegador automáticamente.
3. Para ejecutar la autoprueba automatizada integrada en navegador real, abre `http://127.0.0.1:8080/?selftest=1`.

## Controles

- **`WASD` / `Flechas`**: Mover la nave
- **`Espacio`**: Disparar el arma activa
- **`Q` / `E` / `Shift` / `Tab`**: Alternar entre las armas desbloqueadas
- **`1` / `2` / `3` / `4` (`X`)**: Seleccionar arma directa (**−e⁻**, **+e⁻**, **Cañón de Enlace** o **Desintegrador de Radicales**)
- **`J` / `K` / `L`**: Disparo directo rápido (`−e⁻` / `+e⁻` / `Enlace`)
- **`F`**: Activar **Overdrive** (Modo *Super Saiyan God*)
- **`H`**: Mostrar u ocultar píldora mnemotécnica
- **`V`**: Mover el **Visor de Nomenclatura en Vivo** (arriba / abajo)
- **`Esc` / `P`**: Pausar la misión (permite cambiar dificultad y visor en vivo)
- **`M`**: Silenciar / activar sonido

## Estructura curricular completa (17 fases · 211 compuestos)

- **Bloque I — Formulación Inorgánica (Fases 0–7 · 100 compuestos):** Fundamentos, hidruros y haluros `(ac)`, óxidos/peróxidos/haluros de oxígeno, otras binarias y amonio, hidróxidos, ácidos oxoácidos, oxisales y sales ácidas. Incluye **Casas de los Elementos**, **Cañón de Enlace** y premio **✨ Molécula en Orden**.
- **Bloque II — Formulación Orgánica (Fases 8–15 · 101 compuestos):** Alcanos, alquenos y alquinos (`but-2-eno`, nunca `2-buteno`), alicíclicos y aromáticos (`O-Me-Pa`), derivados halogenados, oxigenados I/II/III y nitrogenados/polifuncionales con tabla de prioridad. Incluye **Desintegrador de Radicales y Dobles Enlaces** y fórmulas semidesarrolladas coloreadas por función.
- **Bloque III — Jefe Final (Fase 16 · 10 retos mixtos + Boss Final):** **"LA PRUEBA PAU (ANDALUCÍA)"**, combate épico en 3 actos (*Inorgánica → Orgánica → Asalto Relámpago Mixto con cuenta atrás*) y pantalla de graduación PAU con calificación sobre 10.

## Progresión, Minijuegos y Modos

- **✨ Botón Mágico (Salto Cuántico):** Acceso libre a cualquiera de las 17 fases con **Kit de Práctica** automático (hasta Super Saiyan God y arsenal completo en la Fase 16) sin sobrescribir tu progreso.
- **🎰 Tragaperras Química y 🛠 Hangar:** Gana QuimiCoins con preguntas relámpago de 3 rodillos y evoluciona tu nave a través de 5 fases visuales y mecánicas (*Cadete → Reactiva → Catalizadora → Super Saiyan ×2 → Super Saiyan God Overdrive*).
- **17 Biomas, Escuadrones de Vanguardia y Jefes Némesis Evolutivos (`Mk.I`–`Mk.XVI` + `EL EXAMEN PAU`)**.
- **3 Niveles de dificultad:** *Fácil (Cadete)*, *Normal (Estándar)* y *Difícil (PAU / Leyenda)*.

## Arquitectura del proyecto

```text
├── index.html                    # Escenario 16:9 (Canvas 1280×720 a 60 FPS + capa UI)
├── jugar.ps1 / jugar.bat         # Servidor HTTP local sin dependencias
└── src/
    ├── css/estilos.css           # Estética neón / synthwave, Tabla Periódica, Hangar y Tragaperras
    ├── data/
    │   ├── elementos.json        # 41 elementos clave con valencias, grupos y nombres
    │   ├── grupos.json           # 23 especies/grupos poliatómicos (O2²⁻, NH4⁺, OH⁻, oxoaniones)
    │   ├── curriculo.json        # Mapa curricular completo (Fases 0–16 en 3 bloques)
    │   └── fases/fase-00..16.json# 211 compuestos curriculares validados (IUPAC 2005)
    └── js/
        ├── config.js             # Resolución, armas, mejoras, transformaciones y dificultades
        ├── main.js               # Bucle principal, HiDPI, modo atracción y atajos
        ├── core/                 # almacen.js, audio.js, efectos.js, entrada.js, selftest.js, util.js
        ├── datos/cargador.js     # Carga y validador químico/estructural automático (JSON)
        ├── quimica/quimica.js    # Motor IUPAC 2005 en vivo y píldoras mnemotécnicas
        ├── juego/                # biomas.js, fondo.js, nave.js, atomo.js, casas.js, organica.js, vanguardia.js, jefes.js, juego.js
        └── ui/                   # dibujo.js, hud.js, tabla.js, hangar.js, tragaperras.js, menus.js
```
