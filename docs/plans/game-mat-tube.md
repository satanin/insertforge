# Game Mat Tube

## Prueba compacta de encaje · 2026-12-17

Archivo: `/home/raulg/Descargas/InsertForge-tube-fit-test/InsertForge-tube-fit-test.3mf`, con instrucciones y copia del proyecto fuente en la misma carpeta. Fuente: Castles of Burgundy, interior62/exterior70, pared4 y holgura diametral de rosca0,6mm. Proyecto original sin modificar.

Placa1: anillos macho/hembra recortados de los sólidos originales, con15mm de rosca (~1,5vueltas), y pequeña sección curva del alojamiento conservando marco, guías, clip y respaldo. Placa2: etiqueta AB Anton automática,14×10,90mm, cuerpo y texto agrupados como filamentos1/2. Sólo en la muestra: texto6mm y profundidad0,4mm; con0,3mm el laminado de referencia omitía el segundo color. Investigar esa observación antes de cambiar defaults o proyectos existentes.

Laminado Bambu CLI con X1/PLA/0,4 y Extra Draft0,28: éxito, dos cambios de filamento en etiqueta, ~19,1g y42min incluyendo brim/purgas. Se conserva evidencia en `slicer-verification.json` e imagen de las primeras capas. Es una referencia; seleccionar la impresora/material reales sin escalar las piezas. No valida el recorrido completo35mm, carga, par de cierre ni flexibilidad de una etiqueta larga. Encaje y acabado visibles pendientes de prueba física del usuario.

Helpers reproducibles en `gameMatTubeFitSample.ts` y `exportTubeFitSample.ts`; geometría recortada cerrada, sin convertir la muestra en un proyecto de tubo completo editable. Corregidas listas multicolor del escritor3MF compartido: herencias N+2, matriz de purga N², vector2N e índices de filamento; conservar mapeo físico1,1.21pruebas dirigidas correctas y check sin errores/avisos. Sin commit/push.

## Rendimiento del patrón y etiquetas · 2026-12-16

La edición de texto ya reutilizaba secciones cuando no variaban sus parámetros,
pero Automatic label length cambia el alojamiento y obligaba a rehacer la tapa
completa. Además cada respuesta reenviaba todos los sólidos JSCAD por structured
clone y el visor recreaba todos los BufferGeometry. Un preset Castles con patrón
genera unas480824 caras en la tapa: el coste de transportar/reconstruir esas
mallas era significativo incluso cuando sólo cambiaba una etiqueta.

Cambios sin reducir resolución, límites, patrón ni precisión de export:

- Caché nativa de un único operando de patrón de tapa, con clave derivada de su
  geometría/fase y liberación al reemplazar/desactivar. El marco, keepout y
  alojamiento siguen calculándose con las medidas actuales. No compartir fases
  entre índices ni conservar cachés ilimitadas. Evita convertir a JSCAD y volver
  a Manifold el patrón protegido intermedio.
- Grabado e inlay comparten una única unión de contornos; el texto enrasado se
  obtiene recortando sólo el overscan inferior del cortador. Colores no ejecutan
  booleanas. Geometría y profundidad efectiva conservadas.
- Los parámetros de etiqueta tampoco invalidan base/secciones centrales. La
  clave específica de tapa incluye el alojamiento efectivo, guías, clip y marco;
  actualizar ancho/espesor o desactivar la etiqueta rehace la tapa cuando toca,
  conservando el resto. Cambiar sólo texto/fuente con alojamiento fijo no la rehace.
- Preview envía únicamente piezas cambiadas como arrays Float32 transferibles,
  con la misma precisión de visualización que Three usaba antes. Los sólidos
  originales permanecen en doble precisión en el worker y todos los exports
  usan esos sólidos. El visor conserva buffers GPU de piezas sin cambios.
- Cola serial que conserva la última edición pendiente. El receptor procesa
  todos los deltas ordenados, incluso si su ID ya no es visible, para que el
  siguiente delta no se aplique a una base incorrecta. Sólo muestra el ID actual.

Medición Node local sobre el preset Castles, con las mismas fuentes: tapa
anterior12315ms; primera tapa por el nuevo camino10555ms; tapa tras cambiar
longitud automática con patrón cacheado5406ms. Etiqueta clásica bicolor:
2339→1174ms. Son mediciones orientativas, no tiempos garantizados de interfaz.
En navegador local, una pasada registró260ms para editar texto con longitud fija,
120–170ms para tipografía y4590–4911ms para cambios del alojamiento automático.
Los mensajes de etiqueta contenían sólo índice2; los del alojamiento, índices1/2,
sin reenviar la base. El STL de la base antes/después dio el mismo SHA-256.
Una pasada ampliada confirmó249ms texto,121–179ms tipografía,13ms color y4610ms
ancho del alojamiento; también conservó el SHA-256 de la base y confirmó que
ancho cambia sólo tapa/placa, y color sólo la placa/material de texto.
Comparaciones bidireccionales de tapa inicial/modificada y de cuerpos/texto de
etiqueta: máximo muestreado<0,00005mm y volúmenes equivalentes. El test de preview
compara triángulos con el conversor anterior y comprueba transferencia sin
modificar los sólidos de export.

