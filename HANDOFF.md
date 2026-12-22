# InsertForge Handoff

- 2026-12-22: Añadido Standard American de 59 × 91 mm ([funda Gamegenic](https://www.gamegenic.com/product/prime-board-game-sleeves/)). Premium pasa a 0,72 mm por carta en proyectos nuevos y estimaciones de inventario. Se conservan ajustes guardados, 0,8 histórico en migración y mínimo independiente de etiqueta Shelf. Snap Card Box añade 2 mm por pila con la holgura predeterminada. Pendiente comprobar con las fundas reales.

- 2026-12-22: Insert → Add loose tray → Snap Card Box, basada en Stash corregido. Modelo compartible, Cinzel Black del catálogo común en cajas nuevas (alternativa, original sin identificar), texto bicolor y alojamiento Ø10×2 completo o parcial. [Medidas y pruebas pendientes](docs/plans/snap-card-box.md). 3MF individual con perfil v0.1 laminado en Bambu Studio. El usuario confirma dimensiones y cierre en la muestra impresa. Pendientes color a dos capas y retención del imán.

- 2026-12-17: usuario autoriza subir a main todos los cambios pendientes, incluidos los tres commits locales de tubos/fuentes/rendimiento/ilustraciones y la muestra compacta con corrección3MF multicolor. Check0errores/avisos, build correcto,21pruebas dirigidas y3pruebas de muestra con generación real correctas. Validación física de rosca, alojamiento y etiqueta pendiente de su prueba; no declarar cerrado el encaje.

- 2026-12-17: muestra compacta de tubo preparada en `/home/raulg/Descargas/InsertForge-tube-fit-test/InsertForge-tube-fit-test.3mf`: rosca original recortada a15mm y alojamiento con etiqueta AB bicolor en dos placas. Laminado Bambu de referencia correcto con ambos colores (~19,1g/~42min); encaje y acabado físicos pendientes. Proyecto original conservado. [Detalles y límites](docs/plans/game-mat-tube.md#prueba-compacta-de-encaje--2026-12-17). Sin commit/push.

- 2026-12-16: usuario confirma mejora de rendimiento y autoriza commit de tipografías/rendimiento. Mantener pendiente la legibilidad física de las fuentes y el laminado; no implica nueva validación de encajes. El cambio de ilustraciones de Projects queda aparte. Sin push.

- 2026-12-16: rendimiento de tubos revisado: caché nativa limitada del patrón de tapa, unión de letras compartida entre grabado/inlay, colores sin CSG, cola con última edición pendiente y preview con buffers transferibles/deltas por pieza. Visor conserva GPU de piezas iguales y export sigue con sólidos originales dobles. Ensayo tapa12315→5406ms con patrón cacheado; etiqueta bicolor2339→1174ms. UI: texto fijo249ms, fuentes121–179ms, color13ms; auto alojamiento/ancho~4,6–4,9s. Superficies bidireccionales<0,00005mm/volúmenes equivalentes y baseSTL idéntica tras editar texto/fuente/ancho/color. Check/build y17pruebas dirigidas correctos, más dos comparaciones de rendimiento/geometría; tres flujos navegador pasan (fuentes/3MF de tubos y separadores, y deltas/edición rápida/ancho/color/STL). Pendiente valoración del usuario; sin commit/push. [Detalle y benchmark](docs/plans/game-mat-tube.md#rendimiento-del-patrón-y-etiquetas--2026-12-16).

- 2026-12-16: añadida Audiowide · Sci-fi al catálogo compartido a petición del usuario, conservando las anteriores y los proyectos actuales. TTF/OFL/FONTLOG y contornos locales.10pruebas geométricas pasan (incluido inlay/auto longitud en tubo), check0errores/avisos y flujo navegador con selección/persistencia/export3MF bicolor en separadores correcto. Pendientes valoración visual y legibilidad impresa; sin commit/push.

- 2026-12-16: catálogo tipográfico compartido en tubos v4 y separadores Card Storage: Classic original por ausencia, Anton, Lilita One y Almendra Bold explícitos; selector único y muestra de fuente. IDs persistidos por etiqueta y en presets/snapshot3MF. TTF/OFL locales y contornos/kerning regenerables, sin fuentes de sistema/red en geometría; acentos/huecos y error por caracteres ausentes. Tubos conservan límites/respaldo y auto longitud; separadores conservan ajuste a pestaña y profundidad.51pruebas dirigidas, build y dos flujos navegador pasan (fuentes, recarga y3MF bicolor en ambos). Capturas revisadas. Pendientes aceptación del usuario y legibilidad en laminado/impresión; sin commit/push. [Fuentes y compatibilidad](docs/design/label-fonts.md).

- 2026-12-16: arte de las cuatro tarjetas Projects unificado en esquemas SVG con encuadre, trazo y colores compartidos; retirados los canvas3D de esas tarjetas. Conserva retícula2×2 y acciones. Check sin errores/avisos y navegador con cuatroSVG/sin canvas en tarjetas; captura revisada. Usuario autoriza commit independiente de las ilustraciones. Sin push.

- 2026-12-16: usuario acepta visibilidad/nombre de presets y autoriza commit del módulo de tubos. Selector Projects ajustado a2×2 tarjetas iguales (una columna en móvil estrecho); comprobado en navegador desktop/móvil y captura revisada, pendiente valoración del usuario. Check0errores/avisos y27pruebas dirigidas de presets/conversión/store/export de tubos y regresión de exports Shelf correctas. Bloque incluye fuentes SCAD de referencia, JSCAD/Manifold, UI, etiquetas, presets y placas3MF. Sin push; validación física/laminado pendiente según registros anteriores.

- 2026-12-16: Game preset siempre visible bajo el título del tubo; seleccionar usa el título del preset como nombre persistido del proyecto, conservando impresora. Cabecera compartida mantiene comportamiento anterior en otros módulos. Añadidos Castles of Burgundy Special Edition y Harakiri Blades of Honor desde medidas del usuario420×Ø60mm: interior62/total431,4, opciones v4 existentes y etiqueta automática. Check sin errores/avisos, cinco pruebas de presets y build correctos. Dos flujos navegador pasan: tres presets/títulos/impresora/recarga y autoría/exportJSON local; captura revisada. Pendientes aceptación visual del usuario y encaje físico. [Detalle](docs/plans/game-mat-tube.md). Sin commit/push.

- 2026-12-15: indicadores compartidos de desplegables: todas las secciones/subsecciones de inspectores Shelf/Custom/Tube muestran `▸`/`▾`, también slots/componentes hijos; símbolo decorativo fuera del nombre accesible. Selects nativos recuperan flecha en Classic/New, claro/oscuro y texto de una línea; se excluyen SVG de `.selectControl`/inventario para no duplicar. Sólo `design-system.css`, sin cambios de geometría/estado. Check correcto y flujo UI del tubo pasa (temas, jerarquía, errores y canvas estable); capturas revisadas. Pendiente valoración visual del usuario. Sin commit/push.

- 2026-12-15: catálogo JSON de presets de tubos y primer DRG Official playmat desde muestra3MF del usuario (interior62/total610/pared4). Carga conserva impresora, recalcula secciones y rechaza si no cabe sin mutar proyecto; nombre/ubicación actualizados el16. Autoría/borradores/exportJSON sólo DEV, componente diferido, nunca publicación automática de localStorage. Producción sin código autor/clave de drafts (auditoría build y navegador con datos locales inyectados). 3tests modelo, check/build y tres flujos navegador correctos: selección dev/prod y guardar/exportar draft sin alterar proyecto. Captura revisada; proyecto real conservado. [Catálogo y publicación](src/lib/presets/game-mat-tube/README.md). Pendiente aceptación; sin commit/push.

- 2026-12-15: etiqueta v4 añade Two colour · Inlay (placa/letras enrasadas, colores con controles compartidos de separadores) y Automatic label length explícito. Auto ajusta placa, hueco y marco con margen; conserva ancho/guías y longitud manual al desactivar, rechaza exceso sin reducir texto. Caché reutiliza tubos; regenera tapa sólo si cambia longitud efectiva del alojamiento. 3MF individual agrupa placa+texto; export de placas conserva ensamblaje/colores/extrusores1/2 y dos slots Generic PLA neutros; ZIP STL separa texto. Escritor compartido admite grupos opcionales y serializer preparado conserva materiales. 18pruebas dirigidas y dos flujos navegador correctos; check/build correctos. Tipografía sigue siendo la vectorial compartida, mayúsculas/acentos, sin selector; no se añadieron fuentes. Configuración/texto actuales del usuario conservados. Pendientes aceptación y laminado/impresión bicolor. Sin commit/push.

- 2026-12-15: texto opcional grabado en etiqueta v4, en Project→Label: tipografía compartida con acentos, altura4/profundidad0,3mm por defecto, trazo0,8mm y respaldo mínimo0,5mm. Cara visible opuesta al clip; reserva guías/chaflanes, rechaza desbordamiento sin escalar ni cambiar placa. Preview label text gira sólo la vista individual; Print bed/export conservan orientación. Edición de texto reutiliza sólidos de tubos. 8tests dirigidos, check/build y flujo navegador correctos (STL base idéntico antes/después, etiqueta3MF, error/recuperación y recarga). Campo abierto y vacío en proyecto real; no se guardó texto de ejemplo. Pendiente aceptación visual y laminado/impresión de la etiqueta, sin commit/push.

- Verificación final v4 (2026-12-15): 11casos recuperados comprobados en las pasadas dirigidas, 29regresiones v3/oráculo, 15conversión/store/export y 3comparaciones privadas del3MF correctas; check0errores/avisos y build correcto. Flujo navegador v4 pasa: copia completa v3, valores conservados, controles de marco/clip, vistas, export3MF con snapshot y recarga sin OpenSCAD en runtime. Primera pasada interrumpida durante build/check simultáneos; repetir sin recompilar en paralelo pasó en1,2min. Visor real revisado ensamblado y dejado en Print bed. Pendientes aceptación del usuario y revisión en laminador, no una nueva impresión completa por defecto. Sin commit/push ni subida de versión de app.

- 2026-12-15: integrada revisión explícita v4 del tubo en JSCAD: patrón global, marco curvo/biseles, protección de guías y clip opcional; límites/reserva de rosca fina del SCAD recuperado. Conserva v3 sin migrar al abrir, convierte con copia por revisión y medidas/opciones conservadas. Proyecto abierto del usuario pasado a v4 desde el botón, con copia v3 previa y envolvente75,5×441,4/2secciones conservadas. Referencia SCAD con biblioteca de marzo reproduce el3MF privado en tres mallas con máximo muestreado<0,0002mm; portJSCAD<0,000008mm en las variantes comparadas. Regresión v3 (29tests), conversión/store/export (15tests), check y build correctos. Pendiente completar flujo navegador/export y aceptación visual/laminador; no declarar validación física. [Detalle](docs/plans/game-mat-tube.md#integración-recuperada-v4--2026-12-15).

- 2026-12-15: recibido y archivado sin modificar el SCAD del otro ordenador (`gameMatTube/recovered-2026-12-15`, hash en README). Diff confirma fase global del patrón, marco curvo de0,8 mm (~0,82 efectivos), protección de guías y clip opcional; también cambia defaults, límites de pared y fórmula de rosca para pared fina. Revisión estática solamente, sin cambiar app/proyecto/v3. Pendiente render/comparación con 3MF y confirmar `threads-scad` externo no adjunto. Revisar caché: los tramos centrales dependen ahora del índice/fase. [Revisión y próximos pasos](docs/plans/game-mat-tube.md#revisión-del-archivo-recuperado--2026-12-15).

- 2026-12-14: corrección de alcance del registro v3 inferior: bf43f5c (marzo) no es la última fuente impresa. El 3MF de mayo evidencia patrón con fase global y marco elevado de etiqueta (~0,82 mm radial), ausentes en v3. Fuente pendiente de recuperar por el usuario del otro ordenador. Conservar v3 como adaptación de marzo; no afirmar equivalencia completa con los tubos impresos. Sin cambios geométricos. [Evidencia, medidas y pasos para retomar](docs/plans/game-mat-tube.md#investigación-del-3mf-impreso--2026-12-14).

- 2026-12-13: transición explícita v1→v3 de tubos conserva medidas efectivas, solape macho, reparto y opciones, con copia JSON previa; v2 conserva sus parámetros. Ver `gameMatTubeMigration.ts`. Proyecto abierto del usuario convertido desde su copia v1 y verificado mediante JSON; copias v1 y v3 descargadas fuera del repo. 3 tests de conversión y 2 flujos de navegador correctos; no modificar v1 al abrir ni ajustar límites para convertir.

- 2026-12-13: UI de Game Mat Tube reutiliza CustomWorkspaceInspector con título/ámbito parametrizables (defaults de Custom Designer conservados). Cabeceras KALLAX a ancho completo, accesos Print/Project/Part, opciones en Project y exports por ámbito. Medidas junto a su configuración, error único asociado al campo, estado de generación con espacio fijo y controles del visor conservados. Canvas aislado del cálculo flex para cortar un bucle de scroll/redimensionado; el usuario confirma que dejó de vibrar. Geometría, parámetros y límites sin cambios. Organización visual pendiente de aceptación final.

- 2026-12-13: Game Mat Tube v3 mantiene modelo JSCAD y usa Manifold 4.0.0 sólo para booleanas de sus mallas; OpenSCAD queda como oráculo de desarrollo, fuera de la app. Traducción de defaults/límites y geometría bf43f5c probados en 5–6 tubos, incluidos threads-scad, transiciones, patrón (subdivisión/diagonales) y etiqueta. Siete referencias con desviación muestreada <0,00001 mm, mallas cerradas y matriz de límites/encajes; check/build y flujos de navegador comprobados. V2 pasa a JSCAD explícitamente con parámetros conservados y copia JSON; V1 mantiene el borrador anterior. Print bed y exports comparten sólidos/poses/placas/snapshot; cambiar cama reutiliza mallas. Pendientes aceptación de la integración y revisión del 3MF en laminador; no repetir tubos completos sin identificar una diferencia. Sin versión/commit/push. [Detalle y verificaciones](docs/plans/game-mat-tube.md).


- v1.2.58 (2026-12-13): integración autorizada de Kallax Custom Designer como fase de pruebas. Aviso persistente en selector e inspectores2D/3D/fabricación; encaje, resistencia e imprimibilidad pendientes. [Seguimiento y validación](docs/plans/KALLAX_CUSTOM_DESIGNER_PROGRESS.md), iteración45.

- Verificación v1.2.58: check/build correctos;669 tests correctos y56 flujos de producción, más autoría local. Persisten3 fallos de volumen Counter y2 de posición de cámara Shelf reproducidos también en main previo; no son regresiones del módulo. Ver iteración45 para detalle.

- Custom Designer: selección/edición3D, distribución libre, Merge con descarte de interiores confirmado y Undo, frontales/rebaje superior y placas STL/3MF. Presets públicos sólo desde el catálogo del repo; autoría y exportación de borradores únicamente en desarrollo. Primer preset concreto pendiente de que el usuario prepare su proyecto.

- El volumen y el margen de impresión KALLAX se guardan en el proyecto. Los archivos antiguos toman los valores del primer cajón. Partir piezas y ajustar uniones sigue siendo propio de cada módulo. Pendiente valoración del usuario.

- Inspector KALLAX compacto: Print Setup, Project y Selected module arrancan plegados. Seleccionar un módulo abre su inspector y pliega los otros dos. Los archivos están en Project y los detalles de unión en Selected module. Pendiente valoración visual del usuario.

- Lap and Keys retirado de los selectores y de los presets nuevos. Los proyectos guardados conservan su geometría de unión y muestran la opción como heredada.

- El proceso 3MF de cajones KALLAX genera soportes de árbol automáticos sólo desde la cama para los alojamientos de las llaves. Pendiente comprobar cobertura en Bambu Studio y validar con impresión.

- Keys only reparte dos llaves de suelo por celda de ancho: 2/4/6 en simple/doble/triple. Preview, alojamientos y export usan la misma cantidad. Pendiente prueba impresa.
- 2026-12-10: monedas Loose Tray6: proyecto32mm con segunda capa20,2 deja11,8mm; tres grupos×10 se dividen en9pilas y46mm de fondo fuerza fila311,24mm. El error de cama ahora conserva explicación del reparto por altura y alternativas. Regresión reproduce cálculo, sin cambiar medidas ni proyecto del usuario. Pendiente valoración.

- 2026-12-10: limpieza incremental de Counter Tray permite borrar pilas/reducir cantidades aunque lo restante aún exceda altura/cama/tamaño fijo. Excepción compartida entre editor/store sólo para reducción de contenido existente sin otros cambios; advertencias actuales siguen visibles y se libera inventario. Pendiente valoración del usuario.

- 2026-12-10: inventario distingue filas sin asignar/parciales/completas con etiqueta y fondo; filtro All / Still to assign / Fully assigned con recuentos, conservando orden de edición. Añadir/duplicar vuelve a All para enfocar el grupo nuevo. Pendiente valoración del usuario.

- 2026-12-09: Project → Printer bed en insertos: ancho/fondo opcionales y margen por lado, guardados en globalSettings; archivos antiguos quedan sin límite. Counter Tray prueba repartos y giro plano90° antes de ofrecer Split content into two trays (también para tamaño fijo insuficiente). División explícita/atómica con cantidades y snapshots conservados; ambos destinos deben caber en cama. No corta sólidos ni añade uniones a otros generadores. Pendiente valoración del usuario.

- 2026-12-09: al editar pilas de Counter Tray se liberan asignaciones de inventario eliminadas/reducidas, sumando pilas divididas por grupo y modo de carga. No reserva existencias extra por añadir contenido manual. Pendiente valoración del usuario.

- 2026-12-09: Edit Layout de capa: visor conserva los cuatro ángulos (0/90/180/270) en cajas, bandejas sueltas y tableros, también tras guardar. Antes se mostraba sólo la paridad del ángulo. Anclaje de bandejas corregido para 180/270 sin desplazar su envolvente. Pendiente valoración del usuario.

- 2026-12-09: decisión del usuario: falta de espacio en planta de la capa avisa, no bloquea crear/aplicar Counter Tray. Se prueban repartos de una/dos filas conservando dimensiones Auto y orden; si ninguno cabe, conservar contenido y permitir que piezas queden fuera/solapadas con Layer space warning para recolocar/girar/cambiar de capa. Las medidas exteriores fijas de la propia bandeja siguen siendo límites duros. Apply content y Move excess comparten cabida para evitar avisos contradictorios; una acción antigua de exceso aplica en la bandeja actual si ahora cabe. Pendiente valoración.

- 2026-12-09: Stack order en Content → top-loaded stacks: List order conserva orden físico consecutivo (fila delantera y después trasera, izquierda a derecha); Optimise by size conserva la optimización histórica. Nuevas Counter Tray empiezan en List order; parámetro ausente en guardadas conserva Size para no reorganizarlas al abrir. Cálculo, preview y export comparten orden. Probado selector local y dejado List order en la bandeja del usuario. Pendiente valoración.

- 2026-12-09: fondo fijo de Counter Tray condiciona el reparto: prueba fila única cuando dos filas exceden el fondo, compartido entre medidas/preview/geometría. La validación conserva el límite al calcular el reparto; Auto mantiene el histórico. Regresión25,1mm:57,4→29,7mm exteriores necesarios, sin reducir paredes/holguras. Probado en el navegador del usuario: selección restaurada y aplicada,69 fichas/12pilas en una fila de304,9×30mm;90 pruebas y check correctos. Pendiente valoración del usuario.

- v1.2.55 (2026-12-08): usuario autoriza commit/push de todos los cambios pendientes: dimensiones fijas de Counter Tray, reparto de pilas, traslado explícito de exceso, versión inyectada por Vite y holgura de separadores KALLAX con llaves. 134 pruebas, check y build correctos. Pendientes valoración del usuario y prueba impresa de los separadores.

- 2026-12-07: Counter Tray admite Width/Depth/Height exteriores opcionales (vacío/0=Auto); altura fija prevalece sobre autoHeight en layout, preview y export. Cabida validada al editar/aplicar inventario; rechazo conserva estado anterior, con cancelación o traslado explícito de cantidades sobrantes a otra loose Counter Tray si caben ambas en la capa. Inventario repartido sin duplicar; sin migración al abrir. Probado en copia aislada de Rise of Myths; pendiente valoración del usuario. Sin versión/commit/push.

- 2026-12-07: reparto de pilas top-loaded de loose Counter Tray al superar la altura explícita del proyecto, con aviso, cantidades equilibradas y asignaciones sin duplicar; descuenta otras capas/tableros y rechaza crecimiento que no cabe en planta. Piezas guardadas se ajustan explícitamente con Fit stacks to project height o Reapply. Probado en copia local de Rise of Myths: 159 tokens, 19→22pilas, 41,7→30,95mm; ancho249,2→280,64mm. Pendiente valoración del usuario; sin versión/commit/push. El servidor local queda abierto en127.0.0.1:5173. Versión visible inyectada por Vite para evitar que el servidor dev tenga que servir package.json.

- KALLAX reajustado: el usuario confirma la impresión de las shells simple, doble y triple de una fila, con mejor ajuste que el sistema anterior (2026-12-10). El perfil Insertforge Kallax Shell v0.1 funcionó bien en la primera shell. Pendiente confirmar el encaje de una fila completa y probar el separador Keys corregido con 0,4 mm de holgura por lado.
- Estudiar imanes para bandejas de tokens: sólo Card Draw los admite actualmente. Referencia modular e inventario Rise of Myths revisados; pendientes espacio útil, tokens irregulares, dados y elección/prueba de imanes. Ver [estudio de bandejas modulares](docs/plans/modular-token-trays.md).

- v1.2.54 (2026-12-07): usuario autoriza commit/push para probar `Rounded rectangle / capsule`: ancho/largo independientes y radio editable (por defecto, pastilla). Alojamiento superior con holgura alrededor del contorno, preview y snapshot de radio en inventario. Pendiente valoración visual del usuario y prueba impresa. Referencia recibida: Rise of Myths Cthulhu, módulos extraíbles por familias, acceso lateral a pilas y diales; estudiar reparto desde el inventario del JSON del usuario antes de ampliar geometría.

- v1.2.53 (2026-12-07): usuario autoriza commit/push del bloque de guías progresivas, placas visibles/centradas y procesos Shell/Drawer0.1. Tercer archivo confirma proceso correcto y Bambu PLA Matte X1C; usuario informa6h28 y358,65g para su shell. Es la referencia vigente de laminado, no validación impresa. Guías/encaje/resistencia y perfil Drawer pendientes de prueba física. Ver [procesos](docs/design/3mf-print-processes.md).

- 2026-12-06: inspeccionado `drawer-1-1-2-shell-380mm-set revision errores.3mf`: proceso Shell0.1 sí guarda0,28/2paredes/2+2capas/5%/200mm/s; filamento efectivo Generic PLA, caudal12mm³/s, densidad1,24 y enfriamiento8s. Muestra anterior: Bambu PLA Matte22mm³/s, densidad1,32 y4s; geometría también distinta (113,62×85,3 frente111,95×82,6). Relleno efectivo Cubic por sustitución. No comparar tiempos/peso sin igualar geometría y filamento. Próximo paso: nuevo export corregido, elegir Bambu PLA Matte para X1C0,4 y volver a laminar.

- 2026-12-06: usuario lamina su shell en Bambu Studio: total8h22, impresión8h14, preparación7m22 y314,79g. Sustituye como referencia de su archivo la estimación local6h15/332g, que no es comparable ni validada para su export. Pendiente comparar el 3MF guardado por el usuario con configuración efectiva tras los avisos; no atribuir toda la diferencia al relleno sin comprobarlo.

- 2026-12-06: revisión tras avisos de Bambu Studio: relleno rectilíneo usa `zig-zag` (no `rectilinear`), preset incrustado hereda Extra Draft X1C instalado y nombres de objetos/placas sin caracteres de archivo prohibidos. Pendiente reapertura del nuevo 3MF por el usuario; las estimaciones previas requieren volver a laminar con el patrón corregido.

- 2026-12-06: carga de proceso en Bambu Studio: se añade preset de proyecto `Metadata/process_settings_1.config` y lista de ajustes de proceso modificados. Antes sólo se guardaban valores planos con lista vacía. Pendiente comprobar apertura del nuevo 3MF en la GUI del usuario.

- 2026-12-06: placa cuadriculada visible en fabricación; conjuntos centrados por placa, shells paralelas y llaves delante en filas cuando caben sin añadir placas. Preview y 3MF comparten colocación; la placa visual no se exporta como pieza. Pendiente valoración visual del usuario.

- 2026-12-06: usuario prioriza velocidad/ahorro para pruebas. Procesos separados `Insertforge Kallax Shell v0.1` y `Insertforge Kallax Drawer v0.1`, 2 paredes y5% rectilíneo; Shell2/2 capas, Drawer3/3. Proyecto mixto conserva ajustes por objeto. Pendiente impresión y resistencia. Ver [proceso](docs/design/3mf-print-processes.md).

- 2026-12-06: guía interior de shell con entrada lateral progresiva a 45° para imprimir la sección delantera sobre el borde frontal, encajes hacia arriba. Recorta la guía rectangular anterior, sin adelantar su inicio ni bajar su cara inferior. Pendiente laminado e impresión con el cajón ya impreso.

- v1.2.52 (2026-12-06): usuario aprueba Keys only impreso y colocación paralela, y autoriza commit/push. Pruebas geométricas/export y check correctos. Carga/flexión pendientes de confirmación.

- 2026-12-06: usuario aprueba la colocación en paralelo de las piezas grandes. Empaquetado de cajones suelo abajo prioriza ejes longitudinales paralelos si no añade placas. Conserva margen, separación de 6 mm y apoyo sobre cama; preview y export comparten colocación.

- 2026-12-06: usuario confirma impresión satisfactoria de Keys only (`seated-keys`) y decide conservar la opción. Llaves laterales/de suelo de Lap and Keys, sin solapes y ambas secciones suelo abajo. Disponible por proyecto y módulo. Se retira Test del nombre. Carga/flexión no confirmadas.

- v1.2.51: usuario autoriza commit y push del bloque de separadores, ranuras, orientación de impresión e inspector. Laminado e impresión del solape trasero suelo abajo y nuevas ranuras junto a uniones/trasera pendientes.

- Lap and Keys con ranuras: sección trasera orientada suelo abajo en fabricación y export; revisar soportes locales bajo la pestaña elevada del solape en el laminador. Mantiene posición del encaje y sólidos ensamblados. Pendiente laminado e impresión.

- Ranuras de separador junto al tabique de milano, a ambos lados de Lap and Keys y junto a la pared trasera. Posiciones adicionales fuera de retícula; sustituyen las próximas si falta separación. Reserva nominal de 2 mm junto a tabique/trasera y entre entradas; Lap and Keys calcula la reserva con la pendiente del alojamiento superior y su holgura. Pendiente valoración del usuario e impresión.

- Las shells compartidas de dos pisos engrosan el borde frontal del piso intermedio con una rampa de 45°. Conservan la holgura de deslizamiento del cajón inferior. Pendiente comprobar acabado impreso.
- Merge with row above une un módulo de una fila con todos los módulos compatibles que cubren exactamente su ancho superior. Genera dos cajones en una shell compartida. Pendiente valoración del usuario.
- Open shell back se configura por proyecto o por módulo. El ajuste global se aplica a las shells actuales y a las nuevas. Conserva un marco trasero como tope y abre cada piso de una shell compartida. Pendiente prueba impresa de acceso y extracción.
- Card divider slots permite imprimir un cajón con muescas cada 10 mm y cero separadores. El usuario confirma que la muestra impresa de 40 mm con muescas pasantes de 8 mm y entrada redondeada encaja bien.
- En el perfil ajustado el grosor de pared del cajón se resuelve por unión: 2 mm Dovetail y 2,7 mm Lap and Keys. El módulo admite un valor manual por cajón con vuelta al valor predeterminado. El paso exterior usa su cota estructural. Pendiente valoración del usuario.
- El nuevo preset reparte la altura de los apoyos inferiores entre tres filas y prescinde de esas bases. Mide 336,05 mm de alto con milano, calculado para el hueco ensayado de 336,65 mm. El techo conserva dos remates de 2,4 mm para tapar los conectores. Pendiente prueba impresa.
- El preset nuevo de KALLAX Modular Drawers ensaya paso de 82,9 mm, paredes de cajón de 2,7 mm y cama de 256 mm con margen de 2 mm. Conserva milanos e intercambiabilidad. El remate derecho de 2,4 mm se puede exportar por fila. Los proyectos guardados mantienen su geometría. Pendiente prueba física. [Cotas y remates verticales](docs/plans/shelf-storage.md#cota-del-reajuste-modular).
- Projects se abre automáticamente sólo en la primera visita al editor en cada navegador. Luego se abre desde la barra superior. El usuario aprueba las vistas revisadas. Añadir Game Mat Tube como espacio cuando se integre su rama.
- El menú Projects permite continuar un Box insert y un KALLAX guardados en el mismo navegador. Conserva el proyecto activo anterior al cambiar de tipo y pide confirmación si se reemplaza un destino existente. Pendiente valoración del usuario.
- Nombres confirmados: KALLAX Modular Drawers para el espacio actual y KALLAX Custom Layout para el futuro diseñador de hueco completo. Próximo paso: estudiar un perfil modular más ancho, manteniendo las medidas de los módulos ya impresos. Ver [plan](docs/plans/shelf-storage.md#dos-modos-kallax).

- El selector KALLAX/módulo está en el visor. Editar el módulo abre su vista. Focus drawer permite separar lateralmente un cajón para inspeccionarlo, y las ediciones por cajón lo enfocan automáticamente. Pendiente valoración visual del usuario.

- Los módulos de doble altura permiten elegir por separado si la fila superior y la inferior contienen un cajón estándar o dos bajos. Los dos repartos mixtos dan tres cajones y conservan la huella y el piso central de la shell. Pendiente prueba impresa.

- Drawer 1 × 2, 2 × 2 y 3 × 2 ofrecen Four low drawers, dos pares de cajones bajos en una shell con piso central. Cada pareja conserva la holgura frontal de 0,5 mm del prototipo de una fila. El 3MF incluye cuatro cajones y sus tiradores. Pendiente prueba física.

- En la vista 3D KALLAX, Open drawer abre hasta el 70 % del recorrido del módulo seleccionado y vuelve a cerrar al cambiar de selección. Los módulos con dos cajones mueven ambos. Es un control de vista.

- Drawer 1 × 1, 2 × 1 y 3 × 1 admiten dos cajones bajos, con fondo estándar de 380 mm y sus huellas externas normales. El superior desliza sobre los labios laterales, que arrancan a 10 mm del frente en el modelo de referencia. El frontal inferior sube 6,45 mm para ocultar las guías y deja 0,5 mm de holgura con el superior. El 3MF distingue las piezas de ambos cajones. Sin ventana estándar ni tope de extracción en esta versión. Pendiente probar con carga, especialmente la flexión del fondo superior de 3 × 1, y decidir después la longitud de una muestra corta.

- Los módulos usan Drawer ancho × alto en botones, recuentos, nombres automáticos y nombres de placas. Los nombres personalizados se conservan.

- Reset module restaura los parámetros del módulo y hereda las opciones comunes del proyecto. Reset project restaura las opciones comunes y las de todos los módulos sin sustituir la composición. Se conservan nombres, huellas y posiciones explícitas. Ambos piden confirmación y validan que los módulos que cabían sigan teniendo sitio.

- Validación física del usuario: las llaves probadas de la shell quedan firmes sin pegamento. Las del cajón requieren más esfuerzo de montaje y el cajón funciona bien con la unión pegada. Se reemplaza el aviso general de unión experimental por ayuda de montaje. Las variantes altas y combinaciones nuevas conservan sus pruebas físicas pendientes.

- La vista KALLAX empieza con remates visibles y alineación trasera. View options empieza plegado y agrupa la alineación, la visibilidad y las descargas de remates. La cabecera elimina el selector duplicado; la selección se hace desde los cajones del visor.

- El usuario valida las llaves encastradas en el suelo. Lap and keys las genera siempre, incluso al abrir proyectos con el antiguo ajuste desactivado. Se retira la casilla Seated floor keys y se conservan los datos de lectura.

- Drawer joint design se elige en Project → Options para todos los cajones y en Selected module como ajuste por cajón. Con ajustes separados, el superior y el inferior pueden usar uniones distintas. Print setup conserva los parámetros de impresión y la holgura.

- Customize drawers separately muestra Lower drawer y Upper drawer como secciones plegables. Al desactivar se aplica el bloque común a ambos y se conserva la configuración superior para recuperarla al reactivar. Los proyectos con ajustes superiores guardados se abren con el modo separado activo salvo que se haya desactivado expresamente.

- Selected module agrupa ventanas, tirador y geometría, y Preview options queda para el formato, orientación y capacidad de cartas. Con shell compartida se elige cajón inferior o superior para editar perfil, divisiones, ventana, tirador y colores. La shell, el número de cajones y el fondo son comunes. Las guías y el 3MF siguen los ajustes de cada piso. Pendiente prueba física.

- Drawer wall profile está junto a Drawer configuration en el bloque principal del módulo. Permite elegir paredes de altura completa en el cajón. Laterales y trasera alcanzan el frontal y se omiten los labios interiores de la shell. Se mantienen el apoyo inferior y el piso central de los módulos con dos cajones. El rebaje sigue siendo el valor por defecto. Pendiente validar la extracción con carga sin labios.

- Los módulos 1 × 2, 2 × 2 y 3 × 2 permiten elegir un cajón alto o dos cajones en una shell compartida. La segunda configuración agrega un piso central y guías para cada cajón. Los sets 3MF incluyen ambos tiradores, ambos cajones y sus llaves. La vista de cartas empieza apagada en módulos de doble altura. Pendiente probar físicamente la shell compartida, en particular la flexión del piso del 3 × 2 bajo carga.

- Próxima iteración de cajones apilados: estudiar dos cajones bajos dentro de una shell de 1 × 1. Evaluar si las guías laterales actuales pueden servir de apoyo para el cajón superior y cómo conservar el guiado, la extracción y la rigidez con la altura disponible.

- Módulos de doble altura 1 × 2, 2 × 2 y 3 × 2 disponibles en KALLAX y en el listado de módulos. Ocupan dos filas y llevan un encaje lateral por fila. Nacen con interior abierto. Conservan el volumen de impresión del módulo de referencia y el margen si la shell cabe. Al empezar con un módulo alto en un proyecto vacío, usan 256 × 256 × 256 mm con margen de 5 mm. Las acciones de unir y dividir se mantienen para módulos de una fila. Pendiente validación del usuario y pruebas físicas de encaje, extracción y carga.

- v1.2.43: usuario autoriza commit/push del bloque acumulado desde1.2.42 (inspector, contenido/nombres, colores, placas únicas/packing, proceso0,28 y triples). Check,80unitarias específicas y build correctos; flujos navegador del bloque verificados durante las iteraciones. Las notas anteriores «sin commit/push» describen el desarrollo local previo a esta entrega. Mantener pendientes las pruebas impresas de triples y sus divisiones; no dar resistencia/encaje por validados con pruebas geométricas.

- Triple: selector Drawer interior permite abierto/2compartimentos iguales/3compartimentos; interiorRows separa divisiones internas de las3celdas externas. Ventanas, contenido/capacidad, divisores y uniones de fabricación siguen la distribución. 77unitarias pasan; navegador verifica cambios2↔3, ventanas,113,2mm libres/compartimento, recarga, preview y descarga `/tmp/insertforge-triple-two-compartments.3mf`. Pendiente valoración/prueba impresa, sin commit/push. Visión a largo plazo: composiciones KALLAX para juegos completos con cajones de anchos/alturas distintos; ver [plan](docs/plans/shelf-storage.md).

- Primera versión triple (3 celdas): añadir o unir doble+simple; dividir en3simples conserva celdas/nombres personalizados. Por defecto interior abierto, Lap and keys y tirador ancho. Al crear/unir triple, márgenes superiores a3mm pasan a3mm en todos los módulos para export de proyecto coherente; brim explícito≤2,8mm (también acotado al margen real). Referencia: shell243mm/cajón232,4mm/interior228,4mm. Check y78unitarias pasan; navegador verifica unión/división, margen, preview4placas, descarga3MF y recarga. Muestra `/tmp/insertforge-triple-first-version.3mf` con0,28/brim2,8. Pendiente prueba impresa y valoración usuario. Sin commit/push.

- Previews de Drawer joint design giran automáticamente sobre el eje vertical (vuelta en ~16s), sólo mientras está abierto el selector. Pendiente valoración usuario; sin commit/push.

- Drawer joint design: selector visual desplegable con dos previews3D del detalle real (Dovetail / Lap and keys), piezas separadas y colores por sección/llaves; generación sólo al abrir y liberación al cerrar. Comparativa representativa, no modifica el proyecto hasta elegir. Flujo navegador verifica ambas opciones; pendiente valoración usuario, sin commit/push.

- Revisión de jerarquía: Project options→Project; Options agrupa longitud de módulo sin tirador, ventanas y Project colours (plegable anidado con marco). Recuento de cajones en tarjeta de lectura. Complete project→Print plates. Printer volume y Drawer joint details pasan a subsecciones de ancho completo como Dimensions. Pendiente valoración del usuario; sin commit/push.

- Inspector reorganizado por alcance: Print setup primero, export completo en Project options y placas/export de piezas dentro de Selected module. Eliminados sección y acceso Parts; accesos Print/Project/Module abren su bloque. Sin cambios en alcance de ajustes ni geometría. Check correcto; pendiente valoración del usuario, sin commit/push. Ver [diseño](docs/plans/shelf-storage.md).

- 2026-11-29 · inspector: Selected module plegable, Module lo abre, Print/Parts fuera. Dimensions bajo colores; Advanced antes de Construction. Sleeve/capacidad enmarcados y cifra centrada. Medidas de espacio/etiqueta en Dimensions. Construction en tarjetas Shell/Drawer/Handle/Connections con un dato por fila; Module pitch→System cell explicado. `DimensionReadout` también para estados/cantidades y medidas de Export parts/Print setup/marcos/volumen; CSS de tarjetas compartido. Check y2pruebas claro/oscuro pasan; flujo extra verifica plegado/orden/centrado/medidas y edición avanzada sin mutar parámetros. Ver [diseño](docs/plans/shelf-storage.md). Pendiente valoración usuario; sin commit/push.

- 2026-11-29 · colores: Proyecto4selectores (shell/cajón/tirador/remates); junto al nombre del módulo3selectores, tirador retirado de Construction. Cambios globales aplican a todos/nuevos; individuales conservan excepciones hasta cambiar ese color global. Opciones globales preservadas al editar longitud; trimColor no se copia a cajones. Vistas2D/3D, placas e inspector de remates coloreados; selección3D usa contorno sin teñir materiales. Sin cambio de sólidos/medidas. Check y58pruebas del bloque pasan; navegador verifica alcance, colores2D, persistencia y captura3D. Pendiente valoración usuario; sin commit/push.

- 2026-11-29 · usuario pide ocultar opciones de proceso3MF y elige0,28 para reducir tiempo: base única Bambu Extra Draft en proyecto y accesorios. Preferencias heredadas conservadas por compatibilidad pero ignoradas al exportar, sin opción oculta activa. Ajustes de proceso en laminador. Ver [política](docs/design/3mf-print-processes.md). Sin commit/push.

- 2026-11-29 · usuario elige retirar Print estimates hasta disponer de cálculo automático. Eliminado marcador Not sliced y su ayuda de Proyecto; no implementar importación de estimaciones por ahora. Sin commit/push.

- 2026-11-29 · botones Default junto a longitud de Proyecto y módulo: ambos restauran STANDARD_SHELF_DEPTH380 mm, sólo profundidad. Individual crea excepción si proyecto usa otra longitud; con proyecto380 recupera herencia. Global restablece todos los cajones y limpia excepciones de longitud, incluso si el valor global ya era380. Inputs conservan ancho completo. Check correcto; flujo navegador300→individual380→global380 verificado. Pendiente valoración visual usuario; sin commit/push.

- 2026-11-29 · vista KALLAX inicia alineada atrás por petición usuario. Es colocación del conjunto completo respecto al cajón más largo; longitudes individuales mantienen frente común por encajes actuales, así que no exponerlo como diagnóstico frontal de esas diferencias. Sin cambios geométricos/export ni desplazamientos individuales incompatibles. Pendiente valoración visual; sin commit/push.

- 2026-11-29 · placas únicas KALLAX: agrupa variantes antes de generar y juegos geométricos idénticos después; `xN`/quantity en vista y3MF, cajón+tirador juntos. Packing por rectángulos libres aprovecha franja lateral: shell doble2secciones+12conectores en1placa250. Fixture10simples+1doble380 →33a5placas únicas,23ejecuciones (4 no caben por dimensiones del cajón doble). Far de cámara escala con escena: corrige placas recortadas/invisibles. Check,46unitarias y3flujos navegador correctos; vista~1,9s, descarga e inspección visual/XML verificadas. Ver [decisiones](docs/plans/shelf-storage.md). Pendiente valoración usuario; sin versión/commit/push.

- 2026-11-29 · nombres cajones: `nameMode` auto/custom persistente, Card Drawer N / Double Card Drawer N por celdas (abajo→arriba, izquierda→derecha), sólo automáticos se renumeran al añadir/borrar/unir/dividir; limpia nombres generados antiguos al abrir/importar. Personalizados conservados; dos personalizados unidos → ambos con + (usuario); al dividir mantienen texto en ambos. Caso12simples, unir3+4, conservar Cartas Magic probado. Init se ejecuta sin dependencias reactivas para no recargar tras editar. Check,31unitarias y3flujos navegador correctos (nombres+recarga, contenido, proceso). Ver [decisiones](docs/plans/shelf-storage.md). Pendiente valoración usuario; sin commit/push.

- 2026-11-29 · Cards and label: orientación a ancho completo bajo formato; fila Sleeve + Estimated capacity con actualización inmediata y ayuda que aclara efecto sólo en grosor/capacidad, no huella ni encajes. El cálculo ya tenía esa semántica; sin cambiar geometría. Check correcto; navegador verifica anchos y alineación, capacidad1169→437 al pasar None→Premium en fixture. Pendiente valoración visual usuario; sin commit/push.

- 2026-11-29 · separar contenido/estructura en KALLAX: primer cambio de formato/funda/orientación captura `systemCardEnvelope`; conserva paso, cuerpo, laterales y guías. Formatos que no caben se rechazan antes de guardar con error junto al selector; controles de cartas disponibles sin desbloquear. Advanced system settings vuelve al módulo. Restore project system size recupera explícitamente cambios antiguos si hay referencia válida. Sin reductores automáticos; cartas menores dejan espacio libre. 68unitarias y6navegador pasan; recuperación de doble antiguo probada en navegador. Ver [diseño](docs/plans/shelf-storage.md). Pendiente valoración usuario; sin versión/commit/push.

- 2026-11-29 · inspector: cabecera IKEA KALLAX Storage sin Experimental (también menú proyecto); nombre del módulo en botón de vista, sin título duplicado. Import/Export y Advanced system settings dentro de Proyecto; botón Edit system dimensions conserva alcance por módulo y se bloquea al cambiar selección. Print setup independiente de Parts, acceso rápido Print. Proyecto resume singles/doubles y muestra Not sliced: exports no contienen estimaciones de tiempo/material. Check y7 pruebas navegador pasan (claro/oscuro, densidades, cámara, proceso); verificado desbloqueo sin mutar parámetros y navegación. Pendiente valoración usuario; sin versión/commit/push.

- 2026-11-29 · selección KALLAX más visible: tinte azul intenso temporal de todo el módulo en3D; carcasa azul y contorno grueso en2D. Restaura colores base al cambiar selección, sin tocar parámetros/exports ni cámara. Check correcto; navegador verificado con12cajones y cambio de selección, captura3D inspeccionada. Pendiente valoración visual usuario; sin commit/push.

- 2026-11-29 · primera revisión del inspector KALLAX: cabeceras de Proyecto/Partes con acento compartido, Módulo con jerarquía secundaria, accesos rápidos persistentes. Proceso3MF trasladado a opciones globales; construcción antes de impresión. Conserva anchos/fondos y acciones existentes. Check y3 pruebas navegador (proceso persistente + claro/oscuro Balanced) pasan; navegación a bloques inspeccionada. Pendiente revisión visual usuario; sin versión/commit/push. Próximas decisiones: separar mejor ajustes de impresora por módulo del volumen usado en export global y reducir duplicidad de rutas de exportación.

- 2026-11-29 · publicación autorizada por usuario: bloque1.2.42 de remates, apoyos, llaves y procesos3MF. 42 pruebas unitarias pasan; encajes validados físicamente por usuario. Pendiente validar adherencia/brim y revisión de perfiles exportados. Las notas «sin commit/push» inferiores describen iteraciones previas.

- 2026-11-29 · adherencia accesorios: exports3MF de remates/llave individuales y juegos laterales/superiores/inferiores incluyen brim exterior4 mm, gap0,1; ancho limitado por margen de cama. Geometría/encajes intactos. Pendiente prueba física para valorar deformación; sin commit/push. Ver [procesos](docs/design/3mf-print-processes.md).

- 2026-11-29 · usuario valida encaje perfecto de todas las piezas probadas. Corrección de procesos3MF: proyecto guarda `shelfExportProcess` (Standard0,20 default / ExtraDraft0,28 opcional en Print setup), snapshots oficiales Bambu0,4 en vez de proceso genérico500/60. Sin modificar geometría, distribución, macros/límites de máquina o presets personales. Comparación CLI controlada con misma placa4apoyos+llave, misma X1C/filamento y mallas idénticas:7h39→2h27 Standard /2h10 Draft; paredes continuas en175/125capas respectivamente. Check/build,41 pruebas unitarias y2 navegador correctos (persistencia sin tocar módulos y descargas). Ver [proceso y evidencia](docs/design/3mf-print-processes.md). Pendiente revisión usuario del nuevo flujo; sin versión/commit/push.

- 2026-11-29 · usuario valida grosor/ajuste de superioresV2 e inferiores5 mm. Detecta fallo de laminado: paredes de ranura inferior de0,3 desaparecen y separan la pieza. InferioresV2 conservan altura5 y encajes; paredes0,9 arriba/abajo, paso20×3,2. Llave inferior específica2,8×9 de sección (>=4×6 anterior), mango8/anillo24 y radios conservados; desplazar8 mm derecha. V7 lateral no cambia y no cabe en nueva ranura inferior. Traseros sin cambios. 38 pruebas y navegador pasan. Laminado REAL por CLI Bambu2.6.1.55 con copia de perfil abierto0,28/5%giroide/Classic/6paredes: G-code verificado con trayectorias continuas cruzando puerto en ambos muros,125/125capas en cada delantero. Copia offline en /tmp/insertforge-bottom-wall-v2-slice, sesión/presets usuario intactos; aviso OSMesa sólo impidió miniatura, G-code sí generado. Reimprimir2delanteros+llave nueva. Pendiente prueba física; sin commit/push.

- 2026-11-28 · apoyos inferiores: usuario mide8 mm sobre cuerpos antes de descontar milanos2,4 →5,6 libres. Prototipo4apoyos de5 mm deja0,6 arriba, SIN remates superiores. 2delanteros/2traseros166,90×35×5, machos en alojamientos inferiores existentes; delanteros con puerto horizontal16×4,4 pasante. Reutiliza V7 girada horizontal, deslizar7 mm hacia derecha y tirar; gancho queda0,5 sobre suelo. Traseros con rebajes0,2 para cinta removible de0,2 mm enrasada de retención (milanos abiertos atrás no son retención longitudinal). Sin cambiar shells. Diálogo Bottom supports y 3MF propio en1placa250 con4apoyos+llaveV7 opcional. Vista general sigue sin elevar; inspector muestra piezas imprimibles, no simular montaje aún. Check,37 pruebas y navegador correctos; incluye movimiento horizontal de llave, planos de apoyo y compatibilidad con shells sin modificar. Pendiente prueba física de nivelación, acceso/retención/extracción; sin commit/push.

- 2026-11-28 · nueva prueba solicitada: sustituir remates superiores por apoyos inferiores: 2 delanteros (acabado frontal + llave desmontable) y 2 traseros de igual altura para nivelar. No copiar altura6,35 de tapas: al elevar cuerpos también suben milanos superiores. Solicitada medida real entre conector superior más alto y madera, SIN tapas superiores y conjunto apoyado abajo; pendiente respuesta antes de fijar altura. Delanteros machos usarían alojamientos inferiores existentes y tope frontal para transmitir tirón; estudiar llave horizontal por poca altura. Traseros necesitan retención: guías abiertas atrás permitirían dejarlos dentro al sacar el conjunto; no presentarlos como fijados sólo con milano deslizante. Diseño/exports aún no implementados. Sin commit/push.

- 2026-11-28 · diagnóstico Bambu Studio abierto (lectura de `_temp_1.config` y G-code de sesión16:57): superioresV2, X1C0.4/PLA, capa0,28,2paredes,20% cúbico, sin soportes, brim3. Estimación2h42m20s/38,79g. Perfil activo sigue `InsertForge parts`: paredes60,relleno100 mm/s, aceleración general/viajes500 mm/s², heredados de `bambu3mfDefaults.json` exportado. Perfil instalado nativo0,28 X1C tiene paredes200/aceleración10000 (no se ha relaminado para comparar). Pendiente corregir política de perfiles en 3MF sin perder colocación/placas y sin imponer tuning de proceso. No modificar sesión del usuario ni atribuir todo el tiempo a geometría. Sin commit/push.

- 2026-11-28 · superiores V2 tras prueba física: usuario informa ~3 mm libres sobre V1 y solicita +2 mm de altura y sólo 2 piezas. Dos mitades iguales166,90×35×6,35 mm, dos alojamientos de techo por mitad, posición de encajes/frontal conservada y junta central0,2. Corrección +2 basada en medida física: no cambia hueco nominal335; prototipo supera1,5 mm el techo nominal del visor (referencia no coincide con ajuste real observado). UI lo identifica como corrección física. Sin tocar laterales validados ni llaveV7. Export nuevo V2,2objetos/1placa250×250. Check,33 pruebas y navegador correctos; archivo descargado inspeccionado (2 mitades166,90×6,35). Pendiente nueva prueba física; sin commit/push.

- 2026-11-28 · validación física: usuario confirma que los remates laterales «han quedado de maravilla». Laterales validados; superiores en impresión, pendientes de resultado. No inferir validación de la llave V7 ni de la resistencia de extracción a partir de este mensaje. Sin commit/push.

- 2026-11-27 · remates superiores preparados: referencia deja 4,85 mm sobre cuerpos; tapas de 4,35 mm con 0,5 mm al mueble, cuatro piezas iguales de 83,35 mm separadas0,2, cubren esquinas y todo el ancho. Cada alojamiento hembra usa milano del techo existente, con desplazamiento propio: numeradas izquierda→derecha. Frontal cerrado sobre cama, cavidad hacia arriba; profundidad35, frontal enrasado. No sirven para tirar del conjunto (saldrían hacia delante); extracción sigue por lateral izquierdo. Vista2D/3D y diálogo Top trims; export independiente 4 cuerpos/una placa250×250, sin cambiar juego lateral/llave V7. 33 pruebas y navegador pasan, incluye encaje/recorrido con shell sin modificar y descarga de 3MF. Pendiente ajuste/impresión física; sin commit/push.

- 2026-11-27 · V7 llave redondeada por usuario: radio interior de refuerzo R2 mm y exteriores R1/R0,5 en diente. Mantiene paso V6/holgura longitudinal5 y apoyo trasero; bajar/subir7 mm (antes9) deja el radio dentro de la ranura sin interferencia al tirar. Remates V6 sin cambios: sólo reimprimir llave. Modelos comparten geometría entre visor, pruebas y 3MF. Check, 30 pruebas y navegador pasan, incluido material añadido en raíz, puntas redondeadas y movimiento sin interferencia. Archivos llave y placa completa V7 descargados. Pendiente prueba física; sin commit/push.

- 2026-11-27 · V6 extracción pasante por petición usuario: eliminado bolsillo/soporte interno. Ranura central izquierda 4,4×16 mm atraviesa los 35 mm de fondo; gancho largo pasa y apoya por detrás en cuerpo real, con 5 mm libres hasta el diente para tolerancia longitudinal. Vástago 4×6 mm, diente de 8 mm de profundidad, mango8/anilloØ24 conservados; bajar/subir 9 mm. Reimprimir remate central izquierdo y gancho, incompatibles con ranura V5. Se mantienen 6 piezas109,55 y UN 3MF/UNA placa250×250 con margen5. Nombres V6. 29 pruebas y navegador pasan: paso libre, bajada, apoyo trasero y descarga del 3MF. Pendiente prueba física de extracción/resistencia; sin commit/push.

- 2026-11-27 · corrección V5 por usuario: quiere 3 remates por lado, cada uno exactamente de altura del piso (109,55 mm los seis), sin los 2,4 mm extra superiores. Gancho reforzado: punta 3 mm compatible con ranura existente, mango y anillo de 8 mm, agujero para dedo Ø24 mm; imprime plano. Juego en UN 3MF / UNA placa de 250×250 con margen5, siete objetos independientes nombrados; usa escritor de metadatos de plates compartido con proyecto y `group3mf`. Visor refleja misma colocación. Check, 29 pruebas y navegador pasan; archivo descargado inspeccionado: 1 placa, 7 objetos, 6 etiquetas109,55 mm. V2 de encaje validada; gancho V5 y extracción pendientes de prueba física. Sin commit/push.

- 2026-11-27 · orientación V4 tras observación usuario: derecho HEMBRA frontal cerrado sobre cama, hueco crece abierto sin techo en tope. Izquierdo MACHO conserva extremo trasero sobre cama para que carril nazca apoyado (invertirlo crearía saliente). Sin cambiar geometría ensamblada, encajes ni extracción. Visor/export/instrucciones actualizados, nombres `v4-front-down-right` / `v4-rear-down-left`. Check y 27 pruebas pasan (incluye secciones por capas); navegador verifica ZIP y descargas individuales. Pendiente laminado/impresión del juego completo; sin commit/push.

- 2026-11-27 · usuario valida cupones V2 (ancho/enrase/encaje) y pide juego completo + gancho desmontable. Elegido explícitamente agujero sólo en tramo central IZQUIERDO: derecho hembra se desliza hacia delante y no puede transmitir extracción sin bloqueo nuevo. Juego por filas (referencia: 6 tramos; superiores 111,95 mm, demás 109,55 mm), encajes V2 conservados. Ranura frontal 3,6×12 mm y alojamiento tras pared de 3 mm debajo del milano; gancho plano de 2,8 mm entra, baja 7 mm y tira; para soltar, empujar/subir/sacar. Pendiente prueba física de acceso, resistencia y extracción con conjunto vacío. Usuario confirma orientación: extremo TRASERO en cama, carriles verticales; 3MF `v3-rear-down`, gancho plano. Diálogo ofrece Complete side trims, Extraction hook, ZIP con 7 modelos e instrucciones y descargas individuales. Exports generales del proyecto aún excluyen remates. Sin commit/push.

- 2026-11-27 · usuario prueba remates V1: diferencia de ancho visible (~2,4 mm) y saliente frontal de 2 mm, ambos rechazados. V2 centra cuerpos de shells (sin incluir macho exterior al centrar): espacio frontal 7,1 mm/lado y cuerpos de remate iguales de 6,6 mm en referencia; conector derecho ocupa 2,4 mm dentro del remate hembra. Capacidad reserva margen más allá del macho derecho aun con cuerpos centrados. Eliminada geometría Y=-2..0, sin desplazar perfiles/topes; frontal nominal Y=0. Nombres export `v2-flush` para distinguir cupones. Mantener entrada izquierda desde atrás/derecha desde delante. Check, 23 pruebas y flujo navegador de descarga pasan. No cambiar shells ni afirmar resuelto sin nueva prueba física. Sin commit/push.

- 2026-11-26 · remates con encaje real por petición usuario: sustituyen perfiles con cinta por cuerpo macizo estrecho de 35 mm de profundidad y cara frontal de 2 mm. Izquierdo macho (`jointProfile`), derecho hembra (`shelfSocketProfile`), compatibles geométricamente con shells sin modificar; tope frontal existente a 10 mm. Izquierdo entra desde atrás y derecho desde delante: probar sobre shell suelta. Cupón ahora 40 mm (perfil de 30 mm más margen), centrado en conector; opción tramo de fila conservada. Impresión sobre cara lateral exterior, orientación compartida visor/export con control de volumen. 23 pruebas pasan, incluidas interferencias/recorrido/tope/3MF, y navegador verifica visor/descarga. No afirmar validación física ni laminado. Pendiente confirmar ajuste y deslizamiento por usuario; sin commit/push.

- 2026-11-26 · prueba imprimible de remates: `Inspect / print side trims` abre visor aislado con perfiles L reales y export individual 3MF (group3mf). Cupón 30 mm por defecto o tramo de una fila (109,55 mm en referencia), cara frontal de 2 mm sobre cama, retorno exterior de 12 mm × 1,2 mm; cinta removible provisional en separación de 0,5 mm, sin encaje en shells ni sujeción definitiva. Geometría compartida con vista del hueco, exports generales aún los excluyen. Comprueba volumen de impresión del módulo seleccionado. 20 tests de store + 2 de geometría/3MF y flujo navegador de visor/descarga pasan. Pendiente laminado, impresión, ajuste y adhesión por usuario; sin commit/push.

- 2026-11-26 · remates laterales: retícula del hueco centrada horizontalmente en 2D/3D contando conector derecho; celdas estables al quitar/agregar módulos. Primera propuesta visual activable `Side trims · prototype`: caras frontales de 2 mm, separación de 0,5 mm al mueble, derecha cubre conectores. Sin fijaciones ni particiones imprimibles todavía; excluidas de selección, JSON y exports. 20 pruebas del bloque pasan y prueba navegador 2D/3D/toggle correcta. Pendiente revisión visual usuario y diseño mecánico; sin commit/push.

- Plates KALLAX · solicitud de agrupación de33placas desarrollada2026-11-29; ver nota superior. Pendiente revisión usuario. Objetivo orientativo4placas corregido a5 en ejemplo380/250 por límites físicos de las secciones del cajón doble.

- v1.2.41 (2026-11-26): usuario autoriza commit/push del bloque KALLAX/planner y sistema visual. Corrección final: referencia KALLAX en inspector y reserva explícita de100 px+separación para cubo, evitando tapar botones de cámara en Selected module; pruebas1280/1920 pasan. Incluye opciones globales/custom, conversión simple/doble y temas/densidades. Sin cambios en interfaces de shell impresas; milano pasante sólo estudio futuro. Validación física de nuevas combinaciones pendiente. Suite unitaria:365 pasan,1 omitida y3 fallos históricos de volumen; check y pruebas navegador correctos.

- 2026-11-26: sistema visual aplicado por petición usuario a New · Beta: claro blanco/gris + azul, oscuro carbón; Density balanced14/36 y compact13/32 persistente e independiente del proyecto. Tokens compartidos, inputs/selects homogéneos y de ancho completo, acciones iguales con reducción hasta12px y luego filas, Export parts con medidas estructuradas y ayudas de acción sobre botón (hover/foco/pulsación larga). Classic conservado. Check/build correctos;17 pruebas navegador pasan (4 nuevas de temas/densidades,7 interfaz/canvas y6 editores/táctil), incluidos canvas1280/1920 sin cambios de tamaño/remontaje. Suite unitaria365 pasan,1 omitida y3 fallos históricos de volumen. Revisión visual usuario pendiente; sin versión/commit/push. Ver [guía](docs/design/ui-guidelines.md).

- 2026-11-26: usuario fija homogeneidad del sistema: fondos comunes de inputs/selects, ancho total por celda, botones100%/50–50 según fila con texto adaptable y salto de fila al mínimo; ayudas integradas sin `?` lateral y medidas Export parts sin cortes arbitrarios. [Reglas](docs/design/ui-guidelines.md) resumidas en AGENTS. Catálogo actualizado para revisión; escala/densidad pendientes. App aún no migrada a estas reglas; sin commit/push.

- 2026-11-26: alineación en vista3D sustituye desplegable poco visible por botones Front aligned / Rear aligned siempre visibles, activo azul y grupo con borde/fondo. Pendiente revisión visual usuario; sin commit/push.

- 2026-11-26 próximo cambio a estudiar: abrir alojamientos hembra del milano de shell hasta el frontal para permitir desplazamiento longitudinal de módulos completos. Usuario acepta estudiar pérdida de alineamiento a cambio de configurabilidad. No implementado ni validado; conservar interfaz impresa hasta decidir. Ver [alcance y comprobaciones](docs/plans/shelf-storage.md#alojamientos-pasantes-hasta-el-frontal--propuesta-2026-11-26).

- 2026-11-26: usuario elige alineación como opción de vista3D: Front aligned (default) / Rear aligned. Trasera desplaza conjunto completo según shell más larga con1,5 mm detrás; no retranquea piezas individuales ni rompe plano frontal. Cambio de largo global deja hueco visible delante. Sin efecto en datos/export. Pendiente revisión usuario; sin commit/push.

- 2026-11-26: Project options en panel lateral: largo y ventana se aplican directamente a todos al cambiar (usuario descarta botón Apply redundante). Cada cambio modifica sólo esa opción y fija default de nuevas piezas. Custom length/window por cajón explícitos; cambiar opción global reemplaza esa personalización, conserva la otra. Valida todos antes de mutar; JSON conserva opciones, marcos mantienen snapshots. Pendiente revisión usuario; sin versión/commit/push.

- 2026-11-26: usuario descarta alinear al fondo por interferir con inserción del cajón. Conjunto3D conserva frontales alineados; retirado ensayo de retranqueo. Visibilidad de largos distintos pendiente de decidir (vista lateral/corte), sin alterar montaje.

- 2026-11-26: alta desde hueco/vista individual deshabilitada si el candidato real no cabe (simple/doble comprobados por separado); guardia antes de mutar. Módulos ya fuera permanecen visibles en bloque de alto contraste con Select/Delete por fila; Delete selected drawer y confirmación explícita. Pendiente revisión usuario; sin versión/commit/push.

- 2026-11-26: controles Shelf Storage con contraste común (Classic/New, claro/oscuro), bordes/foco/hover y acciones principales azules. Navegación sticky explícita KALLAX overview / Selected module en lugar de toggle difícil de encontrar. Footer separa alta de cajones/selección; Inspect selected module sustituye botón con nombre largo. Pendiente revisión visual usuario; sin versión/commit/push.

- 2026-11-26: KALLAX reference restablece sólo medidas del hueco, conserva fitting margin. Antes imponía2 mm frente a1,5 inicial y pasaba3→2 filas (331,05+4=335,05>335). No se borraban módulos: sólo cambiaba simulación de repetición. Pendiente validación usuario; sin commit/push.

- 2026-11-26: usuario valida mejora visual de Check opening fit. Marco fuera del hueco medido (antes stroke centrado invadía4 mm) y contornos de módulos hacia dentro, sin superponerse al mueble. Medidas/cálculo/holguras/export intactos; check correcto. Sin commit/push.

- 2026-11-26: merge compara valores efectivos (defaults/orden de claves no bloquean) y muestra vecinos con diferencias concretas, incluidos Identification window y largo, en lugar del aviso genérico. No elimina ajustes distintos silenciosamente. Pendiente revisión usuario; sin commit/push.

- 2026-11-26: acciones Split into two single drawers / Merge with vecino compatible en vista del hueco. Conversión conserva profundidad y configuración; singles usan asa estándar, doble divisor/asa ancha/dos ventanas si habilitadas. Unión sólo de vecinos horizontales con configuración coincidente; errores no mutan proyecto. Posiciones por celda guardadas en módulos tras conversión, sin desplazar otros ni rellenar huecos anteriores con piezas convertidas. Pendiente validación usuario; sin versión/commit/push.

- 2026-11-26: Cards and label conserva apertura manual al modificar Identification window y demás parámetros. Sustituido open derivado de geometría por estado enlazado; defaults sólo al cambiar módulo/modo prototipo. Pendiente validación usuario; sin commit/push.

- 2026-11-26: añadido clic directo en módulos de vista3D mediante rangos de triángulos, resaltado azul del seleccionado y filtro de arrastre >5px. Mueble excluido de selección; selector accesible conservado.13 pruebas pasan (incluyen identidad/rangos de caras). Prueba interactiva pendiente: navegador quedó sin acceso a localhost al recargar; servidor responde200 desde workspace. No dar por validado hasta probar usuario. Sin commit/push.

- 2026-11-26: hueco con selector2D/3D, 3D inicial con geometría real de shells/cajones/asas, mobiliario sólo contextual sin export. Selector de cajón en3D; clic directo en2D. Ventanas/cantidad/asa/color reflejados en esquema y geometría reactiva; caché por variante conserva colores por polígono tras transformaciones JSCAD.13 pruebas de store/geometría/persistencia pasan; navegador verificado. Pendiente revisión usuario; sin versión/commit/push.

- 2026-11-25: vista frontal del hueco KALLAX como entrada, selección de cajones conectada al editor y retorno a3D sin desmontar canvas. Alta/baja redistribuye desde abajo; módulos incompatibles/sobrantes quedan listados con motivo. Nuevo proyecto desde menú:10 simples+1 doble reales con perfil de referencia impreso, existentes intactos; preset explícito sólo si vacío.12 tests store/persistencia/cabida pasan; navegador muestra11 cajones sin solapes. Pendiente revisión usuario; sin versión/commit/push. Largo global y agrupación de exports pendientes.

- 2026-11-25: identificación IKEA KALLAX y hueco de referencia335×335×390 mm visibles al crear/abrir Shelf Storage; referencia compartida con comprobador de cabida. Otras estanterías sin compatibilidad confirmada. Sólo interfaz, sin modificar geometría/proyectos. Pendiente revisión del usuario; sin versión/commit/push. Siguientes pasos: vista del hueco con10 simples+1 doble, largo global con excepciones explícitas y export agrupado por variante/cantidad.

- 2026-11-25: usuario valida en app y autoriza commit/push del bloque v1.2.40: profundidad de aberturas Card Divider independiente/Card Storage, defaults pared/suelo Card Storage1,5 mm y colores del visor. Integrado con main conservando cotas por pieza de Shelf Storage. Check/build correctos; suite con2 workers/timeout30s:357 pasan,1 omitida,3 fallos históricos de volumen en defaultProjectGeometry documentados en la integración anterior. Validación física pendiente.

- 2026-11-24 nuevos cajones dobles: asa ancha y dos ventanas activadas por defecto, incluso al copiar configuración de un simple. Existentes intactos. Nuevos simples restablecen asa normal/una ventana.11 tests del store y check correctos; usuario autoriza commit/push a main.

- 2026-11-24 estantería integrada y subida a main en a8734d6, release1.2.39; conserva cambios Card Storage de main59a9f43. Check y build pasan; suite con2 workers/timeout30s:354 pasan,1 omitida,3 fallos de volumen en defaultProjectGeometry reproducidos idénticos en main59a9f43 (no regresión). Cloudflare Pages detecta commit y despliega (no se observan runs Fly). Carpeta principal tiene cambios ajenos sin commit y se mantiene intacta.

- 2026-11-24 usuario informa prueba de cajón exitosa y autoriza tabique hembra7 mm también en doble; dos perfiles/machos/holguras conservados. Separador longitudinal doble extendido hasta trasera del frontal, cerrando hueco previo del área del asa por debajo de su asiento. Shell y envolvente intactas. Validación física de estos cambios del doble pendiente; sin commit.

- 2026-11-23 cajón doble en impresión por el usuario; pendientes calidad de impresión, montaje de ambos milanos y deslizamiento en shell. Probar vacío y con carga. Se conserva tabique8 mm.

- 2026-11-23 usuario confirma buena impresión del cajón simple con tabique hembra Dovetail reducido a7 mm y resistencia inicial aparentemente buena. Pendiente prueba con cartas cargadas prevista hoy; no dar por validada aún resistencia bajo carga/durabilidad. Doble sigue con8 mm.

- 2026-11-22 usuario confirma impresión de shell doble y encaje perfecto con módulos previamente impresos; compatibilidad exterior2×1 validada físicamente en este ensayo (foto en conversación). Cajón con tabique hembra reducido pendiente de impresión:7 mm sólo en simple, doble sigue8 mm. No implica validación de carga/flexión del conjunto doble.

- 2026-11-22 doble:1/2 ventanas (dos sólo con separador longitudinal) y asa normal/ancha. Puente/trasera continuos, lengüetas sólo dentro de sockets reales. Corregidos import intersect ausente que bloqueaba previews y valor numérico/string del selector.39 tests de geometría/fabricación pasan; navegador confirma dos ventanas/asa147,96 mm y preview módulo5 bandejas. Shell/retícula intactas; impresión/encaje nuevas variantes pendientes.

- 2026-11-21 separar Preview module plates (sólo seleccionado, shell/cajón/asa/llaves) de Preview complete project plates bajo Complete project. Ambos reutilizan planificación3MF; visor identifica alcance/nombre. Navegador: simple3 bandejas, proyecto con doble8; revisión usuario pendiente.

- 2026-11-21 ensayo autorizado en cajón simple completo: tabique hembra Dovetail8→7 mm, perfil/macho/holguras y envolvente conservados. Preview, export y espacio de cartas comparten medida. Doble permanece8 mm hasta validar. Descargar Drawer completo con Dovetail para imprimir; pendiente prueba física nocturna.

- 2026-11-21 cajón doble Dovetail pasa a dos perfiles iguales al simple, centrados a1/4 y3/4 del ancho. Conserva tabique, envolvente, holguras y orientación; simple y shells intactos. Reexportar ambos tramos del doble: no emparejar con revisión previa de un encaje central. Pendiente montaje e impresión físicos.

- 2026-11-21 preview de cartas repartida en huecos útiles antes/después del tabique Dovetail, con holgura y cantidades enteras por compartimento. Capacidad estimada descuenta la unión. Pendiente revisión visual del usuario.

- 2026-11-21 vista de conjunto usa los tramos y llaves del cajón ensamblados al activar partición, en vez del cajón base sin uniones. Cambiar Dovetail/Lap and keys refleja tabique transversal, también al extraer y en vecinos. Revisión visual del usuario pendiente.

- 2026-11-21 módulo doble2×1 mediante Add double drawer. Comparte paso de celda y altura con singles, conectores arriba/abajo por celda. Interior con o sin separador longitudinal; ambos permiten Dovetail (con tabique transversal) o Lap and keys. Cambiar interior conserva ensamblaje elegido, por petición del usuario. Shell doble12 llaves por junta. Marcos referencian cellWidth al sincronizar desde doble. Pendiente validación física de flexión/carga de techo y suelo dobles, encajes y montaje.

- 2026-11-21 muestra de frontal cerrado con asiento/clip real, ancho/alto completos y25 mm de fondo. Botón Closed front fit test3MF bajo Drawer en Export parts. Descargada para Kallax Poker72×25×101,85 mm. Usar asa existente y orientación suelo abajo; prueba física pendiente.

- 2026-11-21 frontal sin ventana aligerado a2,4 mm (o drawerWall si mayor) salvo banda superior del asiento del asa. Refuerzo crece con transición45° y conserva2,4 mm de raíz bajo la lengüeta. Misma envolvente y asa; revisión/impresión de variante cerrada pendientes.

- 2026-11-21 Export project colocado justo encima de Export parts. Preview all plates muestra todas las bandejas con bases y cuerpos coloreados usando las mismas posiciones del3MF; Back to module recupera vista individual. Comprobados controles y disposición en navegador con Kallax Poker (3 bandejas).

- 2026-11-21 export de proyecto completo3MF con bandejas Bambu identificadas por módulo/conjunto. Shell2 tramos incluye8 llaves. Usa volumen del cajón seleccionado o primero y distribuye en más bandejas si hace falta. Incluye JSON del proyecto. Open Frame380 excede altura250 y se avisa. Configuración genérica0,4/PLA para abrir contenedor, seleccionar impresora/material antes de laminar. Pruebas de import/export BambuCLI2.6.1.55 conservan7 bandejas/33 cuerpos del proyecto de referencia. Revisión GUI usuario pendiente.

- 2026-11-21 usuario valida encaje de ocho shells con sus cajones y asas. Ventana opcional accesible sin desbloquear prototipo: frontal cerrado conserva alojamiento corto del asa, misma shell/paso/asa y capacidad que variante con ventana. Pendiente prueba física del frontal cerrado.

- 2026-11-21 corregir color de preview de conjuntos: colores azul/gris por tramo, llaves doradas, asa conserva su color. La combinación anterior perdía colores de polígonos al copiar geometrías sin color global. Pendiente revisión visual usuario.

- 2026-11-21 orientar primer tramo de shell sobre boca y último sobre trasera para dejar ambas juntas de llaves arriba. Preview y export comparten orientación. Pendiente revisión de laminado del primer tramo con labios interiores creciendo desde la boca.

- 2026-11-21 ensayo UI de conjuntos de fabricación: una vista y descarga3MF por Shell/Drawer/Handle. Incluye todos los tramos y cantidades de llaves por conjunto, cotas de cada tramo y profundidad en nombre. Preview/export comparten distribución con6 mm entre objetos. Si necesita varias camas se indica número y se colocan grupos separados para ordenar en slicer. Pruebas geométricas/export correctas, revisión visual y apertura Bambu pendientes.

- 2026-11-21 usuario valida shell con holgura adicional de0,1 mm por flanco en hembras: montaje mucho más sencillo y unión sigue siendo muy buena. Ajuste de encaje validado físicamente.

- Dovetail es la unión predeterminada para cajones nuevos y la selección inicial del proyecto Kallax. Lap and keys sigue como alternativa. Se retiran las llaves pasantes del selector durante el prototipo.

- Proyecto de referencia InsertForge Kallax 4×3 Vertical v1 en `static/projects/kallax-4x3-vertical-v1.json` y en el catálogo de proyectos. Incluye ambos cajones de 380 mm y Open Frame 2×2 con paso compartido. El ensayo y repuesto de 390 mm pertenecen al historial de prototipos. Pendiente confirmación física de cierre para el milano.

- Profundidad inicial de nuevas shells: 380 mm. El módulo de 390 mm conserva su configuración para exportar un tramo trasero de sustitución 10 mm más corto. El frontal ya impreso conserva su plano de junta. Pendiente comprobar la sustitución impresa.

- 2026-11-15 ensayo de tabique fijo con milano vertical para cajón partido. Selector Divider dovetail y dos probetas 3MF en configuración de impresión. C+F sigue disponible y la shell usa llaves con asiento. Ensayo de holgura: hembras de shell y marco +0,1 mm por flanco, igual profundidad y paso. Compatibilidad con shells anteriores obligatoria salvo decisión explícita. Pendientes laminado, ajuste con dos vecinas y prueba de flexión del tabique.

- 2026-11-15 ensayo con cinco shells y varios cajones: los milanos entran ajustados, sobre todo contra dos vecinas. Probar alivio lateral del alojamiento sin profundizar ni cambiar el paso. La unión C+F funciona bien en shell y se conserva en cajón como opción. Candidatos para cajón: monobloque plano si cabe y solape pegado que abrace fondo y laterales para camas pequeñas. Pendiente definir e imprimir probetas. Ver [plan](docs/plans/shelf-storage.md).

- 2026-11-01 proteger configuración del sistema en UI: contenido/etiqueta/headroom/espesores/holguras/conexiones y presets sólo tras Unlock prototype settings por módulo; por defecto información. Longitud, nombre, color y fabricación siguen editables. Nuevos cajones copian parámetros del seleccionado o primer cajón (snapshot independiente); proyectos existentes intactos. No es aún un resolver de unidad fija ni estándar congelado. Revisión visual usuario pendiente, sin commit.

- 2026-11-01 usuario reporta rotura fácil del clip flexible trasero del asa. Ensayo: grosor0,8→1,2 mm hacia vaciado posterior, conservando cara de acoplamiento, resalte y bolsillo del cajón; lengüeta de carta1,4 intacta. Sólo asa nueva, sin cambiar shell/cajón/retícula. Más rigidez: inserción, flexión y durabilidad pendientes de nueva prueba física. Sin commit.

- 2026-10-31 usuario confirma cajón completo lleno de cartas enfundadas: caben y el peso se nota pero permite meter y sacar sin problemas. Espacio con fundas y deslizamiento con carga validados en este ensayo, además del montaje del cajón y robustez/encaje de shell con llaves ya probados. Durabilidad con uso continuado no evaluada; no implica congelar interfaz ni carga máxima especificada.

- 2026-10-31 usuario valida impresión y montaje del cajón con llaves del suelo insertadas desde el interior: facilita mucho el ensamblaje y queda bien. Encaje revisado validado físicamente; siguen pendientes carga, deslizamiento con peso y espacio libre con cartas enfundadas. Sin cambios de geometría ni commit.

- 2026-10-31 usuario precisa pendientes del cajón completo: prueba de carga, deslizamiento y comprobación del espacio libre real con cartas enfundadas dentro, además del nuevo asiento interior de llaves del suelo. Shell dividida con llaves ya validada en encaje y robustez.

- 2026-10-31 usuario valida impresión de shell dividida con llaves: encaje excelente y robustez del conjunto satisfactorios. Dar por probado ese ensamblaje de shell en el ensayo realizado. Cajón con llaves de suelo desde interior, carga y deslizamiento siguen pendientes. No se modifican geometrías ni se congela la interfaz.

- 2026-10-31 prueba del usuario detecta asiento inferior suspendido en tramo delantero. Llaves del suelo C+F invertidas: inserción desde interior hacia abajo, cabeza retranqueada0,1 bajo superficie interior; muestras y preview comparten orientación. Misma envolvente/solape/llaves sueltas; reexportar ambos tramos, alojamientos nuevos incompatibles con pareja anterior. Pendiente laminado y validación física; sin commit.

- 2026-10-30 usuario solicita simplificar descargas: una sola sección Export parts con shell/cajón/asa/llaves y cantidades, sin muestras, kits ni previews de muestras en UI. Selector de fabricación filtrado igual; geometría/generadores de prueba conservados para reproducir ensayos. Sin cambiar medidas ni configuración C+F del proyecto; revisión visual usuario pendiente, sin commit/push.

- 2026-10-29 usuario valida facilidad de montaje de nueva muestra con llave inferior; siguiente prueba cajón completo380 mm. Proyecto abierto `Card drawer 1` seguía en F original al activar split (C+F sólo estaba en módulo390). Se selecciona explícitamente C+F+floorKeys en380 y se muestra Preview depth joints; sin cambiar medidas, color ni perfiles. Configuración y export de ese módulo ya generan solape y6 llaves de cajón. Validación visual usuario/carga completa pendientes. Sólo ajuste del proyecto abierto y nota operativa, sin cambios de código ni commit.

- 2026-10-29 llaves inferiores C+F añadidas como opción explícita `floorKeys` (fallback false para reproducir muestras previas): requiere suelo≥2, dos por junta desde abajo, cabeza0,1 mm retranqueada. Alojamientos en franjas de suelo completo con1,5 mm de material fuera del bolsillo, solape entre franjas; no tallar asiento en labios0,95. Muestra combinada42 mm con1 llave lateral+1 inferior; kit3MF4 cuerpos y nombre `floor-keys-4-parts`. Misma envolvente/paso. Ensayo físico/laminado/carga pendientes; no commit/push.

- 2026-10-29 usuario autoriza suelo cajón1,7→2 mm y crecimiento explícito shell+0,3, conservando huecos/holguras. Paso80,2×109,55; shell82,6×111,95; 4×3=323,2×331,05; referencia335 deja3,95 vertical total (visor1,5 por cara, con2 por cara faltan0,05). C+F labios0,95/hueco0,1; actualizar ambos cajones y Open Frame explícitamente. Usuario valida shells anteriores3,6 (6 mm libres sobre milano en su estantería) y muestra C+F pegada resiste tirón manual fuerte; no inferir retención sin adhesivo ni carga/flexión del conjunto. Impresión nueva/carga siguen pendientes; sin commit/push.

- 2026-10-29 C+F experimental implementado para prueba pequeña: solape central fondo12 mm con labios0,8/holgura0,1 en suelo1,7; llaves con cabeza0,8/asiento0,9 que detiene inserción. Shell usa llaves con asiento; cajón2 tramos, delantero suelo abajo y trasero extremo trasero abajo. Sin cambiar retícula/hueco útil. Selector explícito conserva F original. Muestras combinadas de esquina30 mm + llave, placa3MF de3 cuerpos y vista de montaje; pruebas físicas/carga/retención pendientes. Preparación de malla sólo al export para unir T-junctions de asientos. Ver [plan](docs/plans/shelf-storage.md). No congelar ni commit/push.

- 2026-10-29 intercambio autorizado sin cambiar envolvente shell: retirar carriles inferiores0,5 y aumentar suelo cajón1,2→1,7. Opción `bottomTracks` (fallback histórico true); preset3,6 usa suelo1,7/sin carriles y acción explícita para aplicar intercambio a módulos anteriores. Laterales2 mm y labios de captura conservados, igual retícula/piso útil/posición de asa; exportar shell+cajón nuevos, el cajón más grueso no está destinado a shells antiguas con carriles. Marcos no requieren cambio. C+F/tope de llave siguen pendientes, no implementados en este ajuste. Pendiente deslizamiento/impresión y carga, sin commit/push.

- 2026-10-29 división en profundidad iniciada por usuario: volumen impresión X/Y/Z+margen por cajón, llaves impresas de doble milano enrasadas (8 shell/4 cajón por junta), juntas desplazadas y muestra A/B pequeña. Conserva ancho/alto/retícula/hueco útil; activación explícita, export por tramo/llave con cantidades, preview por pieza/cama y juntas. Fondo1,2 del cajón sin encaje de flexión: carga/ciclos/alineación y retención por fricción pendientes de ensayo; no congelar diseño. Ver [plan](docs/plans/shelf-storage.md#división-en-profundidad-para-impresión--ensayo-2026-10-29). Sin commit/push.

- 2026-10-29 usuario valida impresión de shells y encaje nuevo de asa (retirada difícil aceptada); carga de cajón completo pendiente. Autoriza techo 3,6 mm igual a suelo/laterales, respaldo socket 1 mm conservado. Paso80,2×109,25; conjunto4×3=323,2×330,15. Referencia Kallax335×335 según capturas aportadas y medición física (~15 mm libres en ancho sin milano). Preset y preview actualizados, marco abierto sincronizado explícitamente; retícula vertical cambia respecto a ensayo3,2. Pendiente impresión/revisión de techo nuevo, sin congelar interfaz ni commit/push.

- 2026-10-28 actualización explícita de marcos autorizada: `Update all frames` desde cajón y `Update from reference drawer` en editor de marco copian paso y profundidad actuales, conservando filas/columnas/grosor/nombre. Ensayo actual paso80,2×108,85; marco2×2 cuerpo160,4×217,7 y envolvente162,8×220,1. Proyecto abierto sin marcos, se recrea2×2 desde cajón de referencia. Sin migración silenciosa ni commit/push; pendiente revisión usuario/impresión.

- 2026-10-28 usuario autoriza ensayo 3,6 mm suelo/laterales/trasera y 3,2 techo, mínimo tras hembra 1 mm. Nuevo preset explícito `Trial 3.6 / 3.2 + handle fit`; 4×3=323,2×328,95, margen inicial visor 0,5 por cara. Ensayo impreso de asa anterior reporta demasiado juego: ajuste nuevo 0,12 mm por cara (antes0,25), clip trasero integrado 0,8 mm con resalte rampado0,3 y alojamiento0,35 en respaldo; retirada elástica hacia arriba, sin herrajes. Cambia pareja cajón/asa y paso shell; snapshots marcos anteriores intactos. Valores antiguos siguen disponibles por defaults/fallback. Pendiente impresión del nuevo ensayo; sin commit/push.

- 2026-10-28 usuario confirma que nueva prueba impresa compacta ha ido bien. Solicita estudiar igualar techo/derecha al suelo/izquierda (3,8 mm). Con mismo interior, añadir 1,8 mm por unidad eleva 3 filas de 325,95 a 331,35 mm; 4 columnas pasan de 317,6 a 324,8 mm. El ancho cabe pero la altura supera referencia Kallax 330 mm. Pendiente decisión de ajuste manteniendo unidad/compatibilidad; sin cambios geométricos todavía. Validación no implica carga sostenida de segundo piso.

- 2026-10-27 usuario autoriza commit de todos los cambios pendientes como `Modular drawer prototype v0.1` (app 1.2.35). Incluye modo estantería, módulos/cajón/asa/marco, simulación Kallax y compacto 4×3. Check sin errores/avisos, build correcto y 70 tests focalizados (31 estantería +39 store general); build mantiene aviso de fuente RavenHell ausente. Estado de pruebas y diseño en [plan](docs/plans/shelf-storage.md). Próximo: validar nueva impresión compacta con carga; fijar unidad exterior común independientemente de ventana/contenido; comprobar compatibilidad de marcos. Encaje original de milanos validado por usuario, nueva geometría aún pendiente. Sin push solicitado.

- 2026-10-27 labios planos: sección rectangular con caras superior/inferior planas; grosor de raíz conservado hasta punta (4,9 mm en compacto). Holgura inferior 2 mm y envolvente/paso sin cambios; apoyo superior preparado geométricamente para nivel futuro, sin validación de carga sostenida. Sin cambiar orientación/export. Asa opcional con rebaje de dedos aplazada, deberá respetar misma unidad. Pendiente usuario/impresión. Sin versión/commit/push.

- 2026-10-27 regla de sistema aclarada: una unidad debe mantener las mismas medidas exteriores/paso y conexiones tenga o no carta, ventana u otros interiores. No crear variantes de altura por frontal. Módulos mayores = múltiplos del paso común. Medidas actuales aún de prueba, sin interfaz congelada. Pendiente adaptar resolver actual (todavía deriva tamaño del contenido/ventana) a retícula común antes de fijar estándar; no se ha cambiado geometría en esta aclaración. Ver AGENTS.

- 2026-10-27 compactación para 12 en Kallax: lenguas/faldón 8 mm; retirados 4 mm heredados por lado y sobrealtura antigua 2,65 mm; etiqueta apoya sobre suelo del cajón; pistas 0,5 mm. Shell asimétrica: mínimo 3,8 mm sólo en suelo/izquierda con hembras; techo/derecha/trasera usan espesor solicitado. Botón `Compact for Kallax`: shell 2, suelo cajón 1,2, paredes 2, holgura deslizamiento 0,5/cartas 1, headroom 1. Con carta 66×91 y etiqueta Premium completa: paso 78,8×107,85, conjunto 4×3 317,6×325,95 mm; cabe en 330×330 con margen 2 mm por cara. 31 tests y check correctos; incluye colisiones de extracción, vecinos y retención de huecos. Perfil/tolerancia de milanos conservados, retícula cambia; marcos anteriores no actualizados. Pendiente usuario y ensayo físico de versión ligera. Sin versión/commit/push.

- 2026-10-27 siguiente prueba de lengüeta: usuario pide 1,4 mm; canal mínimo 1,9 mm con holguras conservadas. Puente/trasera 2,4 mm; frontal mínimo 6,7 mm y pasos exteriores sin cambios. Pendiente ensayo impreso y revisión usuario; sin versión/commit/push.

- 2026-10-27 lengüeta de carta aligerada: anterior 2,4→1,8 mm, puente y rama posterior conservan 2,4 mm. Canal mínimo 2,9→2,3 mm (0,25 por cara), frontal 7,7→7,1 mm; misma envolvente/paso exterior y mayor profundidad útil. Pendiente revisión del usuario e impresión del asa. Sin versión/commit/push.

- 2026-10-27 corrección del respaldo rojo señalado por usuario: recuperada toda la franja superior posterior de etiqueta hasta h−2,65 mm (puente 2,4 + holgura 0,25). Asa U abraza ese respaldo: lengua anterior entra en canal de carta ensanchado a mínimo 2,9 mm, posterior sólo 12 mm, eliminada prolongación compensatoria de 10 mm y extremos macizos innecesarios. Apoyo ahora continuo en respaldo, incluidos extremos. Frontal mínimo 7,7 mm; capacidad recalculada por +1,5 mm de profundidad reservada. Carta no recibe apoyo ni queda tapada. Pendiente revisión usuario/impresión. Sin versión/commit/push.

- 2026-10-27 asa en abertura con escalones: reserva carta Premium completa bajo faldón 12 mm, separación 0,85 mm nominal / 0,6 mm tras apoyo. Dos apoyos laterales 3 mm, canal de carta libre; extremos cerrados del asa transmiten apoyo y rama posterior prolongada 10 mm transmite tirón. Se elimina margen lateral arbitrario 9,8 mm de etiqueta: ancho mínimo = funda +0,6+2 paredes. Revisión dimensional explícita: ancho menor y altura mayor; no intercambiable con shells antiguas ni snapshots de marcos anteriores. Perfil/holgura de milanos probados conservados. Pendiente revisión usuario y prueba física. Sin versión/commit/push.

- 2026-10-27 asa compacta implementada: tirador L de 12 mm sustituye cuña 25 mm. U central entre laterales intactos, asiento 2,65 mm sólo en borde frontal central; puente superior enrasado. Carta Premium baja 1 mm, conserva altura útil y holgura bajo puente. Asa invertida sobre cara superior plana, sin puente suspendido. Shell y paso conservados para impresiones existentes; reducción de ancho/ventana sigue pendiente. Cambia pareja cajón/asa: exportar ambos nuevos. 25 pruebas focalizadas correctas; pendiente revisión usuario, laminado y prueba física. Sin versión/commit/push.

- 2026-10-27 eliminar módulos: botón × por pieza en lista y confirmación inline Remove/Cancel. Conserva selección superviviente, permite lista vacía y guarda estado. Asa compacta en L y reducción de ancho siguen propuestas pendientes, no implementadas; visor mantiene cuña anterior. Pendiente revisión usuario. Sin versión/commit/push.

- 2026-10-27 prueba física del usuario: dos shells impresas encajan muy bien; perfil/holgura de milanos de 30 mm validados en esa muestra. Shell percibida excesivamente fuerte y ancha. Cajón aún pendiente de imprimir/probar. Auditoría: separación lateral conserva 4 mm extra por lado de antiguos hombros retirados; ventana impone ancho 75,8 mm; paneles forzados a mínimo 3,8 mm por alojamiento. Prioridad: compactar/anivelar material sin reducir huecos de cartas/fundas ni alterar perfil de milanos validado. Revisar compatibilidad de pasos antes de cambiar dimensiones. Sin cambios geométricos en esta revisión.

- 2026-10-27 marco abierto: nuevo módulo `Open frame`, por defecto 2×2, fuera de Layer. Snapshot de paso/ancho/alto y profundidad del Card Drawer seleccionado; columnas/filas, profundidad y pared editables (8 mm inicial). Conector por celda en perímetro, macho arriba/derecha, hembra abajo/izquierda; perfil compartido de 30 mm. Pieza única con export STL/3MF (group3mf), orientación trasera/Z=0 y huella visibles. Sin división de impresión aún. 24 tests focalizados correctos (vecinos en 4 caras, export y snapshot/persistencia); check correcto. Pendiente revisión usuario, prueba de encajes en curso y ensayo de carga. Sin versión/commit/push.

- 2026-10-27 simulación de estantería: botón `Try in a shelf`, frontal a escala con repetición del módulo actual y sección lateral con tirador. Hueco Kallax de referencia 330×330×390 mm editable, margen 2 mm por lado; cuenta paso ensamblado y conectores expuestos. Muestra filas/columnas, capacidad, sobrantes y desbordamiento en profundidad. No altera piezas/exports; canvas permanece montado. 17 pruebas focalizadas y check correctos; pendiente revisión del usuario. Sin versión/commit/push.

- 2026-10-27 segunda ampliación de milanos: usuario considera insuficiente 9/12 mm. Base/cabeza pasan a 27/30 mm (aprox. un tercio del ancho actual), manteniendo altura, pendiente y holgura. Macho/hembra coordinados; sustituye la medida anterior. Pendiente revisión del usuario y ajuste impreso; sin commit/push.

- 2026-10-27 colas de milano más anchas: base 6→9 mm, cabeza 9→12 mm, macho y hembra coordinados. Conserva altura 2,4 mm, pendiente de flancos, holgura 0,2 mm y pared residual mínima. Cambia compatibilidad con prototipos anteriores. Pendiente revisión del usuario/ajuste impreso; sin commit/push.

- 2026-10-27 raíz de labios: sección trapezoidal con cara inferior plana y refuerzo superior a 45°. Punta 2,4 mm; raíz 8,9 mm con configuración actual (se adapta al alcance). Conserva 2 mm sobre pared del cajón, recorrido y orientación de export. Pendiente revisión del usuario y ensayo impreso con carga. Sin versión/commit/push.

- 2026-10-26 labio sólo en shell: retirados rebordes exteriores del cajón por indicación del usuario. Labios interiores solapan directamente las paredes existentes, 2 mm por encima, empezando detrás de la transición frontal alta para permitir extracción. Sustituye el diseño anterior de hombros añadidos. Pendiente revisión del usuario e impresión con carga; sin commit/push.

- 2026-10-26 unión frontal/laterales: usuario señala debilitamiento por ranuras de montaje de asa. Eliminados todos esos cortes del cajón; frontal y laterales quedan continuos hasta arriba. Pasos de holgura en la rama posterior del asa, puente superior continuo; las propias paredes guían lateralmente. 19 tests focalizados y check correctos, incluidos muestreos de material real para paredes 1,2/2/4 mm. Pendiente revisión del usuario y carga impresa. Ver [detalle](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 etiqueta Premium: carta sin funda 63×88 recibe reserva de funda de 1,5 mm por borde (66×91) y holgura lateral 0,3 mm por lado. Ranura mínimo 1,4 mm (Premium de proyecto, mínimo 0,8 + 0,6 de holgura); labios/fondo 2,4 mm cada uno y frontal mínimo 6,2 mm, con U adaptada. Reserva y espesores efectivos visibles; capacidad recalculada sin comprimir cartas. 18 tests focalizados correctos; pendiente validación usuario/laminado/impresión. Ver [detalle](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 U continua/labio: asa superior abraza frontal entero con ramas anterior/posterior y cierres laterales. Retirada vertical (Explode actualizado); quitar antes de cambiar carta. Sin pestaña anti-elevación con cajón abierto; techo limita elevación cerrado. Labios capturan rebordes exteriores con 2 mm verticales/laterales de holgura y solape 2 mm. Hombros a 45°, fachada apoyada desde cama, asa impresa sobre puente de U con empuñadura inclinada. Mayor envolvente y reserva tras frontal explícitas; contenido intacto, capacidad recalculada. Pendiente validación del usuario/laminado/ensayo. Ver [detalle vigente](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 despiece de estantería: slider `Explode` en dos fases (0–70% extrae cajón, 70–100% desliza asa a la derecha y descubre anclajes). Solo preview; no cambia montaje guardado ni exports. Pendiente revisión del usuario. Ver [diseño](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 frontal compacto: ventana encastrada detrás del asa, sin sumar sus alturas. Ranura superior dentro de frontal mínimo 4,2 mm (labio 1,6 + hueco 1 + fondo 1,6); carta arranca 2 mm sobre el suelo. Asa lateral independiente conserva impresión tumbada y anclajes inclinados. Altura con configuración actual 137,6 → 108 mm; capacidad descuenta mayor espesor frontal. 15 tests focalizados y check correctos; pendiente revisión del usuario/impresión. Ver [detalle](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 rediseño modular: colas de milano longitudinales macho arriba/derecha y hembra abajo/izquierda (vistas desde delante), entrada trasera y extremo frontal ciego. Usuario elige primer ensayo sin seguro trasero: hembra aún puede deslizar hacia delante para desmontar. Frontal con carta identificativa por ranura superior, tirador independiente coloreable y montaje lateral impreso; sin pestaña de retención lateral aún. Vista de impresión y exports shell/drawer/handle comparten orientación/Z=0. Pendiente revisión, laminado y prueba física. Ver [rediseño y límites](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 imprimibilidad del apilado: sustituido resto de pared de 0,4 mm por mínimo de 1,2 mm a ambos lados y sobre el alojamiento; llaves de 2 mm, bandas locales superiores/inferiores de mínimo 4,8 mm. Panel central conserva espesor pedido; exterior crece sin reducir cartas. Margen efectivo y vano del tirador visibles. 16 tests focalizados correctos; pendiente usuario/laminado/impresión. Regla de revisión mecánica + fabricación resumida en AGENTS. Ver [detalle](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 tirador/freno: tirador a todo el ancho con cartelas alineadas con laterales; apilado con tres llaves por lado de 2,4 mm y alojamientos cerrados que frenan desplazamiento longitudinal. Liberación levantando; no fija la pila a la estantería. 15 tests y check correctos; pendiente validación del usuario e impresión. Ver [diseño mecánico](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 revisión mecánica de estantería: tirador bajo con cartelas, frontal mínimo 3 mm, laterales altos delante y descendentes; fondo plano sobre dos pistas con rampas; llaves superiores y alojamientos inferiores de apilado sobre laterales. Añadidas previews de corte/apilado. Aumenta altura exterior y descuenta frontal reforzado de capacidad. Pendiente revisión del usuario, laminado y prueba de carga/deslizamiento. Ver [sección mecánica](docs/plans/shelf-storage.md). Sin versión/commit/push.

- 2026-10-26 estantería: vista principal con módulos fuera de Layer, primer `Card drawer` (carcasa/cajón/tirador), editor de contenido/dimensiones/fabricación, capacidad estimada, extracción ilustrativa y exports separados STL/3MF. Usa visor compartido; pendiente validación del usuario. Sin encajes de apilado, topes, separadores sujetos ni particiones todavía. Ver [alcance y pruebas](docs/plans/shelf-storage.md).

- 2026-10-26: prototipo aislado en `codex/shelf-storage`, servidor en `http://localhost:5176/` (5175 conserva main). Selector de tipo al crear desde la cabecera, nombre/tipo persistidos, JSON compatible con insertos antiguos y espacio experimental de estantería sin capas ni exports imprimibles. 43 tests focalizados y check correctos; creación/recarga/vuelta a inserto revisadas en navegador. Pendiente validación del usuario y módulos. Suite general: tres regresiones de volumen también reproducidas en main; dos timeouts al ejecutar en paralelo. Ver [plan y etapas](docs/plans/shelf-storage.md). Sin versión/commit/push.

## Proyecto

- Workspace: `/Users/raul/projects/insertforge`
- Rama actual: `main`
- App visible: `InsertForge`
- Atribucion visible: `based on Counter Slayer by Dave Snider`
- Version visible actual: `1.2.52`

## Desarrollo local

- Servidor de desarrollo esperado: `http://localhost:5175/`
- Comando habitual:

```bash
pnpm install
pnpm dev
```

- Verificacion rapida:

```bash
pnpm run check
```

- Regla nueva para iteraciones:
  - cada fix o nueva funcionalidad debe intentar anadir o actualizar tests en la misma iteracion para cubrir la regresion o el flujo nuevo
  - empezar por tests pequenos y de alto valor antes que por cobertura amplia
  - no subir version en cada prueba local; agrupar version y changelog al preparar el bloque decidido para commit/push
  - revisar y actualizar el changelog en cada bloque de cambios publicable; ahora mismo va retrasado desde abril

## Nota de ramas

- Rama estable actual: `main`
- Prototipo separado de `Game Mat Tube`: `codex/game-mat-tube`

## Estado funcional actual

- v1.2.38 (2026-11-17): cerrado el hueco entre el reposo inclinado de Card Storage y la pared. 33 pruebas y check correctos. Usuario autoriza commit y push.

- v1.2.37 (2026-11-16): añadidas vistas previas rotatorias de Dice Tray y Card Storage en Add loose tray. Usuario solicita commit y push.

- v1.2.36 (2026-11-16): usuario acepta el modo vertical de Card Storage y autoriza commit y push junto con v1.2.35. La altura máxima limita las paredes en modo vertical. 31 pruebas y check correctos. Validación impresa pendiente.

- v1.2.35 (2026-11-16): usuario acepta las aberturas frontal y trasera redondeadas y autoriza el commit del bloque Card Storage. Aberturas y apoyo inclinado configurables en Manufacturing. 29 pruebas y check correctos. Validación impresa pendiente.

- v1.2.34 (2026-10-25): usuario autoriza commit del bloque de consistencia de interfaz: categorías comunes, ayuda contextual, anchos/etiquetas/cantidades, scroll del editor y Empty Box hueca por defecto. Check/build, trece pruebas de interfaz y dos de defaults/persistencia verificados. Sin cambios de cálculos geométricos. Push no solicitado. Propuestas adicionales siguen pendientes en la [revisión y matriz de criterios](docs/plans/interface-review.md).

- v1.2.33 (2026-10-25): usuario autoriza commit del bloque de interfaz Beta, cartas/fundas y counters de 16 mm. Check/build y pruebas de geometría, migración, inventario e interfaz verificados; validación manual/impresa pendiente. Push no solicitado. [Cartas y compatibilidad](docs/plans/project-card-sleeves.md), [interfaz](docs/plans/interface-beta.md).

- Counters predeterminados Square/Hex/Circle/Triangle de 16 mm reales en proyecto vacío y de ejemplo. Se conservan medidas guardadas/importadas.

- 2026-10-24: usuario decide continuar con New · Beta como principal; Skeleton no aporta mejora suficiente. Retirados piloto/dependencias; Classic disponible y preferencia explícita respetada. Prioridad desktop; móvil solo usable. [Evaluación histórica](docs/plans/ui-library-evaluation.md).


- New · Beta conserva el mismo visor, cámara y reparto 75/25, con tema azul grisáceo, secciones plegables y cantidades compartidas.

- v1.2.32: usuario acepta y autoriza commit del bloque de inventario. Mejora de legibilidad y alineación, ayudas adaptativas, controles superiores fijos y cabecera sticky. Dados con selector único y tamaño snapshot editable; cartas con medidas custom visibles y resúmenes de formato/fundas; cantidades con −/+; Tokens y Tiles separados sin reclasificar grupos antiguos. Tests de inventario, medidas custom, ayudas y scroll verificados durante la iteración. Push no solicitado.

- v1.2.31 (2026-10-23): usuario acepta y autoriza commit/push de Explode inicial al 100%, con tapas apartadas. Slider sigue editable; separación entre capas conserva su default independiente. Check sin errores ni avisos.

- v1.2.30: usuario acepta mejoras de Dice Tray y autoriza commit/push (2026-10-22). Espaciado mínimo entre bordes (default 1 mm X/Y), reparto sobrante por fila, dimensiones exteriores mínimas, margen interior 1,5 mm y checkbox de notch. Incluye redondeo opcional de Miniature Tray y explode por fases. 116 tests focalizados pasan. Validación física pendiente; extender dimensiones mínimas al resto de piezas sigue pendiente de diseño común. Ver [plan](docs/plans/dice-tray.md).

La app ya no es solo un generador de `counter trays`. Ahora soporta:

- `Box`
- `Empty box`
- `Layered Box`
- `Board`
- `Loose tray`
- multiples tipos de trays dentro de `Layered Box`

## Funcionalidades implementadas

### Base

- Fix del bug original donde la edicion de una `Counter Tray` aplicaba cambios a la tray incorrecta.

### Branding

- Renombrado visible de la app a `InsertForge`
- atribucion al proyecto original en la cabecera

### Layered Box

- nuevo tipo `Layered Box`
- layers internas
- secciones internas por layer
- render de caja real con shell y lid
- shell y export alineados para generar el cuerpo con `bodyHeight`
- posicion visual de la tapa en explode alineada con `Box`
- contenido interno visible
- panel de edicion alineado visualmente con `Box`
- slider `Explode` alineado con el comportamiento de `Box`
- creacion alineada con `Add box`, incluyendo menu de tipo inicial
- si una `Layered Box` ya tiene `customWidth/customDepth`, la primera seccion nueva en una layer vacia intenta nacer ajustada al interior disponible para no forzar un resize inmediato
- `Edit layout` disponible tambien dentro de layers internas de `Layered Box`
- layout manual persistente por internal layer
- validacion de bounds/solapes al guardar layouts internos
- si una seccion nueva no cabe con sus defaults dentro de una `Layered Box` fija, se anade igualmente con feedback para poder editarla o borrarla
- `Counter Tray` interna usa el `counter shape` mas pequeno por defecto cuando nace en una `Layered Box` fija
- `Counter Tray` interna permite cambios que mejoran un estado invalido aunque todavia no quepa del todo

### Tipos soportados dentro de Layered Box

- `counter`
- `cardWell`
- `cardDraw`
- `cardDivider`
- `cup`
- `playerBoard`

### Player Board

- categoria propia en `Dimensions`
- selector filtrado de shapes
- soporte dentro de `Layered Box`

### Filler y reliefs

- pieza de relleno por internal layer
- opcion `Fill empty space solid`
- opcion `Generate relief cutouts`
- reliefs corregidos para aparecer solo donde corresponde

### Adapt to gap

#### Layered Box

- boton `Adapt to gap`
- comportamiento distinto segun contenido:
  - vacia o solo `Cup Trays`: puede crecer y encoger
  - con contenido fijo: solo crecer
- redimensionado de `Cup Trays` internas cuando aplica
- calcula huecos libres reales de la layer para elegir el espacio util
- corrige deteccion del hueco cuando la caja actual ya invade otro elemento de la layer
- feedback al usuario cuando no existe un hueco valido o el contenido no puede encogerse

#### Box

- boton `Adapt to gap`
- mismo criterio funcional que `Layered Box`
- soporte para `Empty box`
- soporte para cajas con solo `Cup Trays`
- calcula huecos libres reales de la layer para elegir el espacio util
- corrige deteccion del hueco cuando la caja actual ya invade otro elemento de la layer
- feedback al usuario cuando no existe un hueco valido o el contenido no puede encogerse

### Box

- soporte para crear `Empty box`
- `Empty box` hueca real cuando `Fill empty space solid` esta desactivado
- fix de `Add box` para crear correctamente el tipo seleccionado
- fix de preview incorrecta de `Empty box`

### Miniature Rack

- nuevo tipo `Miniature Rack` disponible en `Add loose tray`
- solo `loose tray` por ahora
- editor dedicado con parametros de rack y lista manual de `slots`
- soporte de export y render 3D
- fix de persistencia tras recarga para no degradarse a `Counter Tray`
- preview de bases de miniatura dentro del rail
- preview apilada para mostrar cuantas bases caben por rail
- tolerancias de `Base Width` y `Base Height` editables
- defaults recalibrados para impresion
- `Side Walls` triangulares
- `Slot Spacing Left` y `Slot Spacing Right` por defecto a `6mm`
- fix para no generar paredes laterales internas al anadir multiples slots

### Layer / Layout

- `Edit layout` recuperado en layers normales
- soporte de `Board` en `Edit layout`
- soporte de `Layered Box` en `Edit layout` de layer normal
- render de `Layered Box` en `Edit layout` alineado con la vista normal para distinguir multiples cajas
- posicion y rotacion de `Board` guardadas correctamente
- `Board` puede actuar como soporte visual para `Box`, `Loose tray` y `Layered Box` en vistas de layer
- `Board` puede apilarse sobre otros `Board` dentro de la misma layer siguiendo el orden actual de la lista
- `Edit layout` eleva items soportados por `Board` y valida solapes en 3D, no solo en X/Y
- `autoHeight` de `Box` y `Loose tray` ya tiene en cuenta la altura del `Board` o pila de `Board` sobre la que apoyan
- fix de seleccion en `Edit layout` para que la caja seleccionable de `Box` rote alineada con la geometria visible
- navegacion entre `layers` reutiliza la geometria cacheada una vez generada y ya no relanza `Generating Geometry...` en cada cambio de layer si no ha cambiado la geometria real

### Community projects

- `Load community project` sigue siendo un flujo estatico basado en `static/projects/manifest.json`
- ahora muestra `nombre + autor`
- pide confirmacion antes de reemplazar el proyecto local del navegador
- maneja mejor errores de carga de `manifest` y JSON de proyecto
- el `manifest` ya admite metadata adicional (`game`, `tags`, `description`) aunque la UI todavia no la explota

### Emboss

- clamp comun de profundidad de emboss para paredes finas
- aplicado a multiples trays con emboss

### Lid Text

- nuevo `Text mode` en tapas de `Box` y `Layered Box`: `Emboss` / `Inlay`
- `Inlay` genera cavidad mas pieza de texto separada
- render del inserto visible en vista seleccionada, vista de proyecto y vistas de layer/layout
- export `3MF` con tapa + texto inlay agrupados para multicolor
- espaciado global de letras ajustado en `vectorTextWithAccents`

## Commits recientes relevantes

- `28ce348` Improve community project loading UX
- `573701b` Support stacking boards in layers
- `fb808b2` Add stackable board layer support
- `7f93d2f` Add triangular rack side walls and spacing defaults
- `3d7cfd9` Fill miniature rack preview with stacked bases
- `9d68c0c` Refine miniature rack tolerances and preview
- `d2b6305` Remove inner side walls from miniature rack
- `05a9bad` Add initial miniature rack tray support
- `65de715` Match layered box rendering to box assembly
- `9a87bdf` Align box and layered box panels and explode
- `c5cc405` Align layered box creation with box menu
- `ea42979` Render layered box contents in layer view
- `29ba214` Align layered box shell rendering with boxes
- `6efb1ba` Refine layered box gap adaptation rules
- `8d2e34f` Fix layered box filler relief placement
- `26d96e7` Add missing layered box section actions
- `8460a20` Expand layered box section support and rebrand app
- `98ff7a5` Clamp tray emboss depth for thin walls
- `d5f9c0b` Support hollow empty boxes
- `e452f95` Add board support to layer layout editing
- `e077aba` Add layered box print options
- `74d2365` Show layered box fused layers in box view
- `3006f73` Add layered box editing flow and fused layer rendering
- `51374a3` Fix counter tray edits applying to wrong tray

## Ficheros importantes

- App principal:
  - `/Users/raul/projects/insertforge/src/routes/+page.svelte`
- Store principal:
  - `/Users/raul/projects/insertforge/src/lib/stores/project.svelte.ts`
- Modelo de layer:
  - `/Users/raul/projects/insertforge/src/lib/models/layer.ts`
- Worker de geometria:
  - `/Users/raul/projects/insertforge/src/lib/workers/geometry.worker.ts`
- Panel de edicion general:
  - `/Users/raul/projects/insertforge/src/lib/components/EditorPanel.svelte`
- Panel de box:
  - `/Users/raul/projects/insertforge/src/lib/components/BoxesPanel.svelte`
- Render principal 3D:
  - `/Users/raul/projects/insertforge/src/lib/components/TrayScene.svelte`
- Modelo de miniature rack:
  - `/Users/raul/projects/insertforge/src/lib/models/miniatureRack.ts`
- Editor de miniature rack:
  - `/Users/raul/projects/insertforge/src/lib/components/panels/MiniatureRackTrayEditor.svelte`
- Render de contenido de layer:
  - `/Users/raul/projects/insertforge/src/lib/components/three/LayerContent.svelte`
- Editor visual de layout de layer:
  - `/Users/raul/projects/insertforge/src/lib/components/three/LayerLayoutEditorScene.svelte`
- Overlay de layout de layer:
  - `/Users/raul/projects/insertforge/src/lib/components/LayerLayoutEditorOverlay.svelte`
- Manifest de community projects:
  - `/Users/raul/projects/insertforge/static/projects/manifest.json`

## Cosas a vigilar

- A veces Vite/HMR deja estados visuales raros. Antes de diagnosticar algo raro, conviene recargar fuerte o reiniciar `pnpm dev`.
- `issues-next-iterations.md` es un fichero de trabajo del usuario y no debe meterse en commits salvo que el usuario lo pida.
- `Card Separator` (`cardDivider`) puede dar aviso de `non-manifold edges` en Bambu Studio al importar el STL, pero la impresion real ha salido bien y por ahora se considera un issue no bloqueante.

## Testing

- Estado actual:
  - existe una base minima de `Playwright`, pero la cobertura real de regresiones es todavia muy baja
  - faltan tests unitarios/integracion para `models` y `stores`
- Criterio operativo:
  - cada bug arreglado deberia dejar al menos un test nuevo o ajustado que falle sin el fix
  - cada feature nueva deberia dejar al menos un test del comportamiento principal y, si aplica, un test del edge case mas fragil
- Prioridades iniciales:
  - `src/lib/models/layer.ts`
  - `src/lib/stores/project.svelte.ts`
  - flujos criticos de `Layered Box` en `Playwright`
- Primeros casos a cubrir:
  - seleccion correcta entre `layeredBox`, `layeredBoxLayer` y `layeredBoxSection`
  - visibilidad correcta de `Edit layout`
  - guardado/reset de layout manual por internal layer
  - render correcto de una sola `section` cuando esa `section` es la seleccion activa

## Pendientes razonables

- 2026-10-25: estudiar un Card Well mixto que permita combinar diferentes formatos/tamaños de cartas en una misma pieza. Pendiente definir distribución y dimensionado de los huecos; trabajo futuro, sin implementación por ahora.

- v1.2.30: validar físicamente redondeo/apilado de Miniature Tray (radio limitado para conservar 0,6 mm alrededor de encajes) y cabida/extracción de Dice Tray. Explode extraíble eleva primero (30%) y luego aparta; deslizantes mantienen plano de guías.

- v1.2.29 Dice Tray: usuario autoriza commit/push del bloque (2026-10-22). Dados mixtos con snapshots de proyecto/inventario, cunas con plano superior común y apoyos ajustados por exposición porcentual, rebajes, radio exterior, modo caja, tapas extraíble/deslizante y texto grabado/inlay/relieve. Preview de dados y etiquetas de contenido por tipo/alcance. Mantener pendiente validación física de extracción, ajuste de tapa, texto y apilado. Ver [detalle](docs/plans/dice-tray.md).

- v1.2.28 catálogo de dados: commit `dc55600`; incluido en el push autorizado de este bloque.

- v1.2.27 rendimiento: usuario acepta el bloque y autoriza commit/push (2026-10-22). Proyecto por defecto 13,4 → 4,9 s, mediana de tres pasadas. Fondos grabados a 24 segmentos (error <0,006 mm), métricas del worker ampliadas; texto de tapa/Card Storage intacto. 209 tests, check y prueba visual correctos; validación impresa pendiente. Ver [mediciones y alcance](docs/plans/geometry-performance.md).

- v1.2.26 Miniature Rack: usuario valida y autoriza commit/push (2026-10-22). `Add slot` hereda medidas, cantidad, ángulo y separaciones del último slot, con etiqueta/ID propios; evita colisión de IDs tras borrar slots intermedios. 10 tests y check correctos.

- v1.2.25 redondeo exterior: commit `246b578`, usuario autoriza push (2026-10-22). 197 tests y check correctos; validación impresa pendiente. Ver [detalle](docs/plans/outer-corner-finish.md).

- 2026-10-22 Card Storage: añadido radio exterior común para cuerpo/tapa en `Print settings`, 3 mm solicitado en piezas nuevas; limitado a pared sin tapa y al margen exterior del cierre con tapa (1,2 mm con defaults). Proyectos antiguos conservan 0. Pruebas de geometría/persistencia y editor local; pendiente validación visual/impresa del usuario. Sin versión/commit/push. Ver [detalle](docs/plans/outer-corner-finish.md).

- 2026-10-22 acabado exterior: opción de radio 3 mm en nuevas Counter/Player Board, Cup, Card Draw, Card Divider y Tile Tray; 0/ausente conserva piezas anteriores. Radio efectivo limitado y visible; sin modificar huecos. Pendiente validación visual/impresa del usuario; sin versión/commit/push. Ver [alcance y pruebas](docs/plans/outer-corner-finish.md).

- v1.2.24 Card Well: usuario valida el bloque y autoriza commit (2026-10-22). Mínimos exteriores, cotas, giro de vista individual, canales de extracción, esquinas redondeadas y nombres/etiquetas de pilas. Validación física pendiente; sin push autorizado. Ver [detalle y pruebas](docs/plans/card-well-refinements.md).

- v1.2.23 inventario: usuario confirma buen funcionamiento y autoriza commit (2026-10-21). Incluye tabla editable, asignación parcial desde piezas, snapshots de medidas, persistencia, creación manual y tokens Top/Edge-loaded. Sin push autorizado. Ver [diseño y alcance](docs/plans/project-inventory.md).

- v1.2.21 publicada en `main`, commit `1bd2f8d`. Card Divider: usuario acepta la mejora y autoriza commit/push v1.2.22 (2026-10-21); caso 4 mazos etiquetados 3,38 s → 0,71 s. Validación impresa pendiente. Ver [mediciones](docs/plans/geometry-performance.md).

- Revisar rendimiento del resto de piezas, prioridad **Card Dividers**: usuario informa lentitud en varias piezas y confirma mejora muy notable en Miniature Tray (2026-10-21). Ver [plan de revisión](docs/plans/geometry-performance.md). Investigación autorizada tras publicar v1.2.21.

- 2026-10-21 rendimiento: caché de 8 layouts y última geometría; preview sin unión extra; cuerpo/tapa preparados en worker, toggle sin reconstrucción. Grabado local por socket y agujeros en suelo antes de unir. Medición orientativa 20 minis grabadas: 19,5 s → 7,6 s al localizar taladros; 12 minis+preview duplicada: 4,3 → 2,2 s con caché. Test de equivalencia del grabado. Pendiente prueba del usuario en equipo antiguo; primera generación sigue costando. Usuario indica resto de cambios funciona bien por ahora.

- Packing 10 Walker + 1 Runner: búsqueda conjunta de ancho/fondo (hasta 64 pares por orientación) evita tiras largas de búsqueda por eje. Regresión reproduce screenshot 119,2 × 192 y acepta ≤119,2 ×155,6 mm con 11 bases/etiquetas. Pendiente validación visual del usuario.

- Placas ajustan ancho al texto real + 1 mm por lado, hasta el máximo permitido por socket/separación. Profundidad conserva unión al socket. Pendiente validación del usuario.

- Placas de etiquetas ensanchadas hasta 1 mm por lado, limitadas por separación transversal/4 y borde interior; sin crecer bandeja ni texto. Recupera margen normal para `Miniature` en peana 26 mm con defaults. Pendiente validación del usuario.

- Etiquetas: default `Mini` para activar sin error en peana 26 mm. `Miniature` cabe con margen lateral reducido (mínimo max(0,25 mm, nozzle/2)), sin reducir altura/trazo ni ampliar placa. Aviso específico; pendiente validación impresa del margen reducido.

- 2026-10-20: usuario confirma robustez impresa de pared/suelo de 1,5 mm; establecidos como defaults de Miniature Tray. Peana 26 mm y postes 8 mm ya confirmados en app. Se conservan espesores guardados.

- Corrección defaults: el rack de raíles también tenía su propio valor 32 mm; unificado a 26 mm y cubierta creación real de ambos accesos en tests del store. Pendiente validación del usuario.

- Defaults locales: proyecto nuevo/reset 250 × 250 mm, altura sin cambios; Miniature Tray nueva con peana 26 mm y postes 8 mm. No modifica medidas guardadas. Pendiente validación del usuario.

- Preview sizes: cotas añadidas a vista individual de trays (con tapa en posición ensamblada aunque esté apartada/oculta) y activadas en vista de todas las capas. Pendiente validación del usuario.

- Compactación por modelos: prueba giros individuales de 90° y compara área exterior con la opción sin giros; solapa/placa/texto y envolvente siguen el giro. Mantiene fill y tamaño fijo completo. Corrige medidas giradas devueltas por rectangle-packer en helper común. Heurística, sin garantía de óptimo global; pendiente validación del usuario.

- Reparto horizontal de slots por fila sobre el ancho existente, respetando envolventes y separaciones mínimas; sin aumentar bandeja. Si un packing irregular impide expandir una fila sin colisiones se conserva su posición. Pendiente validación visual del usuario.

- Preview de tapa de Miniature Tray: checkbox `Preview lid` y slider `Explode` en vista individual; oculta/aparta tapa sin cambiar export. Implementado localmente, pendiente validación del usuario.

- Ajuste de impresión 2026-10-20: usuario informa inserción/extracción ajustada. Nuevos defaults de socket: holgura diametral total 1,4 mm (antes 1) y solapa 1,4 mm (antes 1,6). Se conservan parámetros guardados. Pendiente muestra física, sin versión/commit/push.
- 2026-10-20: usuario confirma impresión de bandeja con etiquetas bastante bien. Detectado límite de espaciado X/Y de 40 mm; ampliado localmente a 600 mm (coherente con tamaño máximo de rack), conservando defecto 6 mm y validación de cabida. Miniaturas con grandes voladizos deben usar envolvente completa por modelo; offsets asimétricos aún pendientes. Sin versión/commit/push; revisión del nuevo espaciado pendiente.
- v1.2.20: usuario acepta y autoriza commit/push de modos/color en tapa de miniaturas, con controles compartidos con etiquetas. 3MF solo tapa con cuerpo+texto agrupados comprobado. Relieve incluido en altura total y orientación de impresión adaptada; afecta superficie plana de apoyo. Prueba impresa de tapa con texto prevista el 2026-10-20; mantener Experimental y pendiente validación física. Ver [detalle](docs/plans/miniature-socket-rack.md).
- v1.2.19: usuario autoriza commit/push del bloque de etiquetas y compactación (2026-10-19) para pruebas impresas el 2026-10-20. Mantener Experimental: comprobar lectura, texto multicolor/relieve, entrada/extracción de peanas, apilado y tapa. Punto de retorno anterior a etiquetas: `f7c84b7`. Ver [seguimiento](docs/plans/miniature-socket-rack.md).

- Plan de [generación automática de insertos desde componentes](docs/plans/automatic-insert-design.md): empezar con un juego pequeño solo de cartas; ampliar a varias capas y kits de jugador/personaje. Próximo paso: elegir juego y recoger medidas interiores de caja, mazos y contenido restante. Plan guardado; implementación pendiente.

- v1.2.16: sentido del slider de tapa y sincronizacion del texto predeterminado al renombrar Card Storage validados por el usuario en la app (2026-10-08).

- v1.2.15: preview y slider Explode de Card Storage aceptados por el usuario para commit/push (2026-10-07). Migracion a tipo de Box aun pendiente de decidir.


- v1.2.13: enlace de atribucion actualizado a `https://counterslayer.com`; pendiente validacion del usuario desde la app.

- Texto, v1.2.12: usuario confirma que funciona tambien desde la app (2026-10-06), tras validar el separador con Arachne y Classic. Correccion del export 3MF validada; mantener vertices compartidos y un cuerpo de texto por pieza. Impresion fisica pendiente; ver [investigacion y evidencia](docs/plans/card-storage-text-slicer-investigation.md).

- validar fisicamente [Card Storage](docs/plans/card-storage.md): texto, cierre y carga real. v1.2.12 corrige la conectividad del 3MF y conserva el trazo redondeado de 1,2 mm y el inserto de 0,4 mm. Antes de modificar la geometria del texto, leer el [registro de investigacion](docs/plans/card-storage-text-slicer-investigation.md).
- seguir afinando tolerancias reales de impresion de `Miniature Rack`
- seguir puliendo geometria del rail/labio de `Miniature Rack`
- mejoras de gestion de proyecto:
  - anadir `Project name`
  - usar `Project name` como base de nombre al exportar, en vez del item seleccionado en la vista
  - separar acciones de reset:
    - `Reset to empty project`
    - `Reset to default sample project`
- mejorar opciones de export:
  - exponer en UI export individual de `STL` para pieza seleccionada / `Box` / `Lid`
  - valorar soporte de export individual de `3MF`, no solo export global del proyecto
- decidir si `Miniature Rack` debe vivir tambien dentro de `Box` o `Layered Box`
- valorar labels / emboss para `Miniature Rack`
- revisar si `Layered Box` debe dejar de usar proxies en `Edit layout`
- seguir puliendo consistencia visual y de UX entre `Box` y `Layered Box`
- explorar una fuente/vector de texto de mayor calidad si se quiere mejorar de verdad la suavidad de curvas
- trabajar el `README` publico con creditos y cambios introducidos en el fork
- revisar por separado la generacion de geometria fuera de la layer activa; la navegacion por layers ya usa cache, pero el alcance de generacion/render por capa sigue siendo mejorable
- si `Board` sobre `Board` se queda corto, valorar UI explicita para reordenar boards en Z en vez de depender del orden actual de la lista
- si `Load community project` crece, valorar galeria enriquecida con preview, metadata visible y backup/restore antes de reemplazar el proyecto local
