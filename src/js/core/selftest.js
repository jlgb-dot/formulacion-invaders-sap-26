// ─────────────────────────────────────────────────────────────
//  Autoprueba automatizada (?selftest=1) ejecutada en navegador real
// ─────────────────────────────────────────────────────────────
import { Juego } from '../juego/juego.js';
import { validarTodo } from '../datos/cargador.js';
import { describir, objetivoDe } from '../quimica/quimica.js';
import { Almacen } from './almacen.js';
import { generarRondaTragaperras, generarRondaCompuesto, resolverResultadoCasa } from '../ui/tragaperras.js';
import { calcularTransformacion } from '../config.js';
import { BIOMAS } from '../juego/biomas.js';
import { EscuadronVanguardia, DestructorImperial } from '../juego/vanguardia.js';
import { JefeNemesis } from '../juego/jefes.js';
import { generarMazoPuzzle, verificarCasillaPuzzle } from '../ui/puzzle_tabla.js';
import { crearPartidaSolitario, puedeApilarSolitario, evaluarSintesis } from '../ui/solitario.js';

export async function ejecutarSelftest({ datos, almacen, audio, entrada, fondo, ctx }) {
  const checks = [];
  const comprobar = (nombre, ok, detalle = '') => {
    checks.push({ nombre, ok: Boolean(ok), detalle });
  };

  const aj = almacen.datos.ajustes;
  const difOrig = aj.dificultad;
  const visorOrig = aj.visor;

  try {
    // 1. Validación curricular (Fases 0..16 = 100 Inorgánica + 101 Orgánica + 10 Prueba PAU = 211)
    const errores = validarTodo(datos);
    const totalComp = Object.values(datos.fases).reduce((s, f) => s + (f.compuestos?.length || 0), 0);
    comprobar('validacion_curricular', errores.length === 0 && totalComp === 211, errores.join('; ') || `${totalComp} compuestos OK`);

    // 2. Prioridad de nombres IUPAC en haluros de hidrógeno vs progenitores
    const f1 = datos.fases[1].compuestos;
    const hbr = objetivoDe(f1.find((c) => c.formula === 'HBr'));
    const hf = objetivoDe(f1.find((c) => c.formula === 'HF'));
    const ch4 = objetivoDe(f1.find((c) => c.formula === 'CH4'));
    const ph3 = objetivoDe(f1.find((c) => c.formula === 'PH3'));
    comprobar(
      'nombres_haluros_progenitores',
      hbr.nombre === 'bromuro de hidrógeno' && hf.nombre === 'fluoruro de hidrógeno'
      && ch4.nombre === 'metano' && ph3.nombre === 'fosfano',
      `${hbr.nombre} | ${hf.nombre} | ${ch4.nombre} | ${ph3.nombre}`,
    );

    // 3. Disposición por dificultad: Fácil = 1 molécula en orden, Normal = filas por molécula
    aj.dificultad = 'facil';
    const juegoFacil = new Juego({ audio, entrada, almacen, demo: false });
    juegoFacil.iniciarFase(datos.fases[0], { kit: false });
    comprobar('facil_una_molecula', juegoFacil.unidades === 1 && juegoFacil.requeridos.length === 2, `u=${juegoFacil.unidades}`);

    // Verificar tarjeta previa y transición automática a combate tras durIntro (2.8 s = 180 frames)
    for (let i = 0; i < 180; i++) juegoFacil.update(1 / 60);
    comprobar('fase0_combate_iniciado', juegoFacil.estadoOleada === 'combate', juegoFacil.estadoOleada);

    // Estabilizar en orden Na -> Cl en Fácil para verificar Premio "Molécula en Orden"
    const naF = juegoFacil.atomos.find((a) => a.sym === 'Na');
    const clF = juegoFacil.atomos.find((a) => a.sym === 'Cl');
    juegoFacil.impactar(naF, { tipo: 'oxida' });
    comprobar('ionizacion_Na_estable', naF.q === 1 && naF.estado === 'estable', `q=${naF.q}`);
    comprobar('visor_vivo_actualizado', juegoFacil.hud.analisis?.titulo === 'Na⁺', juegoFacil.hud.analisis?.titulo);
    juegoFacil.impactar(clF, { tipo: 'reduce' });
    for (let i = 0; i < 65; i++) juegoFacil.update(1 / 60);
    comprobar(
      'premio_molecula_en_orden',
      juegoFacil.estadoOleada === 'ensamblaje' && juegoFacil.tarjeta?.enOrden === true && juegoFacil.stats.enOrden === 1,
      `enOrden=${juegoFacil.stats.enOrden}, pts=${juegoFacil.puntos}`,
    );

    // 4. Modo Normal: filas ordenadas por molécula y sin premio si se hace fuera de orden
    aj.dificultad = 'normal';
    const juegoNormal = new Juego({ audio, entrada, almacen, demo: false });
    juegoNormal.iniciarFase(datos.fases[0], { kit: false });
    comprobar('normal_filas_molecula', juegoNormal.unidades === 3 && juegoNormal.filasMolecula.length === 3, `filas=${juegoNormal.filasMolecula.length}`);
    for (let i = 0; i < 180; i++) juegoNormal.update(1 / 60);

    // Sobre-ionización y neutralización
    const clN = juegoNormal.atomos.find((a) => a.sym === 'Cl');
    juegoNormal.impactar(clN, { tipo: 'oxida' });
    comprobar('sobreionizacion_inestable', clN.estado === 'inestable' && juegoNormal.stats.inestables === 1, clN.estado);
    comprobar('visor_estado_inestable', juegoNormal.hud.analisis?.estado === 'inestable', juegoNormal.hud.analisis?.estado);
    const totalAntes = juegoNormal.atomos.length;
    juegoNormal.impactar(clN, { tipo: 'oxida' });
    juegoNormal.impactar(clN, { tipo: 'oxida' });
    juegoNormal.impactar(clN, { tipo: 'oxida' });
    comprobar('neutralizar_inestable', clN.estado === 'eliminado' && juegoNormal.atomos.length === totalAntes + 1, clN.estado);

    // Completar todas las parejas de Normal empezando por Cl (fuera de orden)
    for (const a of [...juegoNormal.atomos]) {
      if (a.estado === 'entrando') { a.retraso = 0; a.k = 1; a.estado = 'formacion'; }
    }
    const ordenClPrimero = [...juegoNormal.atomos.filter((a) => a.golpeable && a.sym === 'Cl'), ...juegoNormal.atomos.filter((a) => a.golpeable && a.sym === 'Na')];
    for (const a of ordenClPrimero) {
      if (a.golpeable && a.q !== a.objetivo) juegoNormal.impactar(a, { tipo: a.objetivo > a.q ? 'oxida' : 'reduce' });
    }
    for (let i = 0; i < 65; i++) juegoNormal.update(1 / 60);
    comprobar('fuera_de_orden_sin_premio', juegoNormal.estadoOleada === 'ensamblaje' && juegoNormal.tarjeta?.enOrden === false, `enOrden=${juegoNormal.tarjeta?.enOrden}`);

    // 5. Casas de los Elementos (oleada 4 de Fase 0: f0-04 CaF2)
    aj.dificultad = 'facil';
    const juegoCasas = new Juego({ audio, entrada, almacen, demo: false });
    juegoCasas.iniciarFase(datos.fases[0], { kit: false });
    juegoCasas.oleada = 3; // índice 3 = f0-04 (CaF2, modo: "casas")
    juegoCasas.prepararOleada();
    for (let i = 0; i < 180; i++) juegoCasas.update(1 / 60);
    comprobar('casas_iniciadas', juegoCasas.modoOleada === 'casas' && juegoCasas.casas.length === 2, `casas=${juegoCasas.casas.length}`);

    const casaCa = juegoCasas.casas.find((cs) => cs.sym === 'Ca');
    const casaF = juegoCasas.casas.find((cs) => cs.sym === 'F');
    const compErronea = casaCa.compuertas.find((cp) => cp.val !== casaCa.objetivo);
    juegoCasas.impactarCasa(casaCa, compErronea);
    const atomoErr = juegoCasas.atomos.find((a) => a.desdeCasa && a.estado === 'inestable');
    comprobar('casa_error_genera_inestable', Boolean(atomoErr), atomoErr?.estado || 'ninguno');
    if (atomoErr) {
      const nAntes = juegoCasas.atomos.length;
      juegoCasas.impactar(atomoErr, { tipo: 'oxida' });
      juegoCasas.impactar(atomoErr, { tipo: 'oxida' });
      juegoCasas.impactar(atomoErr, { tipo: 'oxida' });
      comprobar('casa_inestable_no_reaparece', atomoErr.estado === 'eliminado' && juegoCasas.atomos.length === nAntes, `${juegoCasas.atomos.length}`);
    }

    // Impactar compuertas correctas (Ca -> F -> F) y verificar PortalCuantico -> ensamblaje
    const compCaOk = casaCa.compuertas.find((cp) => cp.val === casaCa.objetivo);
    const compFOk = casaF.compuertas.find((cp) => cp.val === casaF.objetivo);
    juegoCasas.impactarCasa(casaCa, compCaOk);
    juegoCasas.impactarCasa(casaF, compFOk);
    juegoCasas.impactarCasa(casaF, compFOk);
    for (let i = 0; i < 60; i++) juegoCasas.update(1 / 60);
    const pasoPorPortal = juegoCasas.estadoOleada === 'portal' || juegoCasas.estadoOleada === 'ensamblaje';
    for (let i = 0; i < 95; i++) juegoCasas.update(1 / 60);
    comprobar('casas_portal_y_ensamblaje', pasoPorPortal && juegoCasas.estadoOleada === 'ensamblaje', juegoCasas.estadoOleada);

    let renderOk = true;
    try {
      juegoCasas.render(ctx);
    } catch {
      renderOk = false;
    }
    comprobar('render_canvas_hud', renderOk);

    // 6. Cambio de visor arriba/abajo y Casas
    aj.visor = 'arriba';
    const yArriba = juegoCasas.layout.visorY;
    const casaYArriba = casaCa.y;
    aj.visor = 'abajo';
    const yAbajo = juegoCasas.layout.visorY;
    const casaYAbajo = casaCa.y;
    comprobar('visor_arriba_abajo_casas', yArriba === 0 && yAbajo === 616 && casaYArriba !== casaYAbajo, `${casaYArriba} -> ${casaYAbajo}`);

    // 7. Fase 1 covalente vs iónico
    const cov = describir('C', -4, 'covalente');
    const ion = describir('H', -1, 'ionico');
    comprobar('fase1_quimica', cov.estado === 'habitual' && ion.nombre === 'Anión hidruro', `${cov.nombre} | ${ion.nombre}`);

    // 8. Bloque I completo (Fases 2..7): representativos y Cañón de Enlace
    const muestras = [
      [2, 'H2O2', 'peróxido de hidrógeno'],
      [2, 'OF2', 'difluoruro de oxígeno'],
      [3, 'NH4Cl', 'cloruro de amonio'],
      [4, 'Fe(OH)3', 'hidróxido de hierro(III)'],
      [5, 'H2SO4', 'ácido sulfúrico'],
      [6, 'Cu(NO3)2', 'nitrato de cobre(II)'],
      [7, 'NaHCO3', 'hidrogenocarbonato de sodio'],
    ];
    const muestrasOk = muestras.every(([fid, fml, esp]) => {
      const c = datos.fases[fid]?.compuestos.find((x) => x.formula === fml);
      return c && objetivoDe(c).nombre === esp;
    });
    comprobar('bloque1_fases2a7_muestras', muestrasOk, `${muestras.length} muestras PAU`);

    // Cañón de Enlace en Fase 4 (Fe(OH)3): acopla OH en 1 disparo, rebota en Fe
    aj.dificultad = 'facil';
    const juegoEnlace = new Juego({ audio, entrada, almacen, demo: false });
    juegoEnlace.iniciarFase(datos.fases[4], { kit: false });
    juegoEnlace.oleada = 4; // f4-05 Al(OH)3 (ionización)
    juegoEnlace.prepararOleada();
    for (let i = 0; i < 180; i++) juegoEnlace.update(1 / 60);
    const atomoAl = juegoEnlace.atomos.find((a) => a.sym === 'Al');
    const atomoOH = juegoEnlace.atomos.find((a) => a.sym === 'OH');
    if (atomoAl && atomoOH) {
      juegoEnlace.impactar(atomoAl, { tipo: 'enlace' });
      const reboteOk = atomoAl.q === 0 && atomoAl.estado === 'formacion';
      juegoEnlace.impactar(atomoOH, { tipo: 'enlace' });
      const acoplaOk = atomoOH.q === -1 && atomoOH.estado === 'estable';
      comprobar('canon_enlace_poliatomicos', juegoEnlace.tieneCanonEnlace && reboteOk && acoplaOk, `rebote=${reboteOk}, acopla=${acoplaOk}`);
    } else {
      comprobar('canon_enlace_poliatomicos', false, 'No se hallaron Al / OH');
    }

    // Pista bajo demanda [H]
    juegoEnlace.hud.alternarPista();
    const pistaOn = Boolean(juegoEnlace.hud.toast);
    juegoEnlace.hud.alternarPista();
    const pistaOff = !juegoEnlace.hud.toast;
    comprobar('pista_bajo_demanda', pistaOn && pistaOff, `on=${pistaOn}, off=${pistaOff}`);

    // 9. Sprint 4: Hangar, Transformaciones, Tragaperras, Super Saiyan x2 y Overdrive
    const snapS4 = JSON.stringify(almacen.datos);
    try {
      almacen.datos.mejoras = { velocidad: 0, cadencia: 0, alcance: 0, escudo: 0, drones: 0 };
      almacen.datos.transformacion = 0;
      almacen.datos.progreso.quimicoins = 5000;
      const ids = ['velocidad', 'cadencia', 'alcance', 'escudo', 'drones'];
      const hitosVistos = new Set();
      let compras = 0;
      for (const id of ids) {
        for (let k = 0; k < 4; k++) {
          const r = almacen.comprarMejora(id);
          if (r.ok) { compras++; hitosVistos.add(r.transformacion); }
        }
      }
      const tr4 = calcularTransformacion(almacen.datos.mejoras);
      comprobar(
        'hangar_compra_y_transformacion',
        compras === 20 && tr4 === 4 && [1, 2, 3, 4].every((h) => hitosVistos.has(h)),
        `compras=${compras}, tr=${tr4}`,
      );

      // Tragaperras Química: 3 rodillos, 1 oculto y 4 opciones con 1 correcta
      const rondaSlot = generarRondaTragaperras(datos, almacen);
      const correctas = rondaSlot.opciones.filter((o) => o.correcta).length;
      comprobar(
        'tragaperras_generacion_ronda',
        rondaSlot.rodillos.length === 3 && rondaSlot.opciones.length === 4 && correctas === 1,
        `oculto=${rondaSlot.ocultoIdx}, correctas=${correctas}`,
      );

      // Super Saiyan x2 puntos + SS God Overdrive
      const juegoGod = new Juego({ audio, entrada, almacen, demo: false });
      juegoGod.iniciarFase(datos.fases[0], { kit: false });
      const multGod = juegoGod.multiplicadorPuntos;
      const odOk = juegoGod.jugador.activarOverdrive();
      const intActiva = audio.intensidad === 1;
      audio.intensidad = 0;
      comprobar(
        'super_saiyan_multiplicador_y_overdrive',
        multGod === 2 && odOk && juegoGod.jugador.overdrive > 0 && intActiva,
        `mult=${multGod}, od=${odOk}`,
      );

      // Kit de Práctica no muta almacen.datos.transformacion
      almacen.datos.mejoras = { velocidad: 0, cadencia: 0, alcance: 0, escudo: 0, drones: 0 };
      almacen.datos.transformacion = 0;
      const juegoKit = new Juego({ audio, entrada, almacen, demo: false });
      juegoKit.iniciarFase(datos.fases[5], { kit: true });
      comprobar(
        'kit_practica_sin_mutar_almacen',
        juegoKit.nivelNaveEfectivo >= 2 && almacen.datos.transformacion === 0,
        `efectivo=${juegoKit.nivelNaveEfectivo}, guardado=${almacen.datos.transformacion}`,
      );
    } finally {
      almacen.datos = JSON.parse(snapS4);
      almacen.guardar();
    }

    // 10. Sprint 5: 17 Biomas, Vanguardia alienígena y Jefe Némesis evolutivo
    fondo?.setBioma(2);
    const bioma2 = fondo?.bioma?.nombre === 'Fragua de Oxígeno';
    fondo?.setBioma(16);
    const bioma16 = fondo?.bioma?.nombre === 'Coliseo Examen PAU';
    fondo?.setBioma(null);
    comprobar('biomas_17_fases', BIOMAS.length === 17 && bioma2 && bioma16, `total=${BIOMAS.length}`);

    // Vanguardia alienígena (adaptada a Fase 0 y Fase 5)
    const jVan = new Juego({ audio, entrada, almacen, demo: false });
    jVan.iniciarFase(datos.fases[0], { kit: false });
    const esc0 = new EscuadronVanguardia({ juego: jVan, fase: datos.fases[0] });
    const esc5 = new EscuadronVanguardia({ juego: jVan, fase: datos.fases[5] });
    jVan.vanguardia = esc0;
    jVan.estadoOleada = 'vanguardia';
    for (let i = 0; i < 60; i++) jVan.update(1 / 60);
    for (const n of esc0.naves) {
      while (n.vivo) esc0.colisionBala({ x: n.x, y: n.y });
    }
    comprobar(
      'vanguardia_escuadron',
      esc0.perfil.nombre !== esc5.perfil.nombre && esc0.derrotado && jVan.stats.vanguardiaDerribadas === esc0.naves.length,
      `f0=${esc0.naves.length}, f5=${esc5.naves.length}`,
    );

    // Jefe Némesis evolutivo: mutación creciente, error → inestable, derrota → amenaza → victoria
    let resumenJefe = null;
    const jBoss = new Juego({
      audio, entrada, almacen, demo: false,
      eventos: { alCompletar: (r) => { resumenJefe = r; } },
    });
    jBoss.iniciarFase(datos.fases[0], { kit: false });
    const j7 = new JefeNemesis({ juego: jBoss, fase: datos.fases[7] });
    jBoss.iniciarJefe();
    jBoss.estadoOleada = 'jefe';
    const j0 = jBoss.jefe;
    const mutacionCrece = j7.perfil.mutacion > j0.perfil.mutacion && j7.hpMax > j0.hpMax;

    const nodoErr = j0.nodos.find((nd) => !nd.correcta);
    jBoss.impactarNodoJefe(nodoErr);
    const errorGeneraInestable = jBoss.atomos.some((a) => a.estado === 'inestable');
    jBoss.atomos = [];

    while (j0.hp > 0) {
      j0.cdRonda = 0;
      jBoss.impactarNodoJefe(j0.nodoCorrecto());
    }
    const enAmenaza = jBoss.estadoOleada === 'jefe_huida' && Boolean(j0.perfil.amenaza);
    for (let i = 0; i < 230; i++) jBoss.update(1 / 60);
    audio.intensidad = 0;
    comprobar(
      'jefe_nemesis_mutacion_y_amenaza',
      mutacionCrece && errorGeneraInestable && enAmenaza && resumenJefe?.jefeDerrotado === true && resumenJefe?.botinJefe > 0,
      `mut0=${j0.perfil.mutacion}, mut7=${j7.perfil.mutacion}, botin=${resumenJefe?.botinJefe}`,
    );

    // 11. Sprint 6: Bloque II Formulación Orgánica (Fases 8–15), Desintegrador y Jefes orgánicos
    const muestrasOrg = [
      objetivoDe(datos.fases[8].compuestos.find((c) => c.id === 'f8-06')).nombre === '2-metilbutano',
      objetivoDe(datos.fases[9].compuestos.find((c) => c.id === 'f9-06')).nombre === 'but-2-eno',
      objetivoDe(datos.fases[9].compuestos.find((c) => c.id === 'f9-15')).nombre === 'pent-1-en-4-ino',
      objetivoDe(datos.fases[10].compuestos.find((c) => c.id === 'f10-12')).nombre === '1,4-dimetilbenceno',
      objetivoDe(datos.fases[11].compuestos.find((c) => c.id === 'f11-12')).nombre === '3-cloroprop-1-eno',
      objetivoDe(datos.fases[12].compuestos.find((c) => c.id === 'f12-04')).nombre === 'propan-2-ol',
      objetivoDe(datos.fases[13].compuestos.find((c) => c.id === 'f13-10')).nombre === 'pentan-2-ona',
      objetivoDe(datos.fases[14].compuestos.find((c) => c.id === 'f14-09')).nombre === 'etanoato de metilo',
      objetivoDe(datos.fases[15].compuestos.find((c) => c.id === 'f15-07')).nombre === 'ácido 2-hidroxipropanoico',
      objetivoDe(datos.fases[15].compuestos.find((c) => c.id === 'f15-12')).nombre === '3-hidroxipropanamida',
    ];
    comprobar(
      'bloque2_organica_muestras',
      muestrasOrg.every(Boolean),
      `ok=${muestrasOrg.filter(Boolean).length}/${muestrasOrg.length}`,
    );

    const jOrg = new Juego({ audio, entrada, almacen, demo: false });
    jOrg.iniciarFase(datos.fases[9], { kit: true });
    for (let i = 0; i < 180; i++) jOrg.update(1 / 60);
    const modoOrgOk = jOrg.modoOleada === 'organica' && jOrg.jugador.arma === 'desintegrador' && jOrg.tieneDesintegrador;
    const plMal = jOrg.organica.placas.find((p) => !p.correcta);
    jOrg.impactarOrganica(plMal, { tipo: 'desintegrador' });
    const orgErrorInestable = jOrg.atomos.some((a) => a.estado === 'inestable');
    jOrg.atomos = [];
    if (ctx) jOrg.render(ctx);
    jOrg.impactarOrganica(jOrg.organica.placaCorrecta(), { tipo: 'desintegrador' });
    jOrg.impactarOrganica(jOrg.organica.placaCorrecta(), { tipo: 'desintegrador' });
    comprobar(
      'organica_desintegrador_combate',
      modoOrgOk && orgErrorInestable && jOrg.estadoOleada === 'ensamblaje',
      `modo=${jOrg.modoOleada}, arma=${jOrg.jugador.arma}, estado=${jOrg.estadoOleada}`,
    );

    const snapOrg = JSON.stringify(almacen.datos);
    try {
      almacen.datos.progreso.faseDesbloqueada = 15;
      const esc15 = new EscuadronVanguardia({ juego: jOrg, fase: datos.fases[15] });
      const jefe15 = new JefeNemesis({ juego: jOrg, fase: datos.fases[15] });
      const ronda15 = generarRondaTragaperras(datos, almacen);
      comprobar(
        'organica_vanguardia_y_jefe',
        esc15.naves.length > 0 && Boolean(jefe15.reto?.nombreObjetivo) && jefe15.perfil.rango === 'Mk.XVI' && ronda15.opciones.length === 4,
        `rango=${jefe15.perfil.rango}, reto=${jefe15.reto?.nombreObjetivo}`,
      );
    } finally {
      almacen.datos = JSON.parse(snapOrg);
      almacen.guardar();
    }

    // 12. Sprint 7: Fase 16 Boss Final "LA PRUEBA PAU (ANDALUCÍA)"
    const snapPAU = JSON.stringify(almacen.datos);
    try {
      let resumenPAU = null;
      const jPAU = new Juego({
        audio, entrada, almacen, demo: false,
        eventos: { alCompletar: (r) => { resumenPAU = r; } },
      });
      jPAU.iniciarFase(datos.fases[16], { kit: true });
      const kitPAUOk = jPAU.nivelNaveEfectivo === 4 && jPAU.tieneCanonEnlace && jPAU.tieneDesintegrador;
      const armaWave0 = jPAU.jugador.arma; // oleada 0 = H2O2 (inorgánica -> oxida)
      jPAU.oleada = 1;
      jPAU.prepararOleada();
      const armaWave1 = jPAU.jugador.arma; // oleada 1 = but-2-eno (orgánica -> desintegrador)

      jPAU.iniciarJefe();
      jPAU.estadoOleada = 'jefe';
      const jfPAU = jPAU.jefe;
      const acto1 = jfPAU.actoActual?.num;
      let acto2 = 0;
      let acto3 = 0;
      let cronoActo3 = false;
      while (jfPAU.hp > 0) {
        jfPAU.cdRonda = 0;
        jPAU.impactarNodoJefe(jfPAU.nodoCorrecto());
        if (jfPAU.hp === 6) acto2 = jfPAU.actoActual?.num;
        if (jfPAU.hp === 3) {
          acto3 = jfPAU.actoActual?.num;
          cronoActo3 = jfPAU.tiempoRondaMax > 0;
        }
        if (ctx && jfPAU.hp === 3) jPAU.render(ctx);
      }
      const huidaPAU = jPAU.estadoOleada === 'jefe_huida' && Boolean(jfPAU.perfil.esFinal);
      for (let i = 0; i < 230; i++) jPAU.update(1 / 60);
      audio.intensidad = 0;
      comprobar(
        'fase16_boss_final_pau',
        kitPAUOk && armaWave0 === 'oxida' && armaWave1 === 'desintegrador'
        && acto1 === 1 && acto2 === 2 && acto3 === 3 && cronoActo3 && huidaPAU
        && resumenPAU?.esFinalPAU === true && resumenPAU?.jefeDerrotado === true
        && resumenPAU?.notaPAU >= 5 && resumenPAU?.notaPAU <= 10 && resumenPAU?.botinJefe >= 100,
        `actos=${acto1}-${acto2}-${acto3}, nota=${resumenPAU?.notaPAU}, botin=${resumenPAU?.botinJefe}`,
      );
    } finally {
      almacen.datos = JSON.parse(snapPAU);
      almacen.guardar();
    }

    // 13. Sprint 8: Escuadrón progresivo + Progenitor, Destructor Imperial escalado y Miniprueba de Casas
    const jProg = new Juego({ audio, entrada, almacen, demo: false });
    jProg.iniciarFase(datos.fases[1], { kit: false });
    jProg.lanzarEscuadronPostOleada();
    const wave0Count = jProg.vanguardia?.naves?.length || 0;
    const n0 = jProg.vanguardia.naves[0];
    while (n0.vivo) jProg.vanguardia.colisionBala({ x: n0.x, y: n0.y });
    const bannerOk = jProg.fx.banners.some((b) => b.nombre === n0.nombreEstallido);

    jProg.oleada = 4;
    jProg.prepararOleada();
    jProg.lanzarEscuadronPostOleada();
    const wave4Count = jProg.vanguardia?.naves?.length || 0;
    const tieneEsp5 = Boolean(jProg.vanguardia?.naves?.some((n) => n.especial));
    comprobar(
      'vanguardia_progresiva_y_progenitor',
      wave0Count === 1 && wave4Count === 6 && tieneEsp5 && bannerOk,
      `w0=${wave0Count}, w4=${wave4Count}, esp=${tieneEsp5}, banner=${bannerOk}`,
    );

    const jEsc = new Juego({ audio, entrada, almacen, demo: false });
    jEsc.iniciarFase(datos.fases[2], { kit: false });
    aj.dificultad = 'normal';
    jEsc.stats.inestables = 0;
    jEsc.stats.explosiones = 0;
    const d0 = new DestructorImperial({ juego: jEsc, fase: datos.fases[2] });
    jEsc.stats.inestables = 4;
    jEsc.stats.explosiones = 1; // fallos = 6
    const d6 = new DestructorImperial({ juego: jEsc, fase: datos.fases[2] });
    aj.dificultad = 'facil';
    const dFac = new DestructorImperial({ juego: jEsc, fase: datos.fases[2] });
    aj.dificultad = 'dificil';
    const dDif = new DestructorImperial({ juego: jEsc, fase: datos.fases[2] });
    comprobar(
      'destructor_imperial_escalado',
      d6.hpMax > d0.hpMax && d6.punteria > d0.punteria && d6.alertaNivel === 'CRÍTICA' && dDif.hpMax > dFac.hpMax,
      `hp0=${d0.hpMax}, hp6=${d6.hpMax}, pun0=${d0.punteria.toFixed(2)}, pun6=${d6.punteria.toFixed(2)}`,
    );

    const compOF2 = datos.fases[2].compuestos.find((c) => c.formula === 'OF2');
    const rOF2 = generarRondaCompuesto(compOF2, datos, almacen);
    const resOk = resolverResultadoCasa(true, 'normal');
    const resFacErr = resolverResultadoCasa(false, 'facil');
    const resNorErr = resolverResultadoCasa(false, 'normal');
    const resDifErr = resolverResultadoCasa(false, 'dificil');
    comprobar(
      'miniprueba_casa_dificultades',
      rOF2.rodillos.length === 3 && rOF2.opciones.some((o) => o.correcta)
      && resOk.estado === 'bonus' && resOk.coinsBase === 15 && resOk.escudoDelta === 1
      && resFacErr.escudoDelta === 0 && resFacErr.multMonedasOleada === 1
      && resNorErr.coinsBase === 0 && resNorErr.escudoDelta === 0
      && resDifErr.estado === 'penalizado' && resDifErr.escudoDelta === -1 && resDifErr.multMonedasOleada === 0.5,
      `ok=${resOk.coinsBase}, difEsc=${resDifErr.escudoDelta}`,
    );

    // 14. Sprint 9: Créditos arcade, Puzzle Tabla, Solitario Químico y Rótulo único
    const snapS9 = JSON.stringify(almacen.datos);
    try {
      almacen.iniciarNuevaPartida({ borrarLogros: true });
      const credIni = almacen.datos.progreso.creditos;
      const trCero = almacen.datos.transformacion;
      const uso1 = almacen.usarCredito();
      const uso2 = almacen.usarCredito();
      const uso3 = almacen.usarCredito();
      const gano1 = almacen.ganarCreditoFase(0);
      const ganoDup = almacen.ganarCreditoFase(0);
      comprobar(
        'creditos_y_reinicio',
        credIni === 2 && trCero === 0 && uso1 && uso2 && !uso3 && gano1 && !ganoDup && almacen.datos.progreso.creditos === 1,
        `ini=${credIni}, uso3=${uso3}, fin=${almacen.datos.progreso.creditos}`,
      );
    } finally {
      almacen.datos = JSON.parse(snapS9);
      almacen.guardar();
    }

    const m18 = generarMazoPuzzle(datos.elementos, 'facil');
    const m28 = generarMazoPuzzle(datos.elementos, 'normal');
    const m41 = generarMazoPuzzle(datos.elementos, 'dificil');
    const pOk = verificarCasillaPuzzle('Na', 'Na', { racha: 1, dificultad: 'normal' });
    const pErr = verificarCasillaPuzzle('Na', 'Cl', { racha: 2, dificultad: 'normal' });
    comprobar(
      'puzzle_tabla_logica',
      m18.length === 18 && m28.length === 28 && m41.length === 41 && pOk.correcto && pOk.puntosDelta > 0 && !pErr.correcto && pErr.puntosDelta < 0,
      `decks=${m18.length}/${m28.length}/${m41.length}`,
    );

    const partSol = crearPartidaSolitario(datos, 'facil');
    const apilaOk = puedeApilarSolitario({ sym: 'Na', q: 1 }, { sym: 'O', q: -2 });
    const apilaMal = puedeApilarSolitario({ sym: 'Na', q: 1 }, { sym: 'K', q: 1 });
    const sintOk = evaluarSintesis([{ sym: 'Ca', q: 2 }, { sym: 'O', q: -2 }], partSol.catalogo);
    comprobar(
      'solitario_sintesis_logica',
      partSol.columnas.length === 4 && apilaOk && !apilaMal && sintOk.ok && sintOk.formula === 'CaO',
      `sint=${sintOk.formula} (${sintOk.nombre})`,
    );

    jProg.fx.estallidoNombre(300, 200, 'amoniaco', '#5ad1ff', 'NH₃');
    jProg.fx.estallidoNombre(400, 220, 'fosfano', '#5ad1ff', 'PH₃');
    comprobar(
      'efectos_rotulo_unico',
      jProg.fx.banners.length === 1 && jProg.fx.banners[0].nombre === 'fosfano',
      `banners=${jProg.fx.banners.length}`,
    );

    // 15. Persistencia en localStorage (restaurando estado previo)
    const snapshot = JSON.stringify(almacen.datos);
    almacen.sumarMonedas(25);
    const clon = new Almacen();
    const monedasPersistidas = clon.datos.progreso.quimicoins;
    almacen.datos = JSON.parse(snapshot);
    almacen.guardar();
    comprobar('localStorage_persistencia', monedasPersistidas >= 25, `monedas=${monedasPersistidas}`);
  } finally {
    aj.dificultad = difOrig;
    aj.visor = visorOrig;
    almacen.guardar();
  }

  const ok = checks.every((c) => c.ok);
  const pre = document.getElementById('selftest-report');
  if (pre) pre.textContent = JSON.stringify({ ok, checks }, null, 2);
  document.body.dataset.selftest = ok ? 'pass' : 'fail';
}