Benchmark pesado reproducible, optativo para no añadir un minuto a cada pasada:
`TUBE_PERFORMANCE=1 pnpm exec vitest run src/lib/models/gameMatTubePerformance.test.ts`.
La comprobación rápida de grabado/inlay se ejecuta también sin esa variable.
Prueba UI: `e2e/game-mat-tube-performance.test.ts` registra deltas/tiempos y
compara SHA-256 del STL de la base antes/después de editar la etiqueta.
Pendiente aceptación del usuario; la tapa con patrón y alojamiento variable
todavía requiere una booleana sobre una malla densa, por lo que no es instantánea.

## Catálogo tipográfico compartido · 2026-12-16

Selector compartido con separadores Card Storage: Classic original, Anton, Lilita One y Almendra Bold. `labelFont` opcional en v4: ausencia conserva exactamente el generador de trazos anterior; no se migran presets/proyectos. Las fuentes nuevas se eligen explícitamente y conservan mayúsculas/minúsculas. Auto longitud usa los contornos reales y mantiene reservas/límites originales; cambio de fuente reutiliza secciones y sólo regenera tapa si cambia el alojamiento efectivo. Selección guardada en JSON, presets y snapshot3MF; inlay conserva grupo/colores.51pruebas y dos flujos navegador correctos, build correcto. Legibilidad de contornos finos en laminado/impresión pendiente. [Arquitectura, fuentes y licencias](../design/label-fonts.md).

## Catálogo de presets y autoría local · 2026-12-15

Por petición del usuario, el catálogo público sólo se selecciona; la autoría queda para el mantenedor en desarrollo local. `gameMatTubeSystemPresets.ts` carga exclusivamente JSON del repositorio en `src/lib/presets/game-mat-tube/`, validados por `gameMatTubePresets.ts`. Primer preset: Deep Rock Galactic · Official playmat, basado en la muestra3MF aportada (bore62, total610, pared4, patrón16, etiqueta14×118 efectiva), con texto vectorial/inlay de la app. No atribuirle paridad con la tipografía Segoe del3MF ni garantía para todas las ediciones/tapetes enrollados.

Game preset está siempre visible bajo el título del proyecto, fuera de las secciones plegables. Carga al seleccionar, con validación previa a modificar estado, y usa el título del preset como Project.name y cabecera persistidos. El snapshot incluye revisión v4 y todas las opciones geométricas/de etiqueta. Excluye impresora/cama/altura/margen; se conservan los actuales, recalculando el reparto. Si no cabe, mantiene el proyecto sin recortar ni reajustar. Ediciones manuales pasan a Custom configuration. Abrir la app nunca aplica geometría de un preset automáticamente; un proyecto con nombre genérico Game Mat Tube y coincidencia exacta con el catálogo adopta su título. Otros nombres personalizados se conservan.

2026-12-16: añadidos Castles of Burgundy · Special Edition y Harakiri · Blades of Honor desde medidas del usuario de420mm de longitud y Ø60mm enrollado. Ambos usan interior62 y longitud exterior431,4mm, con holguras y fondos, etiqueta automática/inlay y límites v4 existentes. En cama240 resultan dos secciones. Encaje físico de estos tapetes pendiente. La cabecera compartida activa el título del proyecto sólo para tubos; otros módulos conservan su comportamiento.

`GameMatTubePresetAuthor.svelte` se importa dinámicamente sólo bajo `import.meta.env.DEV`. Guarda snapshots válidos, nombres/IDs únicos y referencia/edición en `insertforge-game-mat-preset-drafts-v1`; auto-selecciona el borrador recién guardado para exportarlo a JSON. No altera el proyecto al guardar ni publica archivos. En almacenamiento corrupto/no disponible bloquea guardar sin borrar datos existentes. Producción no importa este componente, no lee esa clave ni muestra autoría o borradores. El archivo exportado debe revisarse e incorporarse manualmente al catálogo por el mantenedor; commit/publicación siguen requiriendo autorización. [Flujo y formato](../../src/lib/presets/game-mat-tube/README.md).

Verificación:3tests de catálogo/aplicación, fuente de muestra, parámetros completos, conservación de impresora/no mutación, detección de edición manual y rechazo de cama insuficiente. `pnpm run check`0errores/avisos y build correcto. Auditoría en client/server compilados no encuentra clave de drafts ni controles guardar/exportar. Flujo de producción pasa al seleccionar catálogo con borradores corruptos inyectados: no los lista, no muestra autor y conserva nombre/impresora. Dos flujos en desarrollo correctos: carga con storage corrupto sin exponerlo y guardado/exportación JSON de draft, con proyecto canónico idéntico antes/después de guardarlo. Captura de autoría inspeccionada. No se ha cargado otro juego sobre el proyecto real del usuario. Aceptación de UI/catalogación y fit específico de cada tapete siguen pendientes.

## Doble color y longitud automática · 2026-12-15

En Project→Label, `Text style` ofrece Engraved (ausente conserva este modo) y Two colour · Inlay. El segundo rellena el grabado entre Z=0 y la profundidad elegida con un único cuerpo de letras, sin sobresalir, manteniendo el respaldo0,5mm y reservas anteriores. Colores de placa y letras independientes con ColorPicker/Swatch/FormControl compartidos con Card Storage. Se guardan `labelTextMode`, `labelColor`, `labelTextColor`; el cuerpo en modo grabado conserva los colores elegidos al alternar. Sin texto no se genera relleno. Previews de montaje, cama y pieza usan los mismos sólidos y transformaciones; inspección individual muestra la cara legible, sin alterar orientación de fabricación.

`labelAutoLength` es explícito y falso por defecto. Con texto, longitud efectiva de placa = longitud real de trazos +4,4mm (chaflán1,2+margen1 por extremo); el alojamiento añade el trim del chaflán del tubo, mínimo solicitado10,5mm. Redondeo hacia arriba a0,0001mm. Se adaptan hueco y marco con las fórmulas existentes, manteniendo la entrada/clip en el extremo original. Ancho/raíles siguen explícitos, diámetro/longitud del tubo, roscas y reparto no cambian. Si excede el límite real del alojamiento, rechazar sin recortar ni escalar. Texto vacío usa la longitud manual. `labelLength` permanece guardado y se recupera al desactivar Auto. Esto redimensiona la etiqueta y su hueco por elección del usuario; no se activa al abrir piezas anteriores.

La medición tipográfica usa la fuente vectorial compartida en mayúsculas y con acentos. No hay otras fuentes geométricas ni selector actualmente; los fonts de CSS no generan contornos imprimibles. No se simuló otra tipografía cambiando sólo el estilo visual.

La caché de secciones excluye texto/modo/colores/Auto; compara la longitud resuelta del hueco y regenera únicamente la tapa cuando cambia, además de placa/texto y vistas ensambladas. Los demás tubos se reutilizan. `originalTubeArguments` pasa al oráculo la longitud efectiva cuando Auto está activo; las fuentes SCAD conservadas permanecen intactas.

3MF individual: dos mallas con materiales y un ensamblaje mediante `group3mf`, igual que placa+texto de los separadores. Export completo: escritor de placas compartido con `groupKey`/extrusor opcionales; instancia de placa apunta al ensamblaje y metadata de partes identifica materiales1/2, conservando poses y placas. Dos slots Generic PLA neutros y colores, sin copiar perfiles locales. Serializer de mallas preparadas ahora escribe base materials/propiedades de objeto cuando hay color, sin reparación ni cambios de vértices. Cuando no hay grupos, el escritor conserva los IDs/instancias habituales. STL individual de placa mantiene el grabado (STL no guarda materiales); STL ZIP añade texto en archivo independiente, alineado en la misma orientación.

Verificación:18tests dirigidos entre texto/Auto, ensamblaje/múltiples placas, export Shelf, perfiles y migración; se comprobó conservación de volumen placa+relleno frente a placa en blanco, texto enrasado, roundtrip de parámetros/colores y slots neutros. Dos flujos navegador pasan: grabado anterior (base STL idéntica antes/después) y nuevo modo bicolor, Auto/restauración manual, snapshot/reapertura y3MF con cuatro mallas y tres instancias para dos tubos+etiqueta. `pnpm run check`0errores/avisos y build correcto. Captura inspeccionada; controles de color colocados en filas completas para no recortar el valor hexadecimal. Proyecto real conserva texto y opciones previas, con Label abierto. Pendiente aceptación del usuario y prueba de laminado/primera capa bicolor; comparación geométrica y archivo3MF no equivalen a impresión validada. Sin versión de app, commit ni push.

## Texto de etiqueta v4 · 2026-12-15

Añadido texto opcional en Project→Label, sin cambiar el tubo, marco, guías, clip ni envolvente de la placa. Se guarda en `labelText`, `labelTextHeight` y `labelTextDepth`; ausencia/texto vacío conserva la etiqueta original. Usa `vectorTextWithAccents` compartido con otros módulos, altura real de glifo4mm y grabado0,3mm por defecto. Texto de una línea, máximo100caracteres, altura2–8mm, profundidad0,1–0,6mm con respaldo mínimo0,5mm. Trazo redondo0,8mm; la longitud útil reserva1,2mm de chaflán+1mm de margen en cada extremo y el ancho se limita a la abertura entre labios menos1mm. Rechaza texto que no cabe sin escalar ni redimensionar. Son márgenes de diseño de esta adición, no validación física heredada del SCAD.

Grabado en Z=0, cara visible opuesta al clip; conserva la orientación original de fabricación (esa cara toca la cama). `Preview label text` muestra la cara grabada en Selected part; ese giro es sólo de inspección y no modifica Print bed ni exports. Un único sólido de placa grabada se usa en ensamblaje, STL y3MF (sin inserto multicolor en esta iteración). Las fuentes SCAD conservadas permanecen intactas: el texto es una extensión opcional de la app, no una función atribuida al original.

La caché del worker excluye únicamente los tres campos de texto al comparar secciones: al editarlos regenera la etiqueta y su representación ensamblada, reutilizando tubos. Snapshot/export y JSON siguen el documento que generó la geometría. Cortadores de texto como trazos convexos redondeados, unidos por el núcleo booleano existente, para evitar auto-intersecciones de paths expandidos; no se reparan ni alteran los tubos.

Comprobado: 8tests dirigidos (texto, persistencia/conversión y export), `pnpm run check`0errores/avisos, build correcto, flujo navegador con `Deep Rock Galactic`, preview inspeccionado, desbordamiento rechazado y corregido, recarga y etiqueta3MF de una malla. El STL de la base es idéntico byte a byte antes/después de editar texto. Test geométrico confirma misma envolvente de placa, volumen menor al grabar y dos incidencias por arista del export. Proyecto real dejado con campo abierto/vacío, conservando medidas y opciones. Pendiente valoración del usuario y revisión de letras de primera capa en laminador/impresión; sin cambio de versión de app, commit ni push.

## Integración recuperada v4 · 2026-12-15

La app conserva JSCAD + Manifold para booleanas. Documento v4 identifica la fuente recuperada por SHA-256; v1/v2/v3 siguen legibles con sus generadores/revisiones y no se migran al abrir. Desde v3, `Use recovered design · Keep dimensions` conserva todos los valores y opciones guardados, añade marco/clip opcional y guarda primero una copia completa del proyecto. Copias de navegador por revisión en `insertforge-game-mat-tube-vN-backup`, además de la última copia descargable. Las configuraciones fuera de los límites v4 se rechazan sin reajustar. El default de creación existente permanece v3 durante esta iteración; v4 es una elección explícita. El proyecto abierto del usuario se convirtió mediante ese botón a v4, conservando interior67, exterior75,5, longitud441,4, pared4,25, chaflán3, dos secciones y opciones existentes; no se sustituyeron por los defaults recuperados.

Portados: fase global en ambas familias incluyendo chaflán/offset ensamblado, marco curvo con sus biseles y solapes, exclusión del grabado alrededor de guías/puente, clip opcional en ambas piezas, límites y reserva efectiva de rosca para paredes finas. La caché deja de compartir tramos centrales con fases distintas. Print bed y exports comparten una reserva circular conservadora de radio exterior + profundidad de marco +0,02 mm, sin modificar los sólidos; puede requerir más cama que la caja asimétrica exacta. La app conserva sus placas múltiples y bloqueo de piezas fuera de cama en lugar del fallback solapado del layout SCAD.

Verificación técnica de esta iteración: 11casos recuperados comprobados en pasadas dirigidas, 29regresiones de marzo/oráculo, 15casos de conversión/store/export y las 3comparaciones privadas correctas. `pnpm run check`:0errores/avisos; `pnpm run build`:correcto (avisos existentes de fuente y bundle). `e2e/game-mat-tube-recovered.test.ts`:pasa conversión con copia completa/valores conservados, controles marco/clip, vistas, export3MF con snapshot v4, recarga y ausencia de recursos OpenSCAD. La primera pasada coincidió con build/check que recargaron el servidor dev y agotó la espera de descarga; repetida sin recompilar en paralelo pasó en1,2min. Captura inspeccionada y visor del usuario revisado montado, después dejado en Print bed. Aceptación visual del usuario y laminado siguen pendientes; sin commit/push ni cambio de versión de app.

### Comparación con el 3MF impreso

Se regeneró la muestra con interior62, longitud610, pared4, tres secciones, patrón activo, etiqueta14×120 solicitada/118 efectiva, placa1 y clip0,5, usando la biblioteca `threads-scad` de marzo conservada. Comparación de superficies en ambos sentidos (vértices, aristas y centroides muestreados, BVH independiente), corrigiendo centrado y orientación de tapa:

| Pieza | Máximo SCAD→3MF (mm) | Máximo 3MF→SCAD (mm) | Volumen SCAD−3MF (mm³) |
| --- | ---: | ---: | ---: |
| Base | 0,00000663 | 0,00000631 | −0,00401 |
| Intermedia | 0,00018447 | 0,00008104 | +0,00264 |
| Tapa | 0,00001582 | 0,00001577 | +0,02437 |

Umbral de esta auditoría entre mallas de exportadores independientes:0,001 mm; el máximo observado es menor de0,0002 mm. No atribuir sin investigación el residual de la intermedia a una causa exacta ni confundir esta tolerancia con la más estricta del port. No es una cota Hausdorff continua ni una prueba impresa nueva. El uso de la biblioteca de marzo reproduce la muestra dentro de estos valores, aunque el hash de la biblioteca del otro ordenador sigue sin confirmarse.

JSCAD frente al SCAD recuperado: base/intermedia/tapa de esa muestra, marco sin patrón, tapa sin clip, etiqueta con/sin clip y pared2,5 sin etiqueta/patrón. En base/intermedia y las variantes de tapa el máximo muestreado fue inferior a0,000008 mm (umbral0,00005 mm); marco sin patrón inferior a0,000006 mm. Un error inicial de orientación de uno de los cortadores de bisel se detectó por esta comparación y se corrigió, sin alterar la referencia. Los resultados detallados temporales están en `/tmp/insertforge-recovered-*.json` y `/tmp/insertforge-printed-comparison-*.json`.

Reproducción: `pnpm exec vitest run src/lib/models/gameMatTubeRecovered.test.ts`. La auditoría privada opcional usa `GAME_MAT_REFERENCE_DIR=/tmp/insertforge-reference-3mf pnpm exec vitest run src/lib/models/gameMatTubePrintedReference.test.ts`, después de generar los STL de referencia con el primer test; los arrays de extracción son los descritos en el registro previo. No depender de `/tmp` como archivo histórico: conservar el 3MF identificado por hash. Quedan aceptación visual del usuario, laminado del nuevo export y cualquier muestra física localizada que una diferencia concreta justifique. No se declaran validados carga o comportamiento de pared fina.

## Referencia de v3 · 2026-12-13

El usuario confirma cinco o seis tubos completos impresos desde su generador original, con dos y tres secciones. Se adoptaron los valores por defecto, límites y geometría del SCAD local, no los presets JSON antiguos de esa carpeta. **La investigación del 3MF del 2026-12-14 demuestra que ese código local de marzo no contiene todas las mejoras del diseño impreso de mayo**; ver el registro siguiente. La equivalencia de v3 se refiere a esas fuentes de marzo, no a la última versión impresa. Por decisión explícita del usuario la app mantiene **JSCAD**: `gameMatTubeJscad.ts` traduce las operaciones y la biblioteca de rosca original, incluidos fase, seam, remates y triangulación. OpenSCAD queda sólo como referencia ejecutable de desarrollo, fuera del worker y del bundle de producción.

## Investigación del 3MF impreso · 2026-12-14

**Actualización 2026-12-15:** fuente recuperada y conservada sin modificar en [recovered-2026-12-15](../../src/lib/models/gameMatTube/recovered-2026-12-15/README.md), SHA-256 `bfd22e955c54662bb4f2f2bffc769902cd85ef6a9c8586f501bc4ca0269667f2`. La espera del archivo principal queda satisfecha; falta comparar sus mallas con el 3MF y confirmar la biblioteca externa. El resto de esta sección registra los hallazgos previos.

### Revisión del archivo recuperado · 2026-12-15

Revisión estática mediante diff completo contra marzo. No se ha renderizado esta revisión ni cambiado el generador de la app.

- **Patrón global confirmado en código:** `pattern_grooves` recibe `phase_z_global`, calcula fase negativa para una familia y opuesta para la otra. `part_by_index` pasa `idx * (piece_height_male - joint_overlap_length)` y añade `pattern_z0` al generar los surcos. Incluye así el chaflán en la fase global. Concuerda con la investigación del 3MF; equivalencia superficial exacta pendiente.
- **Marco confirmado en código:** sector curvo añadido a la tapa con etiqueta, con caras interior/exterior cilíndricas y chaflanes laterales/axiales. Profundidad nominal0,8 mm; el perfil alcanza radio exterior+0,82 mm por sus pequeños solapes, coincidiendo con el máximo observado. Espesor de marco `max(2.8, rail_bite + clearance + 1.8)`. Se construye fuera del camino de inserción; el puente en Z local inferior queda en el extremo opuesto al invertir la tapa para imprimir. No interpretar los comentarios top/bottom sin aplicar esa transformación.
- **Protección del marco:** resta una zona de exclusión a los cortadores del patrón para preservar guías/puente. Sigue el ancho del refuerzo+0,10 mm; su altura depende de la entrada y del chaflán. Portar las fórmulas completas, no una franja lisa arbitraria.
- **Etiqueta:** nuevo interruptor `label_snap_enabled` aplicado tanto al resalte de la placa como al alojamiento. Defaults de ancho12→14 mm, placa0,8→1 mm, clip0,4→0,5 mm, holgura0,25→0,2 mm y rebaje1,2→1,1 mm. Placa resultante118 mm con longitud solicitada120 y trim2; concuerda con las medidas del 3MF. Al desactivar etiqueta, sus restricciones dejan de bloquear piezas pequeñas.
- **Defaults/rangos cambiados:** longitud430→400 mm y mínimo del Customizer100→70; patrón ahora activo por defecto. Pared: rango UI2–20→2,5–6 mm (paso0,2), y assert explícito2,5–6. Holgura de etiqueta amplía máximo UI0,5→0,8 mm. No imponer estos valores a proyectos guardados ni cambiar los límites de v3.
- **Cambio mecánico relevante para pared fina:** `thread_min_wall_eff = min(thread_min_wall, max(0.6, wall_thickness - connector_outer_margin - thread_depth))` modifica el diámetro mínimo del conector. Con defaults4 mm la reserva efectiva sigue1 mm y no cambia por esta fórmula; bajo2,75 mm puede bajar y cambiar el perfil/encaje. El assert del parámetro nominal baja0,9→0,6. Paso10, profundidad0,65, solape35 y holgura diametral0,6 no cambian en el diff. Esto no demuestra por sí solo compatibilidad completa.
- **Layout SCAD:** corrige centrado del bloque de etiquetas y busca hueco delante/detrás de los tubos; si no cabe, clampa y avisa. La app debe conservar su packing seguro/placas múltiples, no copiar ese fallback potencialmente solapado. Los previews de ajuste de etiqueta quedan comentados en esta fuente.
- **Dependencia pendiente:** mantiene `include <threads-scad/threads.scad>`, pero sólo se recibió el archivo principal. Se conserva la biblioteca de marzo como referencia independiente; confirmar hash o comparar la del otro ordenador antes de atribuir equivalencia a la rosca completa.

Para integrar: además de la comparación geométrica y revisión explícita indicadas abajo, revisar la caché por variante: dos tramos intermedios ya no son necesariamente idénticos porque su fase depende del índice/offset ensamblado. No reutilizar una sola malla central por tipo. El preview de etiqueta tampoco puede invocar directamente los módulos debug comentados de esta fuente. Mantener el proyecto actual intacto durante la comparación; recuperar las mejoras en JSCAD sin sustituir el runtime por OpenSCAD.

### Procedencia y estado

- Archivo del usuario: `/home/raulg/Descargas/Deep+Rock+Galactic+Game+mat+Storage (1).3mf`.
- SHA-256: `3d70cbc67730ed4bf647e3bafb2b218db2571797b5cd26b444683aa5053d72fc`.
- Metadata: creación/modificación 2026-05-15, Bambu Studio 02.05.00.66, MakerLab OSCAD, diseñador `satanin`, título `Deep Rock Galactic Playmat storage`. MakerLabFileId `177790678371999738`, DesignModelId `USdd64d8c05775bb`, DesignProfileId `765880917`.
- El último commit disponible del repositorio local es `bf43f5c`, del 2026-03-08. No se encontró una fuente posterior en las carpetas locales revisadas. El 3MF contiene mallas y metadata de laminador, pero no el SCAD ni parámetros editables del generador.
- El usuario cree que la última fuente está en otro ordenador y prevé recuperarla. Pendiente recibir ese archivo, sus bibliotecas y, si existen, los parámetros usados para este 3MF. No reconstruir por aproximación las mejoras mientras se espera esa fuente.
- Objetivo acordado: InsertForge como ubicación principal del generador y sus mejoras, con revisiones reproducibles; mantener JSCAD y usar OpenSCAD como referencia.

### Diferencias confirmadas y medidas de referencia

| Aspecto | Fuentes de marzo / v3 actual | Evidencia del 3MF de mayo |
| --- | --- | --- |
| Continuidad del patrón | Cada sección reinicia el patrón con su Z local; la base lo inicia después del chaflán | Compensación de fase según la posición Z ensamblada; continuidad visible también en las fotos impresas |
| Marco de etiqueta | No contiene el marco sobresaliente de esta referencia | Marco liso elevado alrededor del hueco, incluido puente inferior; sobresale aproximadamente 0,82 mm respecto al radio del cuerpo |
| Envolvente de tapa | La planificación actual usa el cuerpo circular | Cuerpo nominal Ø70 mm y ancho X de tapa 70,81868 mm por el marco unilateral; debe contarse al colocar/exportar |
| Etiqueta de esta muestra | Defaults de ancho12/espesor0,8 mm | Malla de etiqueta 14 × 118 mm; placa de1 mm y clip que añade0,5 mm. Son medidas de esta muestra, no nuevos defaults confirmados |

Las tres secciones miden aproximadamente226,666672 mm de alto. El cuerpo visible de base/intermedia mide191,666672 mm, con solape macho35 mm: longitud ensamblada inferida610 mm. Cuerpo Ø70 mm, hueco inferido Ø62 mm y pared nominal4 mm; chaflán inferior2 mm. Las cotas observadas de macho y entrada hembra son compatibles con la interfaz de marzo y holgura diametral0,6 mm, **pero no se ha demostrado aún equivalencia completa de roscas ni encaje en ambos sentidos**.

La tapa está centrada por su caja envolvente en Bambu: su eje cilíndrico es X≈−0,409339905 mm, Y=0 en coordenadas de la malla. No medir el relieve desde el origen de esa caja: corrigiendo el eje, el radio máximo es≈35,8200025 mm frente al radio nominal35 mm. El marco es volumen positivo, no simplemente una banda sin grabado.

El análisis de fase usa los vértices del fondo del grabado, radio≈34,5 mm, radio de referencia del patrón34,9 mm y16 líneas (periodo22,5°). Tras invertir la orientación de impresión de la tapa, las dos familias de diagonales desplazan sus fases con signos opuestos. Respecto a la base, se midieron≈±0,375° en la intermedia y≈±0,6875° en la tapa (histograma con paso0,0625°). La compensación por offsets ensamblados191,666672 y383,333344 mm predice±0,338356° y±0,676712°, respectivamente. Esto respalda una fase global, además de la continuidad visual. La base de mayo tampoco reinicia la fase al terminar el chaflán; el inicio local a2 mm de marzo introduce≈3,283° de diferencia. No corregirlo girando piezas completas: se moverían también roscas y etiqueta; falta recuperar la lógica exacta y comprobar el ángulo final al apretar.

El texto `DEEP ROCK GALACTIC` es un `text_shape` independiente añadido en Bambu Studio (Segoe UI This, profundidad0,6 mm, espesor0,1 mm). No confundirlo con una función recuperada del generador SCAD.

### Evidencia disponible y reproducción

Dentro del ZIP, `3D/Objects/object_2.model` contiene la base (212183 vértices/424362 triángulos); `object_3.model`, la intermedia (231396/462792); `object_5.model`, la tapa (234879/469754); `object_4.model`, etiqueta y texto independientes (18/32 y1418/2796). Conservar los transforms/componentes al comparar, no sólo las cajas de malla.

Fotos incluidas en `Auxiliaries/Model Pictures/`: `IMG_0942.webp` muestra tres piezas desmontadas; `IMG_0941.webp` y `IMG_0939.webp`, el tubo montado y continuidad del patrón; `IMG_0945.webp`, detalle del marco de etiqueta. Se inspeccionaron las cuatro. Extracciones y arrays binarios temporales en `/tmp/insertforge-reference-3mf/` no son archivos persistentes: pueden regenerarse desde el 3MF. El archivo original del usuario es la referencia; no se ha añadido el ZIP ni sus fotos al repositorio.

### Retomar cuando llegue la fuente

1. Guardar la fuente recuperada y dependencias sin modificar, registrar hash/procedencia y comparar con `bf43f5c`. Recuperar sus defaults, rangos y restricciones combinadas, además de patrón, marco y cualquier otra diferencia.
2. Reproducir la muestra de 610 mm/Ø62 interior/pared 4/tres secciones con sus parámetros exactos; confirmar los valores inferidos antes de convertirlos en un preset. Comparar superficies en ambos sentidos contra las mallas del 3MF, incluyendo transforms, fase, chaflanes, marco y etiqueta.
3. Comparar interfaces de rosca macho/hembra, topes, solape y posición angular de cierre con marzo y con la referencia impresa. No cambiar holguras ni declarar compatibilidad sólo por compartir diámetro/paso.
4. Adaptar la lógica a JSCAD en una revisión explícita y reproducible. Conservar v3 y su referencia de marzo; no migrar ni alterar silenciosamente proyectos existentes. Mantener las medidas/opciones actuales del proyecto del usuario y su copia anterior.
5. Incluir el marco real en envolventes, Print bed y exports con las mismas poses; revisar respaldo alrededor del hueco y del clip, sin adelgazar pared ni reducir espacio útil. Añadir referencias de regresión para continuidad ensamblada y marco con patrón activado/desactivado.
6. Ejecutar pruebas geométricas y `pnpm run check`, revisar el 3MF en laminador y pedir aceptación del usuario. Si queda alguna incertidumbre física, aislar una muestra de unión/etiqueta; evitar repetir tubos completos sin una diferencia identificada que lo justifique.

Esta investigación no cambia geometría, límites, proyecto abierto ni generador. No supone aceptación física de v3. Pendiente principal: recuperar la fuente del otro ordenador.

Detalle de arquitectura: los sólidos se construyen en JSCAD y **Manifold 4.0.0 realiza las booleanas** de sus mallas, en doble precisión. No es JSCAD con BSP puro: ese intento dejó caras coplanares superpuestas en las transiciones y fue descartado, junto con sus reparaciones y particiones. La app no interpreta SCAD ni carga OpenSCAD WASM; sólo añade el núcleo geométrico Manifold (602 kB, unos 229 kB comprimidos), local al worker. No cambia el motor de los demás módulos. Licencia Apache-2.0 distribuida en `static/licenses/manifold-3d/LICENSE`.

Fuentes: `/mnt/CEREBRO/code/parametric-gamemat-storage/`, revisión `bf43f5c5ad77cf2b3454c75552f8ccace90b0673`. Copia, hashes, historial y referencias en [original/README.md](../../src/lib/models/gameMatTube/original/README.md). Las pruebas usan `@lofcz/openscad-wasm@0.0.2` (dependencia de desarrollo), backend Manifold, para ejecutar directamente esas fuentes sin modificar.

El documento **v3** identifica esta adaptación JSCAD; conservarlo sin cambiar la interfaz silenciosamente en el futuro. V1 mantiene el borrador JSCAD previo para reproducir sus archivos. V2 identificaba la ejecución SCAD anterior: abrirlo conserva sus parámetros y ofrece **Use JSCAD with these parameters**, que guarda antes una copia JSON y cambia sólo la versión del generador. No ejecutar SCAD como fallback. En v1, **Upgrade to v3 · Keep dimensions** guarda copia y usa `upgradeGameMatTubeToV3`: diámetro = diámetro del tapete + holgura diametral; longitud total = longitud del tapete + holgura longitudinal + ambos fondos; rosca hembra = solape macho anterior + 5. Conserva opciones existentes y verifica bore, envolvente, longitud, solape, número y altura de secciones. Rechaza fuera de límites sin redimensionar. Cambian los perfiles físicos del diseño a los originales v3, incluido el significado efectivo de la profundidad de patrón; no se promete compatibilidad con el prototipo v1.

## Defaults y límites

Diámetro interior 65 mm, longitud total ensamblada 430 mm, pared 4 mm, altura máxima de sección 240 mm, mínimo dos secciones, rosca hembra 40 mm y holgura diametral 0,6 mm. La rosca macho efectiva mide 35 mm. Fondos originales de 3,7 mm y chaflán de 2 mm. La longitud útil interior se muestra aparte: no añadir silenciosamente fondos ni holguras a la longitud total original.

Etiqueta intercambiable activada por defecto, ancho 12 mm, longitud solicitada 120 mm y espesor 0,8 mm. Se conservan guías, clip, rampa, holguras y límites dependientes del original. La pared original de 4 mm es válida: el mínimo añadido de 4,5 mm pertenece únicamente al borrador v1. Se conserva la exclusión de la zona hembra con pared inferior a 5,5 mm y el comportamiento automático original para paredes mayores. Desactivar la etiqueta no corta su alojamiento en la tapa (corrección original bf43f5c).

Patrón apagado por defecto: profundidad nominal 0,2 mm, diez líneas solicitadas (mínimo efectivo original de dieciséis), ángulo 45°, giro 1 y ancho 1,15 mm. El corte radial efectivo original con estos valores es 0,5 mm; no sustituirlo por una interpretación más superficial ni añadir franjas protegidas que cambien las piezas.

`gameMatTubeOriginal.ts` reproduce rangos del Customizer y restricciones combinadas para avisar antes de generar. Los asserts originales se ejecutan en el oráculo de pruebas; la app usa sus equivalentes TypeScript. El cálculo de secciones conserva la recursión original sin el tope añadido de 64: hay casos originales válidos de 77/80 piezas con pared 5,5, longitud 1200, altura 60 y rosca 50. No reducir paredes ni huecos para aceptar una configuración. Los campos adicionales de tolerancias de etiqueta/patrón mantienen sus defaults y rangos originales.

## Integración y exportación

Revisión UI 2026-12-13: `CustomWorkspaceInspector` compartido con Custom Designer, con defaults históricos conservados. Print setup / Project / Selected part y accesos Print / Project / Part, cabeceras a ancho completo y subsecciones Dimensions / Manufacturing / Surface pattern / Label / Project files and exports. Medidas y exports se agrupan por ámbito; los límites y parámetros anteriores se conservan. Error único con campo asociado, progreso con altura reservada y espacio de Plate conservado entre vistas. El canvas usa un contenedor posicionado absoluto dentro del espacio flex del visor para impedir que sus dimensiones intrínsecas realimenten el layout; el usuario confirma corregida la vibración observada. Pendiente aceptación final de la organización visual.

Verificación UI: cinco flujos del módulo correctos (incluidos plegado/jerarquía, estabilidad durante 60 frames y cambio de vistas, temas claro/oscuro, error único, alineación de campos, transición v2 y exports). Regresión adicional de estabilidad del documento v1 en viewport 1426×1301 durante 90 frames; se conserva su versión sin migrarlo. Regresión de Custom Designer al cambiar tema/densidad/Classic correcta. Capturas revisadas, `pnpm run check` sin errores ni avisos y build correcto. No se modifican modelos geométricos, worker, datos guardados ni rangos en esta revisión.

Módulo independiente de Layer, con guardado/importación JSON canónicos. Selector de módulos en filas iguales. Print bed es la vista inicial; botones Print bed / Assembled / Selected part. La posición ensamblada de la etiqueta también procede del módulo original de preview.

`layoutGameMatTubePrint` empaqueta las piezas con margen de proyecto y separación 6 mm, conserva los tubos de pie y apoya la tapa en su fondo cerrado. La etiqueta se coloca plana, admite giro de 90° alrededor de Z y placa adicional. Esas mismas transformaciones se usan en todos los exports. Manifold recibe las mallas JSCAD originales, sin snap global ni reparación posterior. Cambiar sólo cama/margen reutiliza los sólidos, manteniendo actualizados colocación y snapshot.

STL/3MF individual, ZIP de todos los STL y un único 3MF con todas las placas desde los sólidos cacheados del worker. El 3MF usa el escritor compartido y `group3mf`, proceso Extra Draft neutro y brim limitado por el margen; excluye la cama visual e incluye el snapshot que generó la geometría. Las mallas STL originales ya trianguladas se serializan sin snap/reparación redundante. Los demás módulos conservan su preparación habitual.

## Verificación y aceptación pendiente

Las siete referencias SCAD conservan su prueba byte a byte para detectar cambios del oráculo: base, tapa y etiqueta por defecto; tramo central y tapa de tres secciones; base con patrón; tapa sin etiqueta. JSCAD se compara por superficies en ambos sentidos (vértices, medios de arista y centroides con BVH independiente), envolventes, volumen y aristas de export. No se exige la misma numeración de triángulos entre motores ni se compara sólo volumen.

En las siete referencias, desviaciones muestreadas menores de 0,00001 mm y diferencias de volumen menores de 0,02 mm³. Umbral de regresión de superficie 0,00005 mm. El patrón conserva también la subdivisión del contorno a `$fs=0.45` y la diagonal más corta de cada quad de extrusión; usar la extrusión estándar de JSCAD dejaba una diferencia de unos 0,0038 mm, eliminada en la traducción final. La referencia con patrón se genera en unos 7 s en este equipo; no es una garantía de tiempo en otros navegadores.

| Referencia | Mayor distancia muestreada en ambos sentidos (mm) | Diferencia de volumen JSCAD−SCAD (mm³) |
| --- | ---: | ---: |
| Base predeterminada | 0,000004544 | −0,010578 |
| Tapa predeterminada | 0,000006292 | +0,010208 |
| Etiqueta | 0,000003058 | −0,000006 |
| Tramo intermedio, tres piezas | 0,000003522 | −0,009705 |
| Tapa, tres piezas | 0,000006292 | +0,009859 |
| Base con patrón | 0,000007620 | −0,003730 |
| Tapa sin etiqueta | 0,000006292 | +0,009448 |

La matriz de roscas compara por separado macho y cortador hembra en diámetros 20/65/150 mm, pared mínima 2,75 y paredes 4/5,5/20, roscas 20/40/50 y holguras 0/0,6/2. Se conservan las holguras solicitadas: ningún desplazamiento o ajuste para hacer pasar las pruebas. Las comparaciones miden los puntos muestreados, no certifican una cota Hausdorff continua ni reemplazan aceptación física.

Comprobaciones adicionales del patrón en radios 12,65/36,4/100,6 y ambos sentidos de giro, etiqueta con límites de espesor/clip/holgura, override por pared de 5,5, tapa con patrón+etiqueta, y alturas visibles igualadas. Las mallas de export comparadas exigen exactamente dos incidencias por arista.

88 pruebas unitarias aprobadas: planificación, límites, persistencia, STL, 3MF/placas, comparación con el original y regresión de fabricación Shelf. Check y build correctos. Tres flujos de navegador verifican defaults originales, cinco secciones/dos placas, etiqueta con pared de 4 mm, patrón, vistas, exports, recarga y transición explícita v2→v3 con parámetros/copia conservados. Se verifica además que esa transición no pide recursos OpenSCAD; el bundle final sólo contiene el WASM geométrico Manifold. Capturas de cama y ensamblaje inspeccionadas. El flujo existente de Projects también pasa y comprueba los workers de los otros módulos. Smoke del servidor de desarrollo correcto en 127.0.0.1:5179; se conserva levantado para el usuario.

Pendiente aceptación del usuario de la integración y revisión del 3MF en su laminador. Se conserva la experiencia impresa del diseño original; no se propone repetir los tubos completos ya probados. Si aparece alguna diferencia de runtime, colocación o proceso, aislar primero esa diferencia y limitar cualquier prueba física necesaria a ella. No declarar validada la integración ni la configuración de laminado sin confirmación. Sin versión, commit ni push en esta iteración.
