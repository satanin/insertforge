# Kallax Custom Designer — seguimiento y propuesta

## Iteración 45 — integración en main como fase de pruebas

Resultado final de navegador:58 casos sobre build de producción,56 correctos y dos fallos previos de cámara Shelf (y=107,5625 frente a una expectativa antigua<60); ambos se reproducen en main a2fdf67. Todos los flujos de Custom Designer pasan, incluido disclaimer en las tres vistas, catálogo readonly, edición3D, interiores y exports. Preparación/exportación local de presets pasa en desarrollo por separado. Los tests previos no se modifican para ocultar estos fallos. Validación física y valoración de las últimas opciones permanecen pendientes.

El usuario autoriza integrar el módulo en main con disclaimer. La integración parte de origin/main a2fdf67 y conserva sus siete commits posteriores a la separación, incluidos ajustes de Modular Drawers y procesos de impresión. El desarrollo de Custom queda recogido en f56d2a4; la integración se prepara en codex/kallax-custom-main con versión1.2.58. Se combinan importaciones de migración, reglas y documentación; las hojas de controles conservan la versión vigente de main. El tipo compartido de perfiles acepta ajustes escalares/arrays sin obligar a que Custom incorpore parámetros nuevos del proceso Drawer de Shelf.

Projects indica Test phase en la tarjeta de Custom Designer y el inspector común mantiene el aviso en2D,3D y fabricación: encaje, resistencia e imprimibilidad siguen en validación. README y changelog reflejan ese estado. Los presets de autor permanecen exclusivamente en desarrollo y sólo el catálogo del repo se distribuye. No se declaran validados los ensayos físicos pendientes.

Validación de cálculo: check0 errores/advertencias y build correcto. Suite completa:669 tests correctos, uno omitido y tres fallos previos de defaultProjectGeometry (volúmenes Counter tray, More counters y Counter Box). Los tres se reproducen con los mismos valores en main a2fdf67 sin la integración; no se modifican geometrías ni umbrales de esos tests. Primer pase de navegador en servidor dev sufrió recarga del optimizador de dependencias; los tres flujos Shelf afectados se repiten correctamente tras estabilizarlo y también en el build estático. La validación final de navegador se hace sobre producción.

## Iteración 44 — catálogo del sistema y preparación local

Verificación: check sin errores/advertencias y build correcto. Navegador contra build estático de producción confirma ausencia de autoría/exportación e ignora un borrador sembrado en localStorage, manteniendo carga de plantillas. En desarrollo pasan guardar/importar/renombrar/borrar/cargar y exportación de JSON con nombre, snapshot y extensión esperados. Servidor temporal de producción detenido tras comprobarlo; dev5178 conservado.

El usuario aclara que quiere unos pocos proyectos del sistema y acepta prepararlos localmente para añadirlos al repo. La autoría de presets queda detrás de import.meta.env.DEV: guardar/importar/renombrar/borrar y la lectura de borradores del navegador desaparecen en producción. Los borradores existentes se conservan en almacenamiento local sin publicarse. Export preset · JSON descarga un snapshot individual para revisión e incorporación manual al catálogo. Los usuarios de la app publicada sólo pueden cargar el catálogo incluido en el build.

El catálogo está en src/lib/presets/kallax-custom/*.json y se importa/valida mediante kallaxCustomSystemPresets.ts. IDs y nombres únicos y esquema completo validado; instrucciones de preparación y revisión en README de esa carpeta. Catálogo específico inicialmente vacío hasta que el usuario elija/exporte sus proyectos; las tres plantillas paramétricas siguen disponibles. Añadir JSON al repo y publicar es una operación explícita, no efecto de guardar un borrador local. Los presets del sistema no tienen acciones de renombrado/borrado desde la app, tampoco en desarrollo.

## Iteración 43 — presets personalizados

El usuario quiere convertir proyectos propios en presets. Project templates añade nombre y Save current as preset, grupo My presets, Rename/Delete y lectura directa de proyectosJSON mediante Import preset. Guardar/importar/renombrar/borrar sólo modifican la biblioteca local, nunca el proyecto abierto. El snapshot incluye medidas, espesores, frontales, interiores/excepciones e impresora; excluye borradores de navegación, cámara y nombre del proyecto. Cargar recupera valores exactos tras confirmación, sin reescalar como las plantillas incluidas, conserva nombre del proyecto actual y se registra en un único Undo. LosJSON guardados siguen siendo el mecanismo de copia/traslado entre dispositivos.

Biblioteca independiente en localStorage insertforge-custom-project-presets-v1, con decodificación estricta mediante parseCustomDesigner, nombres/IDs únicos y límite50. Guarda copia independiente; una escritura fallida no cambia la lista en memoria. Si no puede leer la biblioteca existente, no habilita escrituras que la sobrescriban. Importaciones con nombre repetido reciben sufijo; una creación/renombrado duplicados se rechaza. No hay sincronización entre navegadores ni cambios de formato del proyecto.

Check sin errores/advertencias, seis tests de presets/plantillas correctos y tres flujos navegador: guardar/cargar/cancelar/Undo/Redo/renombrar/importar/borrar/persistir sin cambiar proyecto durante operaciones de biblioteca; regresión plantillas incluidas/rebaje v9 y accesos/reparto/apariencia del inspector. Pendiente valoración del usuario.

## Iteración 42 — plantillas y rebaje superior de frontal

El usuario pide proyectos tipo con cajones preparados y un frontal rebajado arriba para introducir los dedos. Project templates ofrece4 cajones2×2,6 cajones2×3 y5 con uno ancho abajo. Cada región contiene una shell y un cajón explícito, sin compartimentos. Usa hueco/profundidad/pared de shell/opciones interiores globales e impresora actuales; elimina excepciones/interiores previos y comienza con frontales lisos tras confirmación. Mantiene nombre del proyecto y conserva íntegra la configuración anterior mediante un Undo. No migra ni sustituye proyectos al abrir el editor. Rechaza plantillas que no caben con los ajustes actuales.

Top finger notch recorta42 mm de ancho y14 de profundidad desde el borde superior, con esquinas inferiores R7; sin saliente ni techo que puentear. Mantiene laterales/esquinas superiores y al menos10 mm nominales de frontal inferior con mínimo58×24 mm, paredes2 y suelo1,6. Conserva envolvente/contenido; el rebaje sólo atraviesa la pared frontal. Es global/individual y participa en Apply to compatible drawers. Formato v9 sólo al elegirlo; archivos anteriores no migran. Cambiar modo de divisores conserva v9 y protege ranuras extraíbles próximas al rebaje como para Finger opening. Preview, fabricación y export comparten sólido; comodidad y resistencia pendientes de impresión.

Check sin errores/advertencias,28 tests puros/geométricos correctos (plantillas con cantidades/reapertura/impresora/inmutabilidad, material del rebaje y versiones, regresión extraíbles). Cinco flujos de navegador correctos: carga/cancelación/Undo/Redo de plantilla, preview seis cajones con rebaje, guardado/recarga v9, merge con interiores, aplicación compatible, frontales anteriores e inspector compartido. Captura frontal inspeccionada. Pendiente valoración del usuario.

## Iteración 41 — selección3D más visible

El usuario pide reforzar el cajón seleccionado. La preview activa un contorno de ancho real en pantalla mediante LineSegments2: azul3px y halo blanco6px. Conserva colores y detalles de sólidos, prueba de profundidad y cámara; no se muestran aristas ocultas. Es opción explícita del TrayViewer, con comportamiento anterior por defecto para los demás usos. Geometría/materiales auxiliares se liberan al cambiar selección. Check correcto y dos flujos de navegador pasan (selección/edición/Undo sin reemplazar canvas y selección entre vecinas/giro). Captura frontal inspeccionada. Pendiente valoración del usuario.

## Iteración 40 — selección y edición directa en3D

Verificación final: check sin errores/advertencias. Los42 flujos de navegador comprobados entre lote (41 pasan y uno detecta etiqueta accesible del inspector) y repetición tras corregirla; repetidos selección shell/cajón, selección entre vecinas/giro y accesos/reparto/apariencia del inspector, los tres correctos. Se comprueba selección sin modificar JSON, edición desde3D, Undo y conservación del elemento canvas. Totales3D reciben nombre accesible propio para distinguirlos de las lecturas del inspector.

El usuario pide seleccionar desde la preview como Modular Drawers. Se reutiliza onMeshFaceClick del TrayViewer compartido (descarta gestos de más de5 px), sin modificar su cámara ni controles. La preview conserva rangos de triángulos asociados al propietario de cada sólido visible, después de filtros/extracción/lift; shell selecciona shell, cajón o inserto selecciona su cajón. Contorno separado, sin teñir colores. Se comparte el inspector completo entre2D y3D, con ruta Shell/Drawer en la selección y controles de vista bajo sus opciones. Navegar cajones implícitos sólo crea borrador; no modifica JSON ni historial hasta editar.

Al editar, la preview actualiza su snapshot y el worker regenera sólidos sin desmontar TrayViewer; Undo/Redo siguen disponibles en3D. Se conserva la geometría anterior hasta recibir la nueva. Datos de picking y geometrías auxiliares se renuevan/disponen junto con las mallas. No cambia formato de proyecto ni sólidos por seleccionar. Pendiente valoración del usuario.

## Iteración 39 — confirmar unión con interiores

Verificación: check sin errores/advertencias y tres flujos de navegador correctos: confirmación/cancelación con interiores anidados y otro sin divisiones, Undo/Redo completo, autoalineado Shell2/4 y merge no hermano con export/reapertura.

El usuario señala que Merge queda bloqueado por interiores aparentemente vacíos y pide confirmar su descarte sin borrarlos manualmente. Un layout guardado puede tener una única región sin divisiones visibles; no se interpreta como ausencia de datos, pues puede contener excepciones. Tras comprobar la unión rectangular y el autoalineado existente, Merge identifica los interiores hijos de las regiones seleccionadas y solicita confirmación. Aceptar elimina esos niveles y descendientes mediante removeInterior (también sus excepciones) en un borrador local, y sólo guarda al completar la unión. Cancelar no cambia proyecto ni historial. Una sola operación de Undo recupera las regiones y todos sus interiores; se mantienen las demás validaciones de locks, opciones incompatibles y tamaño. Sirve tanto para shells como para cajones con compartimentos. Pendiente valoración del usuario.

## Iteración 38 — tirador compacto con cavidad superior

Tras boceto conceptual A y autorización del usuario, Integrated pull pasa de ancho42 a34 mm conservando saliente12 mm. La sección continua de rampa45° recibe redondeo0,8 mm y altura superior8 mm respecto al centro del frontal. Cavidad abierta hacia arriba de28×7 mm con esquinas redondeadas2 mm, profundidad6 mm; labio exterior2,5 mm y mejillas3 mm. El fondo no atraviesa la rampa (reserva nominal mínima próxima a3 mm en su extremo delantero) y el cortador no llega al frontal ni al contenido. No cambia envolvente de cajón/shell, cara de apoyo ni límites mínimos de frontal58×32 mm. No cambia formato; el modo integrado actual usa el nuevo prototipo, también en sólidos de fabricación/export.

Check sin errores/advertencias y10 tests geométricos de frontales correctos. Sondas comprueban apertura superior, labio, mejillas/fondo sólidos, ancho34, frontal intacto y ausencia de invasión de cavidades. Flujo de navegador de frontales global/individual, preview, Undo/Redo y recarga correcto; captura del tirador compacto inspeccionada. Pendiente valoración de preview y pruebas de laminado, ergonomía y carga: las comprobaciones nominales no validan resistencia.

## Iteración 37 — aplicar frontales sólo donde caben

El usuario propone girar Finger opening o aplicarlo en lote excluyendo los cajones pequeños. Se implementa la segunda opción como acción explícita tras el rechazo global: Apply … to compatible drawers. Conserva los márgenes y abertura actuales y las opciones individuales existentes. Para los cajones que heredan el global y no admiten el nuevo frontal crea excepción Plain front, materializando sólo los interiores implícitos que requieren esa excepción. Muestra lista Shell/Drawer de excluidos; guarda todo en una sola operación deshacible y formato existente v6. No redimensiona contenido ni modifica geometría del agarre. Girar/reducir la abertura queda fuera de esta iteración.

Diez tests de frontales correctos, incluida mezcla de shells pequeñas/grandes, conservación de entradas y roundtrip. Tres flujos de navegador comprobados entre lote y repetición: rechazo local, aplicación parcial/Undo/Redo/recarga y frontales globales/individuales con preview. La prueba espera el guardado diferido antes de leer localStorage.

El usuario también señala la posición de50% y confirma que manipulaba la pared vertical. El centro de la franja completa es correcto; tras explicarlo confirma que lo ve. Se aclara la referencia desplazada como50% target con distancia away y un conector hacia la pared activa, manteniendo verde50% sólo al coincidir. Pendiente valoración del ajuste visual.

## Iteración 36 — centro visible fuera del umbral de proximidad

El usuario echa en falta50% en una distribución desplazada. El filtro anterior ocultaba todas las referencias cuyo centro estuviera a más de5 mm, incluso al manipularlas. Ahora hover, foco y arrastre muestran el centro del separador activo a cualquier distancia; en reposo se mantienen los avisos cercanos y el verde sólo indica coincidencia real. El imán conserva3 mm. Check correcto y cinco flujos de navegador pasan: nuevo caso a20 mm con foco/salida, recuperación al centro y cuatro arrastres en cruces. Pendiente valoración del usuario.

## Iteración 35 — rechazo visible de frontales

El usuario comunica que Finger opening vuelve al valor anterior sin explicación visible en Project. La validación ya rechazaba cajones que no cumplen los mínimos, pero enviaba el error a Selected module. Ahora cada selector de frontal muestra su error debajo, con role alert y asociación accesible mediante aria-describedby/aria-invalid. Conserva el valor y proyecto anteriores al rechazar; una selección válida o modificación posterior limpia el aviso. No se relajan mínimos geométricos.

Se reproduce con apertura de30 mm de alto: aparece el mínimo58×26 mm y tamaño disponible junto al selector, JSON permanece intacto y Plain front limpia el aviso; ampliando el espacio se aplica Finger opening. Check sin errores/advertencias. Pendiente valoración del usuario.

## Iteración 34 — referencia de centro50%

El usuario pide reconocer una división a mitades iguales y recuperarla al moverla. Se calcula el centro del espacio rectangular ocupado por las regiones inmediatamente adyacentes al separador, también en interiores y ambos ejes. Una vecindad en L no ofrece un centro ambiguo. Se refiere al espacio asignado, no a las medidas útiles tras descontar paredes; la ayuda lo explica bajo demanda.

El plano muestra50% en verde cuando coincide y referencia ámbar/distancia al acercarse hasta5 mm. El imán opcional existente propone también ese centro a menos de3 mm, respetando rango, locks y validación de interiores. Flechas y campos siguen siendo exactos. El resumen ocupa la fila estable ya reservada; las guías no capturan eventos ni cambian el área del plano. Sin cambios de formato ni geometría por activar la opción.

Verificación: check sin errores/advertencias,32 pruebas puras correctas y ocho flujos de navegador (centro/imán/Undo/flechas, continuidad, altura estable, táctil y cuatro capturas en cruces). Captura de centro restaurado inspeccionada. Pendiente valoración del usuario.

## Iteración 33 — altura estable al cambiar de shell

El usuario señala que Fill space from aparece sólo para algunas shells y reduce el diagrama al mostrarse. Se reserva una fila contextual mediante un label/select siempre presente: cuando no aplica, visibility:hidden e inert lo ocultan y lo excluyen de foco/accesibilidad sin retirar su espacio. Restore shell ocupa esa misma fila, a ancho completo si es la única opción visible o junto a Fill si aplican ambas. La reserva se conserva también sin selección y en interiores. No se fija una altura arbitraria en píxeles ni se añade scroll.

Prueba de regresión reproduce cinco shells como en la captura y compara posición y tamaño del rectángulo del dominio y altura de la barra entre Shell4 (selector visible), Shell5 (oculto) y un hueco heredado con Restore, antes/después de restaurarlo. Comprueba que el panel izquierdo no tiene desbordamiento vertical. Check sin errores/advertencias; ocho flujos de navegador comprobados entre lote y repetición del caso con fixture heredada válido (estabilidad, imán, borrado, táctil y cuatro capturas en cruces). Capturas con selector visible/oculto inspeccionadas; pendiente valoración del usuario.

## Iteración 32 — cabecera compacta e inspector desde arriba

El usuario aporta comparación con Modular Drawers y pide recuperar la franja superior casi vacía. Se elimina la cabecera global de tres líneas: nombre del módulo y medidas de apertura viven en la cabecera del inspector, como en la referencia; un nombre de proyecto personalizado sigue visible allí y en el selector general. Vistas2D/preview/fabricación y Undo/Redo comparten una fila compacta dentro del panel izquierdo. Los tres modos reciben el mismo snippet de navegación mediante CustomWorkspaceFrame.

El inspector empieza directamente bajo la barra general de la app, independiente de la altura de los controles izquierdos. La fila aislada Kallax desaparece en raíz; al editar interiores se conserva la navegación Kallax → Shell → Drawer. Se añade comprobación de la cota superior del inspector respecto a la navegación, además de conservar reparto/canvas al cambiar apariencia.35 flujos Playwright correctos, incluidos cabecera, imán/Undo/recarga, split/delete y captures en cruces. Check sin errores/advertencias. Capturas claras/oscuras inspeccionadas; pendiente valoración del usuario.

## Iteración 31 — guías de alineación e imán opcional de3 mm

El usuario acepta la barra inferior y pide distinguir separadores contiguos que parecen alineados. Se comparan sólo tramos paralelos independientes cuyos extremos se encuentran en la misma unión. Verde/check y guía discontinua indican alineación dentro del epsilon geométrico existente; ámbar/rombo y diferencia enmm indican desvíos hasta5 mm. Las líneas de referencia se resaltan al pasar/focalizar o arrastrar. La capa SVG no captura eventos y los sliders exponen el estado en su texto accesible. Los desfases positivos menores de0,01 se muestran como <0,01, nunca como0,00.

El usuario pide un imán opcional y amplía el margen inicial a2 o3 mm; se fija3 mm. Alignment magnet aparece bajo el plano, apagado por defecto y guardado sólo como preferencia del navegador, fuera del JSON. Al arrastrar propone el eje contiguo más próximo a menos de3 mm; comprueba el rango de tamaño/bloqueos y el reflow de interiores antes de aceptarlo. Si no puede, conserva el movimiento ordinario. Las flechas mantienen movimientos exactos y los campos numéricos no se corrigen por el imán. El gesto completo se guarda en un único paso de Undo; Escape conserva la cancelación habitual. Activar/desactivar no cambia piezas ni esquema.

El resumen de alineación reserva altura fija para no cambiar la escala del SVG durante el arrastre. Agrupa alineaciones exactas por eje y limita las etiquetas de desfase para evitar que un plano grande empuje los controles fuera de vista. Pruebas puras de continuidad en ambos ejes, exclusión de cortes lejanos/solapados, umbral3 mm, locks/mínimos y precisión:29 tests dirigidos correctos. En navegador pasan magnetismo real, Undo/Redo, preferencia al recargar y diferencia0,5 mm sin imán. El usuario acepta visualmente las guías y solicita después compactar la cabecera; último ajuste de cabecera pendiente de valoración.

## Iteración 30 — controles de distribución bajo el plano

El usuario pide situar Split bajo el diseño como en Modular Drawers y añade Delete shell. La vista2D tiene una barra propia con selección actual, Split vertically, Split horizontally y Merge selected para los tres niveles. En shells añade Delete shell, Fill space from cuando hay varios lados posibles y Restore shell para huecos heredados. Se conservan las mismas acciones, validaciones y Undo; se retiran sus duplicados del inspector. El borrado sigue redistribuyendo el espacio entre vecinas y protege la última región.

Botones en parejas de igual ancho, acción única restante a ancho completo y ayudas mediante HelpRow/HelpTip sobre el botón. El SVG puede ajustarse a la altura restante del área de dibujo para que la barra no quede desplazada ni solapada por su mínimo anterior. Selección múltiple y parámetros permanecen en el inspector. Las ayudas de esta barra usan placement superior y modo pasivo al pasar el cursor: no interceptan clics en acciones contiguas; fijarlas por pulsación táctil conserva interacción. Los valores predeterminados de HelpTip para otros controles se conservan. Pasan split/delete/Undo y navegación en pantalla estrecha; el usuario acepta la ubicación de la barra.

## Iteración 29 — referencia visual de Kallax Modular Drawers en main

Petición explícita del usuario: comparar la versión actual de main y adaptar la UI del Custom Designer. Se consultan ShelfWorkspace (navegación, grupos, resizer), ShelfProjectOptions (archivos, opciones y export), ShelfManufacturingEditor y shelfControls. No se modifican archivos del repositorio principal. El motor y el documento libre de carcasas/cajones/compartimentos permanecen independientes del sistema de retícula de Modular Drawers.

CustomWorkspaceFrame reutiliza PaneGroup/Pane/PaneResizer, con75/25 inicial ajustable y disposición vertical en móvil. CustomWorkspaceInspector comparte Print setup → Project → Selected, encabezados con ámbito y accesos rápidos fijos que abren y desplazan a la sección. Los tres modos usan el mismo marco e inspector:2D mantiene distribución/navegación/interiores; preview traslada visibilidad, extracción e inspección al lateral; fabricación separa export del proyecto de selección/export de placa y piezas. Los estilos compartidos de Shelf se sincronizan con los cambios visuales de main (espaciado, ámbitos en encabezado, medidas en dos columnas y lecturas únicas a ancho completo).

CustomPrintSetup centraliza el formulario opcional de volumen y sus errores. Disponible en2D, preview y fabricación; aplicar desde2D/preview conserva la vista, desde fabricación regenera placas como antes. Abrir secciones, ajustar paneles o cambiar apariencia no modifica el documento. Se conservan callbacks de edición, historial, workers, orientaciones, cortes, perfiles y escritor STL/3MF. Las opciones específicas del sistema Modular no se copian al Custom Designer.

Verificación:34 flujos Playwright correctos en lote; tras ajustar marcos anidados/padding y el nombre Export parts se repiten cuatro flujos correctos (divisores, descargas STL/3MF, paneles/temas y placas). El nuevo caso comprueba accesos Print/Project/Selection, arrastre del resizer, documento intacto y conservación del canvas al cambiar apariencia. Check final:0 errores/advertencias; build correcto. Capturas claras/oscuras del inspector2D, preview y placas inspeccionadas. Main original permanece sin cambios. Pendiente valoración visual del usuario; no se declara cerrada la revisión global de UI.

## Iteración 28 — primera revisión de UI

El usuario aplaza redondeos, scoop y demás pendientes funcionales para revisar la interfaz. Autoriza aplicar los hallazgos de una pasada de escritorio. El inspector coloca primero selección, dividir/unir y acceso al interior; Project conserva identidad/archivos y Project settings agrupa opciones globales, ambos plegados inicialmente. Dividers mantiene su ámbito explícito de cajón. Se refuerza el indicador frontal/superior, se presentan medidas editables a dos decimales sin redondear datos geométricos y se explican motivos de bloqueo. Reset compartments / Reset drawer layout distingue restablecer interiores de borrar una carcasa.

Entrar en un interior sin configurar crea sólo un borrador de navegación; ni guarda ni añade un paso de historial. La primera edición persiste la cadena de niveles junto con el cambio. Undo/Redo conserva el contexto mediante interiores predeterminados transitorios cuando ya no existe en el documento restaurado. Guardados y exports no dependen de la navegación para materializar piezas predeterminadas.

Manufacturing sustituye la vista general lineal por tarjetas numeradas con huellas superiores de envolventes. Abrir una tarjeta muestra la placa real en3D. La lista filtra por shell y tipo; cada pieza permite abrir su placa y añadir contorno. Los filtros sólo afectan inspección:3MF de placa/proyecto conserva todos sus objetos y STL exporta la pieza nombrada. Las huellas ajenas se atenúan en la vista general. Sin cambios de cortes, perfiles, empaquetado ni sólidos exportados.

Avisos de contacto demasiado corto o respaldo insuficiente muestran explicación breve/acción sugerida, diagnóstico completo bajo HelpTip y botones para inspeccionar cada shell. Preview aísla la shell sin cajones; Manufacturing abre su lista filtrada. Se conservan detalles numéricos originales para los casos al límite. Check final sin errores/advertencias y build correcto. Navegador:32 casos pasan en lote; el restante actualiza la expectativa antigua de guardar un nivel vacío al visitarlo y pasa después junto a otros cuatro flujos sobre el build final (33 casos distintos comprobados). Capturas del inspector, compartimentos, tarjetas y pieza inspeccionada revisadas. Pendiente valoración del usuario sobre organización, vistas y terminología. No se declara cerrada la revisión global de UI.

## Iteración 27 — divisores extraíbles, prototipo

Divider type permite Fixed o Removable · slotted por cajón, dentro de Edit compartments → Dividers. Ausencia de modo conserva la geometría fija anterior; elegir extraíble guarda v8. Altura nominal Full/Custom se conserva (mínimo6 mm para extraíbles). Plan puro extrae contactos de celdas y une segmentos colineales: un T produce dos paneles y un cruce también dos, con ranuras a media madera complementarias. Longitudinales, con apertura superior, se colocan primero; transversales, con apertura inferior, después. Se rechazan tiras cortas, ranuras demasiado próximas, esquinas y webs insuficientes, sin alterar la distribución.

Las guías se restan dentro de las reservas existentes del divisor y del material de paredes/suelo; no se añaden nervios dentro de las celdas útiles. Ranura nominal igual al grosor reservado, inserto0,4 mm más delgado (0,2/lado), mínimo nominal2 mm → inserto1,6. Profundidad0,8, pared/suelo mínimo2 → respaldo1,2. El panel apoya sobre el fondo de la ranura, entra0,6 en cada pared y termina0,2 bajo la altura nominal. Las ranuras de pared alcanzan toda la altura para permitir bajar insertos cortos desde arriba. Se exige margen frente a huecos para dedos; una ranura incompatible rechaza la opción y conserva el modo previo. No se declaran retención ni resistencia validadas.

Paneles independientes conservan propietario de cajón/shell. Preview los distingue en verde/teal, permite mostrar/ocultar y elegir longitudinales/transversales; Divider lift extrae primero el cajón al100% para no simular montaje atravesando el techo. Son controles de inspección, fuera del documento. Manufacturing orienta paneles planos y sólo empaqueta girosZ; no utiliza Keys de sección en láminas1,6. Si un panel excede la cama queda entero con aviso y export bloqueado: su segmentación es trabajo pendiente. STL y3MF incluyen piezas independientes. Procesos de insertos: Extra Draft0,28, global si sólo hay insertos y por objeto en proyectos mixtos; Shell/Drawer conservan sus perfiles.

Se revisó el separador ranurado de Shelf: su geometría de orejas depende de cartas/guías y no resuelve este plano arbitrario. Se reutilizan generación/CSG, orientación, empaquetado y escritor3MF existentes; el nuevo plan no importa JSCAD en el editor2D. Pruebas cubren tiras, T, cruce y T escalonadas; ausencia de colisiones entre piezas y con celdas útiles, barrido vertical muestreado en orden de montaje (incluidas paredes altas/insertos cortos), backing, retirada de restricciones y codec. Flat packing, avisos de sobrecama y perfiles nativos en3MF también comprobados. Playwright prueba Fixed/Removable, Undo/Redo, recarga, lift/grupos/visibilidad y STL separado. Capturas montadas y levantadas inspeccionadas. Pendientes tolerancias impresas, carga/desgaste y segmentación de paneles largos.

## Iteración 25 — altura de divisores fijos

El usuario valida frontales y preview, plantea revisar peso/resistencia antes de imprimir y decide continuar diseño. Frontal enrasado como objetivo, sin variante superpuesta; frontal independiente opcional/aplazado. Se continúa con altura de divisores interiores, uniforme por cajón: Edit compartments → Divider height permite Full height o Custom height. Se mide sobre el suelo interior, con mínimo nominal2 mm y máximo igual a altura útil real. Full sigue al padre; Custom permanece en mm y bloquea un redimensionado que no lo contenga.

InteriorLevel.dividerHeight se almacena sólo en niveles compartments, formato v7 tras personalización explícita; abrir/mantener Full no migra. Se conserva al reflow, cambios de frontal, impresión y presencia de shell. Decoder rechaza referencias de tipo incorrecto, versiones anteriores con altura, no finitos y límites inválidos. El modelo conserva cavidades de celdas y añade un recorte superior del interior: reduce únicamente material de particiones, sin bajar paredes exteriores ni cambiar suelo, envolvente del cuerpo o distribución X/Y. Manufacturing y export usan ese sólido y comprueban material real para ubicar Keys.

Pruebas verifican material bajo/encima del divisor, paredes altas conservadas, ausencia de material añadido, restauración Full, altura fija al crecer, rechazo al menguar, v7, límites y fabricación335×335. Playwright prueba dos celdas,20→15 mm, Undo/Redo, rechazo de999 mm, preview y recarga sin cambiar plano. Captura inspeccionada con shell oculta: divisor corto y laterales completos. No valida rigidez ni resistencia de carga. Pendiente confirmación del usuario.

## Iteración 26 — nombre y archivos para retomar proyectos

Petición adicional del usuario: identificar cada proyecto y conservar ese nombre en guardados/exportables. Project muestra el Project.name existente y permite editarlo; no se añade nombre al esquema de geometría ni se altera la versión por renombrar. Campo no vacío, autosave habitual, nombre visible en cabecera. Save project JSON guarda el proyecto canónico completo con su nombre; Open project JSON valida tipo/schema antes de reemplazarlo, reinicia historial del documento y permite retomar la edición. Importación inválida conserva el proyecto actual.

STL y3MF llevan prefijo de nombre normalizado para archivo; placas3MF incluyen el nombre en metadata. Export envía al worker la identidad actual del proyecto, pero el snapshot embebido en Metadata/insertforge-project.json usa el CustomDesigner cacheado que produjo los sólidos, para mantener concordancia entre modelo y fuente. Los nombres de proceso permanecen Custom Designer v0.1/Drawer v0.1, independientes del nombre del proyecto. JSON sigue siendo la vía de reapertura en la app; no se implementa importador3MF.

Pruebas de archivo con Dados & Fichas verifican sanitización, escape XML, nombre original dentro del snapshot, reimportación canónica, igualdad del documento con la geometría preparada y ausencia de mutación del Project de entrada. Playwright nombra Dados Kallax, descarga JSON, renombra y recupera nombre desde el archivo, y comprueba filenames STL/placa/proyecto y snapshot3MF. Pendiente confirmación del usuario.

## Iteración 24 — primera configuración de frontales integrados y extracción

El usuario aplaza ensayos de exportación y prioriza frontales/tiradores. Se implementa una primera variante con frontal integral, manteniendo el retranqueo de la holgura existente: Plain front (geometría histórica), Finger opening y Integrated pull. Drawer fronts contiene el valor global; Individual drawer options permite excepción o Use global. Cambios entran en Undo/Redo, JSON y recarga. Formato v6 sólo al elegir modo, sin migración al abrir. Frontales superpuestos/intercambiables, encaje a presión y tiradores desmontables quedan para otra iteración.

El hueco para dedos es una cápsula horizontal42×18 mm, cerrada en su perímetro, en el centro del frente. Frente mínimo58×26 mm deja8 mm a cada lado y4 arriba/abajo; respeta unión de frontal a laterales y suelo. El tirador integral es una pieza continua de42 mm de ancho, con proyección exterior12 mm y rampa inferior a45° al imprimir suelo abajo; solapa0,6 mm sólo dentro del frontal existente. Frente mínimo58×32 mm conserva material bajo la raíz. Ambos exigen paredes≥2 mm y suelo≥1,6 mm. Son márgenes nominales de diseño pendientes de laminado/resistencia; el hueco tiene puente que requiere revisar en el laminador. No validar fuerza ni imprimibilidad mediante volumen o malla.

No se restan reservas nuevas al contenido, ni se cambian paredes/envolvente del cuerpo, carcasas o milanos. El saliente sí aumenta la envolvente física total del cajón y se mide desde el sólido real para Manufacturing; cortes y exports comparten ese sólido. El hueco resta material del frente. Preview oscurece únicamente superficies interiores orientadas hacia la entrada detrás de un hueco, para distinguirlo del fondo naranja; presentación sin alterar geometría ni STL/3MF.

Parser valida modos, IDs y mínimos contra dimensiones efectivas, incluidas excepciones de espesores, ignorando huecos explícitos sin cajón. Cambios de tamaño/grosor que invaliden un frente se rechazan antes de guardar. Split copia excepciones; merge exige igualarlas o Use global; quitar interiores/shells limpia referencias. Una restauración de shell conserva v6. Pruebas cubren volumen anterior intacto con Plain, saliente sin invasión de cavidades ni cambio de shell, hueco pasante con puente residual, herencia/limpieza/codec, límites pequeños y fabricación160×117 y335×335 con ambos modos. Playwright recorre global/excepción, Undo/Redo, preview, recarga y rechazo de tamaño incompatible. Pendiente valoración del usuario.

## Iteración 23 — perfiles propios a partir de Shell/Drawer v0.1

El usuario autoriza separar el proceso para poder optimizar Custom sin afectar los módulos anteriores. Nuevo bambuKallaxCustomProcesses.json guarda snapshots independientes: Insertforge Kallax Custom Designer v0.1, basado en Insertforge Kallax Shell v0.1, y variante Insertforge Kallax Custom Designer Drawer v0.1, basada en Drawer v0.1. Comparación inicial de todos los settings con sus fuentes: idénticos. No hay herencia de valores en runtime entre ambos catálogos; basedOn documenta su origen.

El escritor compartido acepta familia opcional de perfiles y base para mixtos. Sus argumentos predeterminados conservan los perfiles originales de Shelf Storage. Custom pasa expresamente su familia: shells y mixtos muestran Custom Designer v0.1 como proceso del proyecto; archivos sólo de cajones muestran la variante Drawer. Mixtos aplican también las excepciones por objeto, incluidas Keys según fuente. Se conserva contenedor neutro de máquina/filamento, herencia Extra Draft y brim limitado. Sin cambios geométricos ni de valores de proceso en este paso.

Pruebas verifican nombre propio global/incrustado, todos los valores por objeto y regresión de perfiles Shelf. Playwright descarga archivos reales y abre el ZIP para comprobar nombre y valores del proceso. Bambu Studio2.6.1.55 --info/--export-settings importa el proyecto descargado y devuelve el nombre Custom v0.1, capa0,28,2 paredes,2+2 capas,5% zig-zag,200/200 mm/s y brim4,8 mm para margen5. Esto verifica carga/configuración, sin laminado completo. Pendiente confirmación del usuario y laminado con su impresora/filamento; la revisión física del nuevo conjunto sigue pendiente.

## Iteración 22 — STL y3MF desde Manufacturing

STL individual en Parts on this view conserva la cara de apoyo y normaliza únicamente posición al origen. Permite piezas completas sin impresora especificada; con límites rechaza las que no caben. Export plate requiere placa seleccionada y volumen aplicado; Export project conserva todas las placas (hasta36, después exportar por placa). No incluye cama visual ni regenera cortes: worker conserva sólidos y documento de la vista, serializa en background y devuelve archivo descargable. Errores de export no eliminan la preview y Apply/Remove limits quedan bloqueados mientras prepara el archivo.

3MF reutiliza buildShelfPlatesExport y group3mf: mallas trianguladas/welded, objetos separados, placas Bambu y contenedor neutro de impresora/filamento. El escritor compartido admite perfil por pieza sin cambiar el comportamiento anterior por placa. Cada llave recibe el perfil del sólido que recompone. El espacio entre placas de la galería se elimina; dentro de cada placa se conserva la posición y orientación. Brim nominal5 mm limitado a margen−0,2 mm.

Revisión solicitada por el usuario: misma fuente bambuKallaxProcesses.json que Shelf Storage, sin copiar ni redefinir perfiles. Shell usa exactamente Insertforge Kallax Shell v0.1 (0,28 mm/2 paredes/2+2 capas/5% rectilíneo/200 mm/s paredes); Drawer v0.1 conserva3+3 capas y velocidades propias. Archivos homogéneos llevan el nombre del perfil en project_settings y process_settings; mixtos conservan Extra Draft global y aplican todos los valores de Shell/Drawer por objeto, incluidas llaves. Sólo brim se limita al margen, como en el sistema existente. Pruebas comparan todos los valores, nombres, herencia y ausencia de macros de máquina dentro del preset de proceso.

Pruebas verifican STL binario y límites/orientación, número y coordenadas locales de objetos/placas, ausencia de cama, vértices compartidos y rechazo de destinos inválidos/sin impresora. Los serializers JSCAD aplican generalize con snap: diferencia de coordenadas comprobada menor de0,001 mm en muestra, sin alterar tolerancias de encajes en el dominio. Playwright descarga STL/placa/proyecto reales desde el worker. Bambu Studio2.6.1.55 --info carga el archivo y reconoce nueve cuerpos manifold de la placa de prueba; no equivale a laminado ni resistencia. Intento de --slice con preset neutro no completa; al cargar máquina/filamento de referencia, el entorno CLI requiere un preset process_full que no está disponible. Se deja pendiente laminado con impresora/filamento reales y prueba física del usuario. Sin export de G-code ni envío a impresora.

## Iteración 21 — alineación automática menor de5 mm

Tras validar la unión explícita, el usuario pide evitar el error inicial y el segundo botón cuando la diferencia está por debajo de un umbral de5 mm. Merge selected aplica ahora directamente el candidato de alineación válido si su desplazamiento es estrictamente menor de5 mm. Se retiran estado/propuesta visual y Align and merge. La ayuda de selección explica el comportamiento. Umbral compartido en MERGE_ALIGNMENT_THRESHOLD_MM, distinto de las tolerancias geométricas o de fabricación.

Mover frontera, validar partición, heredar opciones y reflow de interiores siguen usando las comprobaciones existentes antes de guardar. Locks o interiores incompatibles rechazan el cambio sin mutación; una sola operación Undo revierte alineación y unión. Casos exactamente5 mm y superiores no se autoalinean. Pruebas recorren0,4/2/4,999 mm, ambos signos y5/5,001 mm, locks y selecciones no rectangulares. Pendiente confirmación del usuario del nuevo flujo automático.

## Iteración 20 — unión con fronteras casi alineadas

La captura de Shell2/4 contiene una frontera en x=242 mm arriba y x=242,4 debajo. Su unión estricta no es rectangular: el bounding box incluiría una tira de otra shell. No se aumenta la tolerancia geométrica ni se ignoran solapes. Al fallar Merge selected se busca una reparación explícita de hasta0,5 mm, límite de interfaz y no tolerancia de encaje. Se prueban desplazamientos de fronteras existentes hacia otra frontera paralela del contorno seleccionado; sólo se propone uno si mover+unir produce una partición válida. Se prefiere menor área desplazada.

La UI muestra eje, cotas y diferencia, y ofrece Align and merge. Hasta ese clic no se modifica el documento. Se validan también opciones individuales y reflow de interiores; un bloqueo puede invalidar un movimiento y hacer que se pruebe el otro. La reparación y unión se guardan como una sola operación Undo. La propuesta deja de mostrarse si cambia el documento, nivel o selección. Diferencias mayores o selecciones con forma realmente no rectangular conservan el error normal.

Prueba reproducida con seis regiones: top78,2 mm y pared242 frente242,4; ajusta sólo Shell1/2 y une2/4, conservando3/5/6. Casos de locks, alternativas, unión ya alineada y diferencia2 mm cubiertos. Check sin errores/advertencias y Playwright del flujo con Undo correctos. El usuario confirma «ahora va perfecto» el2026-12-08; validado el flujo de unión reportado, sin extender esa confirmación a fabricación o resistencia.

## Iteración 19 — borrado con redistribución, sustituye la semántica de la iteración 18

El usuario aclara que quiere eliminar divisiones para reconfigurar el módulo y reducir el número de huecos. Delete shell elimina región, interiores descendientes y overrides propios. Vecinas que cubren por completo uno de sus lados se amplían para rellenar exactamente el área. Conservan IDs, opciones y sus otras coordenadas. Sus interiores se redistribuyen con el reflow existente; locks útiles y validación de partición siguen activos. Automatic prefiere menos vecinas y prueba otro lado si el primero no respeta restricciones. Fill space from permite elegir explícitamente el lado cuando hay varias opciones. Undo restaura el documento anterior completo.

Se admiten contactos en T: varias shells junto a una grande pueden absorber juntas su espacio. No se inventan regiones ni se introducen solapes o regiones no rectangulares. Si ningún lado está cubierto por vecinas completas, se explica que hay que ajustar antes las fronteras. La última región no puede borrarse. Se conserva compatibilidad con huecos v5 ya guardados: Remove empty space los redistribuye; Restore shell recupera su contenido archivado. Las vecinas vacías que absorben espacio recuperan su shell y contenido guardados, tal como pide el usuario sobre su captura. No se crean nuevos emptyShellIds desde Delete shell.

Caso de la captura: una franja superior de43 mm sobre una región izquierda de238,3×121,2 y una derecha de96,7×225,4. Borrarla expande ambas hasta y=0, manteniendo x=238,3 para la división vertical y la separación horizontal inferior izquierda en y=164,2. Las regiones inferiores no cambian. Prueba específica con las cuatro regiones inferiores marcadas Empty space del prototipo anterior, para comprobar que sólo se restauran las dos que absorben la franja.

Pruebas dirigidas cubren las cuatro direcciones, T con dos vecinas, eliminación de descendientes/overrides sin afectar los supervivientes, reflow, locks, ausencia de mutación ante error y absorción de huecos del prototipo. Pendiente confirmación funcional del usuario.

## Iteración 18 — eliminar y restaurar shells

Delete shell, en Selected del plano de carcasas, marca el espacio como vacío sin cambiar su rectángulo ni las posiciones vecinas. Restore shell recupera carcasa, cajones, compartimentos y opciones conservados; Undo/Redo también revierte la operación. Formato v5 con emptyShellIds sólo tras una acción explícita; configuración de impresora y opciones posteriores conservan versión e IDs. Parser rechaza referencias desconocidas, repetidas y versiones antiguas con estos IDs.

El plano muestra borde discontinuo, etiqueta Empty space y medidas exteriores del hueco. Basic 3D omite carcasa y contenido; el plan de milanos omite contactos con ella y recalcula grupos. Preview y mapa distinguen el hueco y el selector sólo ofrece shells presentes. Manufacturing no genera sus sólidos ni Keys. Se exige restaurar antes de editar cajones o dividir/unir esa región, para no descartar silenciosamente su configuración archivada.

Verificación: check 0 errores/advertencias; pruebas de documento, restauración exacta de geometría, volumen de impresora conservado, ausencia total de piezas con todas las shells vacías, desconexión de dos grupos y exclusión de fabricación. Playwright confirma borrar/restaurar, Undo/Redo, recarga sin mover regiones y conteos de preview. Pendiente valoración del usuario; no valida montaje físico.

Actualizado: 2026-12-12. Estado actual: UI adaptada a Kallax Modular Drawers de main (inspector desde arriba, navegación compacta, controles bajo el plano, guías e imán opcional3 mm), pendiente valoración del usuario. divisores fijos o extraíbles con ranuras, altura configurable, nombre/JSON de proyecto y exports nombrados con snapshot3MF. El prototipo extraíble incluye montaje en preview y piezas planas independientes; segmentación de paneles largos pendiente, con export bloqueado si no caben. Frontales integrados y preview aceptados por el usuario; posición objetivo enrasada, opción superpuesta descartada e independiente opcional/aplazada. Manufacturing conserva cortes/placas y perfiles Custom Designer v0.1. Borrado redistribuye vecinas y unión autoalinea ajustes menores de5 mm. Keys traseras entre carcasas descartadas; Keys de sección conservadas para recomponer piezas cortadas. El usuario prioriza completar diseño antes de ensayos; pendientes valoración de divisores/guardado, laminado y revisión de carga antes de imprimir. Las secciones iniciales conservan el análisis histórico; decisiones vigentes en iteraciones14–32. Fuentes: [especificación v0.1.0](KALLAX_CUSTOM_DESIGNER_SPEC.md) y [petición original](KALLAX_CUSTOM_DESIGNER_REQUEST.md).

## Iteración 17 — fabricación y placas, prototipo

Revisión de navegación: el usuario veía sólo una placa al aplicar y no encontraba las demás. Se elimina la selección implícita de la primera placa: abrir/aplicar muestra All plates. Se añaden Previous plate/Next plate y contador explícito del alcance visible. Preview 3D mantiene acceso al conjunto ensamblado y 2D layout a la edición; este ajuste no modifica datos del proyecto. Pendiente confirmación del usuario.

Manufacturing permite configurar ancho/fondo de cama, altura y margen. Sin configuración muestra piezas completas y no presupone impresora. Apply setup guarda explícitamente metadata v4; abrir la vista no migra el documento. Se conservan medidas y contenido, historial Undo y opciones individuales. Los cambios posteriores de interiores conservan v4.

El motor prueba cortes equilibrados en los ejes necesarios, evitando atravesar el grosor de paneles. Sólo coloca Keys del perfil Shelf existente donde la huella tiene material y acceso exterior, sin adelgazar paredes ni reducir huecos. Comprueba componentes desconectados y que las Keys unan todas las secciones. Si no encuentra solución segura conserva el original fuera de volumen con aviso. La sonda CSG se separa 0,01 mm de caras coincidentes por tolerancia numérica; no modifica el perfil del encaje. Los divisores fijos se conservan; esta iteración usa Keys y deja pendiente la unión integrada especializada en divisores.

Carcasas apoyadas sobre frente/trasera y cajones sobre suelo/cara de corte. Empaquetado compartido con Shelf: margen configurado, separación de 6 mm y giros sólo de 90° sobre Z. La vista permite seleccionar placa y consultar cortes y medidas. Cortes nuevos en X/Z y resistencia requieren revisión de laminado e impresión. Los milanos entre carcasas mantienen su interfaz; estas Keys sólo recomponen una pieza cortada. No hay export todavía.

Verificación: check sin errores/advertencias, 131 tests de regresión y pruebas específicas de fabricación. Playwright confirma configuración opcional, generación de placas, persistencia al recargar, rechazo de margen imposible sin perder canvas ni guardar datos inválidos, retirada de límites y Undo. Pendiente prueba del usuario.

## Entorno y alcance

- Base local estable: `main`, commit `7ba3b49`, v1.2.53; coincidía con `origin/main` local al inspeccionar, sin consultar el remoto ni hacer pull.
- Original `/home/raulg/code/insertforge`: limpio al inicio, sin modificaciones realizadas.
- Rama nueva `feature/kallax-custom-designer`.
- Worktree `/home/raulg/.codex/worktrees/kallax-custom-designer/insertforge`, siguiendo la convención existente `<worktrees>/<nombre>/insertforge`.
- Otros worktrees: `automatic-insert/insertforge` y `shelf-storage/insertforge`; no modificados.
- Sin merge, push, despliegue, cambio de versión ni código de aplicación en esta iteración. El usuario solicita commits pequeños; primer commit documental previsto tras cerrar la preparación.
- Primera fase exclusivamente 2D. No generación 3D, uniones, partición de fabricación, tiradores, decoración ni STL/3MF. La profundidad se conserva como dato de dominio; no confundirla con la altura del frente.

## Análisis del código existente

| Área | Evidencia y reutilización |
| --- | --- |
| Dominio | `src/lib/types/project.ts`: `ProjectType` admite `insert` y `shelf-storage`; módulos Shelf a nivel Project, fuera de Layer. Proponer un tercer tipo separado; nunca convertir automáticamente proyectos existentes. |
| Estado | `src/lib/stores/project.svelte.ts`: estado Svelte 5, selección, creación/cambio de espacios y guardado mediante `scheduleSave`/`saveNow`. Usar un adaptador pequeño; no añadir al store principal las operaciones recursivas del motor. |
| Composición | `src/routes/+page.svelte` decide el workspace; `ProjectMenu.svelte` define tipos, archivos y proyectos aparcados. Integración futura deberá revisar también filtros de proyectos comunitarios y accesos de exportación. |
| Shelf UI | `ShelfWorkspace.svelte` combina visor, Paneforge y panel de propiedades. Reutilizar patrón de composición, no copiar este componente, que mezcla muchas operaciones de fabricación. `ShelfOpeningView.svelte` ya tiene selección SVG por ratón y teclado. |
| Referencia de mueble | `models/shelfReference.ts`: 335 × 335 × 390 mm nominales; existe prueba de apertura de 336,65 mm y `shelfFit.ts` distingue cuerpo/conectores/proyección. No imponer estas cotas como tamaño real del mueble. |
| Distribución actual | `models/shelfLayout.ts` coloca huellas enteras de módulos sobre retícula común y rechaza pasos incompatibles; no es un repartidor libre. Se conserva íntegro. |
| Resolución física | `models/shelfStorage.ts`: `resolveShelfDrawer` calcula dimensiones, paredes y holguras; `createShelfDrawerParts` construye JSCAD. Contenido, retícula y perfiles físicos están ligados. No usar el resolver para dimensionar arbitrariamente regiones nuevas. |
| Uniones | `shelfStorage.ts`: `jointProfile`, `shelfSocketProfile`, macho arriba/derecha y hembra abajo/izquierda. `shelfManufacturing.ts`: llaves, solapes y milanos de división; parámetros físicos específicos, fuera de esta fase. Reutilización futura sujeta a compatibilidad y pruebas. |
| Fabricación | `ShelfManufacturingEditor.svelte`, `shelfManufacturing.ts` y `shelfPlatePacking.ts`: cama, márgenes, brim, orientación y cortes longitudinales equilibrados; no equivalen a dividir una distribución 2D. No ejecutar desde el editor nuevo. |
| Export 3D | `utils/exportShelfProject.ts` agrupa variantes y placas; `exportShelfModule.ts` exporta módulo; `group3mf` es obligatorio para 3MF. Se conserva sin uso nuevo en esta fase. |
| Vista 3D | Shelf usa `createShelfPreview`, conversión `jscadToThree` y `TrayViewer.svelte`; worker compartido en `workers/geometry.worker.ts`. El nuevo editor 2D no necesita Three ni JSCAD. |
| Persistencia | `utils/storage.ts`: clave activa `counter-tray-project` y aparcado por tipo. Migración normaliza tipos desconocidos a `insert`: añadir un tipo exige actualizar importación/migración antes de permitir guardarlo. No pasar JSON nuevo por la migración antigua sin validación específica. |
| Editor recursivo existente | `types/cupLayout.ts`: árbol binario, división 50 %, borrado con expansión del hermano, ratio limitado 15–85 %, IDs sólo en hojas y rutas de separador posicionales. `panels/CupLayoutPreview.svelte` calcula posiciones en píxeles, gap fijo 8 px y redondeo visual. `SplitDivider.svelte` tiene captura de puntero, snapping y dependencia DOM de Cup. Son precedentes de interacción; no motor completo reutilizable. |
| Cálculo Cup | `models/cupTray.ts`, `computeCupPositions`: cálculo recursivo en mm con paredes y divisor centrado en ratio. Es un precedente matemático, pero depende de Cup y carece del contrato de restricciones propuesto. No cambiar Cup para introducir este editor. |
| Otros layouts | `cardWellLayout.ts` organiza columnas, no árbol libre. `stores/layerLayoutEditor.svelte.ts` mueve/rota piezas y mantiene copia de cancelación; no sustituye un historial transaccional del árbol. |
| UI compartida | `HelpTip`, `HelpRow`, `DimensionReadout`, tokens de `routes/design-system.css`, `shelfControls.css` y reglas de `docs/design/ui-guidelines.md`. Conservar temas/densidades, lectura por fila, campos completos, acciones equilibradas y ayuda bajo demanda. Sin nueva librería. |
| Tests | Vitest configurado en `vite.config.ts` (jsdom, `src/**/*.test.ts`); Playwright en `playwright.config.ts`, build+preview salvo URL externa. Suites Shelf de geometría, fabricación, fit, placas y exports; `projectType.svelte.test.ts` cubre espacios. Ampliar estos límites en vez de reescribirlos. |

La referencia web Bento3D se abrió, pero no ofrece contenido textual legible al extractor. Las conclusiones visuales se limitan a las capturas aportadas; no se ha verificado su comportamiento interactivo. La imagen KALLAX muestra composición asimétrica, no permite deducir espesores o sistemas de ensamblaje.

## Arquitectura de referencia

1. **Motor puro TypeScript** en `src/lib/layout/`: tipos, resolución de rectángulos, restricciones, comandos y codec. Ninguna dependencia de Svelte, DOM, localStorage, KALLAX, Three o JSCAD. Recibe IDs o factoría inyectada y devuelve resultados sin mutar el documento.
2. **Controlador de edición**: selección, nivel activo, borrador de arrastre y transacciones de historial. El historial contiene el documento completo del diseñador, de modo que undo atraviesa niveles. Navegar o seleccionar no crea entradas. Un arrastre completo genera una sola entrada; Escape/pointercancel restaura el estado anterior. Ediciones inválidas no entran al historial ni se guardan.
3. **Vista genérica SVG**: consume rectángulos/divisores resueltos, transforma coordenadas de puntero al espacio local y emite intenciones por ID. SVG facilita cotas, escalado y regiones anidadas sin cargar el visor 3D. Área de interacción del divisor mayor que su espesor dibujado; teclado y panel numérico como alternativa al arrastre.
4. **Adaptador KALLAX**: significado de región, hueco real, márgenes, paredes, holguras, niveles y políticas de mínimos. Mantiene proyectos separados del sistema modular. No introduce aún conexiones físicas.
5. **Integración de app**: workspace nuevo, entrada en Projects y serialización validada. Mantener el estado/cámara del workspace existente y preferencias fuera del JSON. El editor genérico podrá integrarse después en otros módulos sin migrarlos ahora.

## Modelo de datos propuesto

Esquema inicial de árbol, conservado como antecedente. Sustituido en la primera iteración por partición rectangular plana para admitir uniones no hermanas y composiciones sin corte completo. No implementar este Node como fuente persistente:

```ts
type Node =
  | { kind: 'region'; id: string; constraints: Constraints }
  | { kind: 'split'; id: string; axis: 'x' | 'y'; gapMm: number;
      position: { mode: 'ratio'; value: number }
        | { mode: 'first-mm' | 'second-mm'; value: number };
      constraints: Constraints; first: Node; second: Node };
type Constraints = {
  minWidthMm?: number; minHeightMm?: number;
  lockedUsefulWidthMm?: number; lockedUsefulHeightMm?: number;
};
type Layout = {
  root: Node; widthMm: number; heightMm: number;
  insetsMm: { left: number; right: number; top: number; bottom: number };
};
```

Todos los nodos tienen ID estable; las rutas se derivan, nunca identifican permanentemente un divisor. Un nivel almacena árbol y límites; el documento KALLAX versionado agrupa niveles en un registro por ID con vínculo `{parentLevelId, parentRegionId}`. Metadatos de carcasa/cajón/compartimento viven fuera del árbol genérico. Las referencias deben ser únicas, acíclicas y apuntar a hojas existentes.

El adaptador proyecta KALLAX/carcasa en ancho × altura frontal; compartimentos en ancho × fondo (vista superior). Cambiar de nivel cambia explícitamente plano y etiquetas; no reutilizar sin más la altura frontal como fondo. Las dimensiones del nivel hijo derivan de la envolvente útil y reservas del padre. El documento guarda entradas canónicas y restricciones, no una segunda copia editable de todos los rectángulos calculados.

**Convención matemática propuesta:** origen superior izquierdo, x derecha e y abajo. División vertical equivale a `axis: x` (izquierda/derecha); horizontal a `axis: y` (arriba/abajo). Tras descontar insets exteriores una sola vez, si la longitud es L y el divisor ocupa g, el espacio repartible es A=L−g. En modo ratio, primero=A×r y segundo=A−primero; el divisor empieza tras primero. En modo first-mm, primero=d; en second-mm, segundo=d. Nuevas divisiones r=0,5. El resultado distingue rectángulo asignado, rectángulo útil e intervalo del divisor. El adaptador descuenta paredes/holguras una sola vez según nivel; gap es una reserva explícita, no necesariamente una única pared física.

No guardar coordenadas redondeadas de la vista. Cálculo IEEE-754 en mm, segundo hijo por diferencia para conservar suma, tolerancia numérica central propuesta 1e-6 mm y redondeo sólo al presentar. Definir precisión de entrada en revisión; no prometer exactitud decimal binaria. Medida exterior y útil siempre se etiquetan separadamente.

## Restricciones, bloqueos y unificación

- Un árbol binario expresa las composiciones recursivas solicitadas, incluidos cortes locales y distribuciones asimétricas. No expresa toda partición rectangular posible (por ejemplo composiciones en molinillo sin corte completo), ni garantiza unir cualquier par vecino sin reestructuración.
- Decisión aprobada: unir regiones contiguas cuya unión forme un rectángulo, incluidas las no hermanas. El árbol binario sigue siendo candidato, pero no puede imponer esta limitación al usuario. Evaluar reconstrucción local sin mover regiones ajenas y, si el resultado no admite árbol de cortes completos, un modelo persistente de partición rectangular más general. No fijar todavía el esquema Node anterior como definitivo. Colapsar un subárbol sigue siendo otra acción explícita; nunca borrar silenciosamente niveles hijos.
- Antes de cada operación, calcular intervalos factibles por eje desde hojas a raíz: en el eje del corte se suman tamaños y gap; en el transversal se intersecan intervalos de ambos hijos. Un bloqueo conserva una medida interior útil absoluta. El adaptador aporta las reservas necesarias para traducirla a límites del rectángulo asignado; el motor no conoce paredes ni tolerancias KALLAX. Si se adopta una partición general, adaptar este solver a las dependencias entre regiones, sin asumir árbol.
- Resolver de raíz a hojas las posiciones permitidas, manteniendo proporciones preferidas cuando hay libertad. Locks de descendientes limitan arrastres de ancestros. Si no existe solución, devolver errores estructurados por nodo/eje y mantener el documento anterior.
- La edición de una medida exacta no implica bloqueo permanente: crea preferencia absoluta de primer/segundo hijo. El candado fija además el valor exigido. Modificar un eje compartido por hermanos puede requerir editar un ancestro; rechazar si el objetivo no es realizable por la ruta y los locks.
- Arrastrar puede limitarse al intervalo factible mostrando el límite; entrada manual fuera de rango debe dar error sin corrección silenciosa. No desbloquear ni reducir mínimos automáticamente.
- Dividir una región bloqueada conserva su restricción útil sobre el ámbito original; no copiarla automáticamente a cada hijo. Unificar debe preservar locks compatibles y rechazar conflictos; metadatos y niveles hijos requieren política explícita y confirmación de pérdida cuando corresponda.
- No crecer automáticamente el cajón al bloquear una medida interior. Si un cambio de pared, separador o tolerancia impide conservar el espacio bloqueado dentro de la envolvente existente, rechazarlo; no cambiar silenciosamente ninguna de las dos medidas.

## Archivos previstos

Nuevos, sujetos a revisión:

- `src/lib/layout/{types,resolve,constraints,commands,codec,history}.ts` y suites `*.test.ts`.
- `src/lib/components/layout/{RegionLayoutEditor,RegionLayoutCanvas,RegionLayoutInspector,RegionLayoutToolbar,RegionLayoutBreadcrumbs}.svelte`.
- `src/lib/types/kallaxCustomDesigner.ts`, `src/lib/models/kallaxCustomDesigner.ts` (adaptador, no geometría).
- `src/lib/stores/kallaxCustomDesigner.svelte.ts`, `src/lib/components/KallaxCustomDesignerWorkspace.svelte`.
- `e2e/kallax-custom-designer.test.ts`.

Modificaciones acotadas: `types/project.ts`, `stores/project.svelte.ts`, `utils/storage.ts` y su gestor de guardado si procede, `ProjectMenu.svelte`, `routes/+page.svelte`, tests de tipo de proyecto/importación y HANDOFF. Reutilizar CSS compartido; añadir sólo reglas necesarias de dibujo/layout. No modificar modelos Shelf, worker ni exportadores 3D en esta fase.

## Plan incremental y criterios de salida

| Paso | Entrega verificable |
| --- | --- |
| 0 — actual | Worktree, fuente íntegra, análisis, propuesta y preguntas. Revisión antes de implementar. |
| 1 — contrato | Acordar unificación, planos, paredes, locks y naming. Fixtures versionadas para las dos referencias y casos inválidos. |
| 2 — motor base | Resolver mm, insets, IDs, split 50 %, recursión y rectángulos derivados; unit tests de sumas y no solapamiento. |
| 3 — restricciones | Mínimos, intervalos, cotas exactas y locks por eje; operaciones atómicas y pruebas de incompatibilidad. |
| 4 — topología e historial | Unificar/eliminar según política acordada, niveles hijos, undo/redo y transacciones; codec estricto. Hacerlo antes del drag evita historiales por cada movimiento. |
| 5 — workspace mínimo | Nuevo tipo aislado, canvas SVG, selección, inspector y cotas exterior/útil; comprobar espacios anteriores intactos. |
| 6 — interacción | Split y edición numérica, luego drag con captura, cancelación, teclado y un único undo por gesto. |
| 7 — jerarquía | Carcasas → cajones → compartimentos, breadcrumb, cambio explícito de plano y validación de hijos al editar padre. |
| 8 — persistencia | Autosave sólo de estados válidos, aparcado por tipo, import/export con validación y errores sin reemplazar el diseño vigente. |
| 9 — integración y UX | Playwright, tacto/teclado, tamaños de pantalla, temas/densidades; revisión del usuario antes de declarar validado. |

En cada bloque técnico: pruebas unitarias dirigidas + `pnpm run check`; commits pequeños coherentes según autorización de la petición, sin push/merge/deploy. No aumentar versión en cada paso. Actualizar este documento y un enlace breve en HANDOFF; conservar propuestas como pendientes hasta aprobación.

## Estrategia de pruebas

- Núcleo sin render ni DOM: divisiones en ambos ejes, recursión profunda, ratios extremos válidos, gaps variables, paredes/insets asimétricos, cotas absolutas y exteriores/útiles.
- Invariantes para árboles generados con semilla reproducible: región dentro de padre; interiores no se solapan; hojas + divisores cubren el área interior; sumas conservadas y tamaños positivos. Escala de viewport no afecta mm.
- Restricciones: mínimos inviables, locks independientes y combinados, bloqueo transversal compartido, ancestros restringidos por descendientes, cambio de tamaño raíz, gap mayor que espacio y rechazo sin mutación.
- Topología: hermanos, no hermanos, colapso, última región, identidad/selección tras operaciones y referencias de niveles hijos. Prueba específica de la política de datos descartados.
- Historial: gesto completo una entrada, cancelar ninguna, undo/redo entre niveles, nueva operación limpia redo y límite de memoria documentado.
- Codec: roundtrip, versión desconocida, tipo incorrecto, IDs repetidos, hijos ausentes, números no finitos/desbordados/negativos, referencias cíclicas, árboles demasiado profundos/grandes y JSON mal formado. Validación con límites de bytes/nodos/profundidad antes de resolver; importación atómica.
- Precisión: 1/3, decimales como 0,1, cien ciclos de edición/undo/serialización, tamaño total conservado con epsilon; no convertir lecturas redondeadas en datos automáticamente.
- Integración: guardado/restauración y cambio de espacios, fixture de proyecto Shelf y Box antigua sin cambios de geometría ni tipo. Importación nueva nunca cae en la migración `insert`.
- Playwright: dividir, seleccionar, editar, arrastrar/cancelar, bloquear, unir, undo, navegar, recargar y roundtrip JSON. También teclado y viewport táctil, medidas legibles, claro/oscuro y ambas densidades.
- Una prueba geométrica 2D no valida resistencia ni fabricación; no se incluye laminado en esta fase sin geometría 3D.

## Riesgos y decisiones pendientes

1. **Especificación general recibida:** v0.1.0 guardada íntegra; contraste registrado al final de este documento.
2. **Nombre:** docs previos hablan de KALLAX Custom Layout; la petición actual solicita Kallax Custom Designer. Usamos el nombre actual en esta rama; confirmar etiqueta visible definitiva, sin renombrar Modular Drawers.
3. **Unificación aprobada:** regiones contiguas que formen un rectángulo, independientemente de su parentesco. Próximo análisis técnico: reconstrucción local frente a partición general; incluir fixture que deje de ser representable como árbol de cortes completos.
4. **Física representada en 2D:** usuario prefiere carcasas independientes por imprimibilidad. Cada una conserva sus paredes exteriores; puede contener varios cajones con baldas completas y paredes interiores compartidas. Reservas/holguras efectivas por nivel pendientes. No descontar dos veces una pared.
5. **Bloqueos aclarados:** fijan cota interior útil; la envolvente exterior se determina al configurar el cajón y no crece por activar el candado. Pendiente política explícita al dividir/unificar una región con contenido/niveles descendientes.
6. **Jerarquía confirmada por §7:** compartimentos en planta X/Y; carcasas y cajones en frontal X/Z. El motor usa coordenadas locales 2D y el adaptador mapea ejes físicos. Se contemplan también huecos abiertos sin cajón.
7. **Tamaño y mínimos iniciales:** usar hueco medido editable, no retícula Modular; decidir valores de ejemplo y precisión numérica visible. No congelar mínimos estructurales sin requisitos físicos.
8. **Persistencia compartida del navegador:** un worktree aísla archivos Git, no localStorage si se usa el mismo origen. Las pruebas nuevas deben usar puerto/origen o contexto Playwright separado; no borrar proyectos del usuario. Vite fija actualmente puerto 5175.
9. **Compatibilidad:** migración actual convierte tipos desconocidos; desplegar el nuevo formato antes de actualizarla provocaría pérdida de significado. No convertir proyectos impresos ni alterar pasos/interfaces históricas.

## Registro y próximos pasos

- [x] Leer HANDOFF y reglas, inspeccionar estado/ramas/worktrees.
- [x] Crear y verificar worktree desde main; analizar fuentes existentes.
- [x] Guardar texto recibido y propuesta con mapa de reutilización, modelo, plan y tests.
- [x] Recibir especificación general v0.1.0 y archivar petición inicial.
- [x] Aclarar unificación y candados: unión rectangular de vecinos y cotas interiores útiles.
- [x] Ajustar modelo a uniones no hermanas: partición rectangular sin árbol obligatorio.
- [x] Comenzar el núcleo puro tras el «ok» del usuario.
- [x] Implementar arrastre, cotas útiles exactas, restricciones entre vecinos e historial transaccional para las carcasas independientes; pendiente prueba del usuario.
- [x] Conectar primera interfaz de carcasas, persistencia e integración aislada.
- [x] Implementar jerarquía cajones/huecos/compartimentos reutilizando el canvas.
- [x] Usuario prueba y considera funcional la jerarquía actual (2026-12-07).
- [ ] Mejorar las vistas para distinguir niveles, piezas/huecos, paredes y significado de cotas; trabajo posterior según el usuario.
- [x] Implementar excepciones por carcasa/cajón y restauración del global por parámetro.
- [ ] Validar excepciones con el usuario y revisar parámetros físicos.

Validación de la preparación documental inicial: sólo documentación, sin dependencias instaladas entonces. No se ejecutaron `pnpm run check` ni tests de aplicación en esa preparación. Resultados de la iteración técnica al final; no declarar funcionalidad validada por el usuario.

### Contraste con la especificación v0.1.0

- Impresora opcional y sin cama asumida: no heredar automáticamente una cama predeterminada de Modular Drawers. Sin configuración, piezas futuras completas. Fabricación fuera de la fase 2D.
- Keys entre carcasas sobre contactos reales es requisito futuro. No asumir que llaves de partición longitudinal o milanos de retícula son directamente esa interfaz; estudiar la diferencia en fase 3D sin modificar el módulo existente.
- Profundidad común sin override; propiedades específicas y globales/overrides pertenecen al adaptador, no al árbol genérico.
- Bloqueos por eje de §6.4: usuario confirma cota interior útil. Añadir tests de variación de espesor/tolerancia con cota útil bloqueada y envolvente fija, y roundtrip de esta semántica.
- Unificación: usuario aprueba vecinos con unión rectangular, sin restricción de parentesco. Añadir tests de selección no hermana, forma en L rechazada y conservación de regiones ajenas; contemplar el espacio de separadores retirados al calcular la nueva región.
- Nombre especificado: Kallax Custom Designer. Carcasas independientes y planos quedan aclarados; todavía no está aprobada toda la arquitectura.
- Esa revisión de la especificación sólo cambió documentación. La primera iteración de código se detalla a continuación.

## Iteración 1 — núcleo de particiones rectangulares

Archivos: `src/lib/layout/partition.ts` y `partition.test.ts`. Sin cambios en UI, Project, storage, Shelf, geometría ni exports.

### Modelo implementado

`Partition` guarda dimensiones del dominio, regiones rectangulares y bandas rectangulares de separador en mm. Cada región tiene ID estable, rectángulo asignado, reservas de borde y restricciones de cotas útiles. Regiones y bandas cubren el dominio sin solaparse. Las dimensiones útiles se derivan de reservas; no se guarda una segunda copia de coordenadas redondeadas.

La subdivisión es una operación sobre una región, no una obligación de mantener un árbol persistente. El caso de molinillo de cinco regiones demuestra que las uniones rectangulares pueden salir del conjunto representable mediante cortes completos. Esta es la razón para adoptar la partición general desde el principio. Niveles jerárquicos de KALLAX siguen fuera del núcleo y se añadirán en el adaptador.

Operaciones actuales: crear dominio, dividir en X/Y al 50 % o proporción explícita, obtener cota útil, configurar reservas/mínimos/candados y unir varias regiones cuyo contorno forme un rectángulo. Las bandas que atraviesan la unión se recortan; las regiones ajenas no cambian. Las bandas partidas reciben IDs derivados, no rutas de árbol. El adaptador futuro deberá reconciliar metadatos de estas bandas.

Las operaciones no mutan entradas y devuelven un resultado válido o errores con código e ID. Cambiar restricciones conserva los candados omitidos; sólo `undefined` explícito los retira. Aumentar una reserva que viola un candado se rechaza sin crecer la envolvente.

### Límites explícitos de esta iteración

- Dividir o unir reemplaza regiones. Si tienen algún candado, se exige desbloqueo explícito; aún no se conservan restricciones sobre agrupaciones desaparecidas. Esta política conservadora no elimina locks silenciosamente.
- No hay todavía movimiento de separadores, solver de cotas exactas entre vecinos, historial, codec JSON ni límites de importación. `validatePartition` valida entradas TypeScript tipadas; no es un decoder de JSON no confiable.
- Las reservas de hijos pueden suministrarse explícitamente; por defecto se heredan las del padre. El adaptador físico decidirá qué reservas corresponden a paredes exteriores/interiores, sin tomar este fallback como diseño mecánico KALLAX.
- La validación de intersecciones es O(n²), adecuada para esta primera fase; medir antes de optimizar. La tolerancia geométrica es 1e-6 mm y no sustituye holguras de fabricación.
- Sin UI ni confirmación funcional del usuario; no declarar completada la fase 1.

### Pruebas y próximos pasos

La suite cubre recursión, separadores y reservas asimétricos, proporciones fuera de 15–85 %, mínimos, locks útiles independientes, rechazo atómico, uniones no hermanas, selección en L inválida, molinillo no representable como árbol de cortes, cobertura/solapamientos, cien ciclos decimales y divisiones con semilla reproducible.

Próxima iteración: definir movimiento de fronteras segmentadas y edición exacta dentro de la envolvente fija, con propagación de restricciones de vecinos; después historial transaccional y codec versionado. Integrar UI sólo con estas operaciones comprobadas.

Resultados técnicos:

- Dependencias instaladas en este worktree con lockfile congelado y caché offline, sin modificar manifiestos ni lockfile.
- `pnpm exec vitest run src/lib/layout/partition.test.ts --environment node`: 12/12 correctas, sin DOM.
- `pnpm run check`: 0 errores y 0 advertencias tras corregir la inferencia de una tupla en el validador.
- La primera orden `pnpm run test:unit -- src/lib/layout/partition.test.ts` acabó ejecutando toda la suite: 459 correctas, 6 fallidas, 1 omitida. Usar `pnpm exec vitest run <ruta>` para filtrar directamente.
- Reejecución de cuatro suites afectadas con un worker y timeout 30 s: Dice Tray y group3mf pasan; persisten cuatro fallos (versión APP_VERSION 1.2.52 frente a package 1.2.53 y tres diferencias de volumen de grabado en defaultProjectGeometry).
- Los cuatro fallos persistentes se reprodujeron idénticos en una copia temporal limpia de `7ba3b49`, sin el núcleo nuevo. Son problemas de la base; no se modifican aquí. Los dos timeouts iniciales no persistieron al ejecutar sin concurrencia de suites.
- Formato de los dos archivos nuevos aplicado con Prettier; diff sin errores de whitespace. No se inicia servidor ni se cambian datos locales del navegador.

## Iteración 2 — primer editor de carcasas en la aplicación

Acceso: Projects → Kallax Custom Designer en `http://localhost:5176/`. Se conserva el servidor separado del worktree original en 5175. Estado: implementado y comprobado técnicamente, pendiente de valoración funcional/visual del usuario. No se declara terminada la fase 1.

### Alcance disponible

- Nuevo `ProjectType: 'kallax-custom'`, documento `customDesigner.version: 1` fuera de Layer y proyecto aparcado con los mecanismos existentes. No convierte proyectos Insert o Modular Drawers.
- Canvas SVG genérico `components/layout/RegionLayoutCanvas.svelte`, sin dependencias de KALLAX, Three o JSCAD. Selección por click/teclado, multiselección con casilla o modificadores y contorno visible.
- Workspace independiente con divisiones horizontales/verticales al 50 %, recursión y unión de selecciones rectangulares, incluidas las creadas en ramas diferentes.
- Cotas asignadas y útiles por región, candados interiores independientes, configuración explícita del hueco y grosor común de las paredes de carcasa. Cada carcasa conserva sus paredes; la frontera entre dos carcasas tiene ambas paredes y no una balda compartida.
- Historial genérico puro en `layout/history.ts`, hasta 50 acciones. Undo/Redo sólo de ediciones válidas. Es historial de sesión: seleccionar, navegar, recargar o importar un proyecto no conserva historial anterior.
- Autosave, recuperación al recargar, aparcado al cambiar de workspace, export e import JSON desde Projects. Decoder estructural acotado: versión conocida, 1–500 regiones, IDs, números finitos, dimensiones y reservas coherentes; después validación geométrica. Un import inválido no sustituye el proyecto abierto.
- Los workers de geometría de Insert no se activan al editar este espacio. No se han modificado los modelos geométricos Shelf ni exportadores STL/3MF.

### Decisiones de esta versión del adaptador

El núcleo genérico admite bandas de separador; este primer documento KALLAX sólo admite carcasas independientes con fronteras de espesor cero entre envolventes. Sus paredes se reservan dentro de cada región. El codec rechaza bandas de pared compartida en este nivel. Un futuro esquema jerárquico distinguirá explícitamente baldas/paredes de una carcasa y divisores de un cajón.

La referencia inicial es la nominal compartida 335 × 335 × 390 mm, editable; pared 3,6 mm tomada del ensayo modular vigente. No se incorpora retícula ni cama de impresión. Profundidad es un dato común de configuración 2D, todavía sin conversión a piezas físicas ni tolerancias de fondo. Cambiar ancho/alto del hueco redistribuye proporciones de manera explícita manteniendo paredes; cualquier lock útil incompatible rechaza el cambio.

Los hijos nuevos usan un mínimo útil provisional de 1 mm sólo para evitar huecos degenerados durante el diseño 2D. No es un mínimo mecánico validado. La siguiente revisión debe conectar mínimos físicos según contexto; no presentar este guard como garantía de fabricación.

Dividir/unir regiones bloqueadas exige desbloquearlas primero, como en el núcleo inicial. Aún no se editan cantidades o asignaciones de contenido, ni existen niveles hijos que puedan perderse al unir.

### Pruebas y estado

- 55 tests dirigidos correctos: núcleo, historial, decoder/adaptador, persistencia Custom y suite existente `projectType.svelte.test.ts` (incluye Shelf/Insert).
- Cinco pruebas Playwright sobre el servidor local: selección con teclado, split recursivo, unión no hermana, undo/redo, export y recuperación entre espacios/recarga; locks y rechazo de cambio de pared; pantalla táctil estrecha; roundtrip JSON y rechazo de import inválido; temas/densidad/Classic.
- Revisión visual en el navegador de la app: ancho completo, reparto inicial 75/25, cabecera compacta, controles y cotas útiles visibles. Se corrigió interferencia del estilo compartido de filas de acciones en la cabecera y el reset de checkboxes nativos. No sustituye la aprobación visual del usuario.
- `pnpm run check`: sin errores ni advertencias en la revisión técnica; los cuatro fallos de la suite global documentados en la iteración 1 siguen fuera de este bloque.

### Próximos pasos

1. Movimiento de fronteras segmentadas y dimensiones exactas implementados en la iteración 3, pendiente valoración del usuario.
2. Documento jerárquico versionado: carcasas → cajones/huecos → compartimentos. Reutilizar el canvas; frontal X/Z y planta X/Y según nivel.
3. Parámetros globales/overrides por contexto y mínimos útiles físicos; resolver espacios y tolerancias una sola vez.
4. Continuar revisión visual del usuario y pruebas de regresión. Ninguna generación 3D ni export físico en esta fase.

## Iteración 3 — arrastre y cotas útiles exactas

Implementación en `layout/boundaries.ts`, conectada al mismo canvas genérico y al workspace de carcasas. No cambia el esquema persistente v1, la geometría 3D ni el módulo Modular Drawers.

### Reglas del motor

- Las fronteras se derivan de los lados compartidos de regiones, sin reconstruir el árbol de creación ni guardar coordenadas de interfaz.
- Una frontera une segmentos que comparten el lado completo de una región: en una T se ajustan todos los vecinos necesarios. En un cruce de cuatro regiones, las divisiones alineadas de ramas independientes siguen siendo independientes. No se agrupan sólo por tocar un extremo.
- Para cada frontera se calcula el intervalo de desplazamiento permitido por las cotas útiles mínimas y los candados del eje de todas las regiones implicadas. Un lock del eje perpendicular no bloquea el movimiento.
- El arrastre se limita al intervalo válido. Una cota numérica imposible se rechaza; nunca se agranda el hueco, se modifica un candado ni se recorta una pared para hacerla caber.
- Editar una cota útil descuenta las reservas de borde. Se intenta mover el lado derecho/inferior; si no cabe, se prueba izquierdo/superior. Se conserva fijo el lado opuesto de la región y se ajustan los vecinos conectados; esta prioridad se explica en HelpTip.
- Un eje que ocupa todo el hueco y carece de frontera interior se edita mediante Opening dimensions, no mediante el campo de región. Los campos bloqueados son no editables hasta retirar el candado.
- El motor de fronteras de esta iteración admite particiones sin bandas de separador (paredes dentro de las regiones), como las carcasas independientes actuales. Las baldas/divisores compartidos de los niveles futuros necesitarán su adaptador explícito; no se interpreta una banda física como una frontera sin grosor.

### Interacción y persistencia

- Puntero capturado, conversión con la matriz real del SVG a mm y área de captura ampliada para táctil. Las medidas del inspector se actualizan durante el gesto.
- Todos los movimientos del gesto se resuelven desde una copia del documento inicial, sin acumular errores por deltas ni usar las lecturas redondeadas como fuente de cálculo.
- La previsualización vive en un borrador local: no se guarda ni añade historial por cada movimiento. Soltar confirma una única acción; Escape, pointercancel o pérdida de captura descartan el borrador.
- Los controles de panel y Undo/Redo se deshabilitan durante el arrastre para evitar ediciones simultáneas. Un gesto sin cambio efectivo o un intento rechazado no consume historial.
- Los separadores admiten teclado: flechas 1 mm, Shift+flecha 10 mm y Home/End hasta los límites permitidos. Escape cancela un arrastre activo.
- Los inputs muestran hasta cuatro decimales; el documento conserva precisión de cálculo completa. Redondear la lectura no modifica datos hasta que el usuario introduce una nueva medida.

### Evidencia técnica

- Diez tests nuevos del motor: ambos ejes, cotas exactas con reservas, uniones en T, ramas independientes en cruces, mínimos, clamps frente a rechazo exacto, locks de ambos lados y eje perpendicular, elección de frontera alternativa, rechazo atómico y valores no finitos, cien ediciones decimales y ochenta movimientos en un molinillo no representable mediante árbol de cortes.
- Las suites dirigidas del núcleo, historial y adaptador también pasan. La primera ejecución conjunta contó 27 pruebas; el décimo caso de fronteras se añadió después y la suite final de fronteras pasó 10/10 sin DOM.
- Siete tests Playwright correctos: los cinco flujos anteriores y dos nuevos que prueban tamaño exacto, quince eventos de movimiento por gesto, ausencia de autosave durante el borrador, un único undo/redo, persistencia al recargar, cancelación Escape, teclado y rechazo por lock de un vecino sin consumir historial.
- `pnpm run check`: 0 errores y 0 advertencias; formato Prettier aplicado a archivos editados y diff comprobado. No se vuelve a ejecutar la suite global con los fallos previos ajenos ya documentados.
- Comprobados en el navegador local el separador accesible y los campos útiles. Pendiente valoración del usuario; la jerarquía cajones/compartimentos y la fase 2D completa continúan abiertas.

Próximo bloque: documento jerárquico y navegación carcasa → cajones/huecos → compartimentos, reutilizando el canvas y definiendo explícitamente reservas físicas por nivel antes de generar 3D.

## Corrección de arrastre en cruces — pendiente de confirmación del usuario

El usuario comunica bloqueo al desplazar a la derecha la pared central de una distribución de seis regiones. Se exportó una copia del diseño desde Projects sin modificar su geometría; la regresión usa sus coordenadas con IDs neutros en `layout/fixtures/stacked-t-junction.json`.

El motor admite ±20 mm en ese caso y deja intactas la franja superior y la pareja inferior. El fallo de interacción se reprodujo al iniciar el arrastre en la T: el área de captura de la separación horizontal se superpone a la vertical y, por orden de pintado, recibe el puntero. El gesto lateral se interpretaba como desplazamiento horizontal de una separación que sólo cambia con Y, sin modificar la pared deseada.

La captura ahora recoge los separadores cercanos y escoge el eje según el primer desplazamiento significativo (2 px), conservándolo durante el resto del gesto. Se mantiene el nodo que capturó el puntero aunque la pared elegida sea perpendicular a ese nodo.

Además, se conserva durante el gesto el orden y la topología de los nodos SVG de los separadores: mover paredes puede reordenar sus posiciones y reagrupar las fronteras vecinas; no se debe recolocar/eliminar un nodo capturado durante la previsualización. Los controles ajenos se ocultan temporalmente sin desmontarlos. Al soltar/cancelar se restaura la representación derivada normal. No se modifica la geometría, los límites físicos, los locks ni el formato guardado para corregir el problema.

Pruebas: dos casos unitarios con las coordenadas del usuario pasan en ambos sentidos; cuatro regresiones de navegador cubren ±20 mm desde la T y fuera del cruce, con un único Undo. Antes de la corrección, los dos casos de arrastre desde la T fallaban sin cambiar el tamaño. Tras la corrección pasan los cuatro y las once pruebas completas de navegador, incluyendo las anteriores de persistencia, candados, teclado, Escape y Undo/Redo. La suite del motor tiene 12 pruebas correctas y `pnpm run check` termina con 0 errores/advertencias. Confirmación funcional del usuario pendiente.

El usuario confirma posteriormente «Ahora sí funciona» (2026-12-07). Esa confirmación valida el arrastre comunicado; no valida todavía las funcionalidades jerárquicas siguientes.

## Iteración 4 — jerarquía de configuración 2D

Acceso: seleccionar carcasa → Edit drawers; seleccionar cajón → Edit compartments. Navegación Kallax → Shell N → Drawer N con breadcrumb. El mismo `RegionLayoutCanvas` y las operaciones del motor se usan en todos los niveles: frontal X/Z para carcasas/cajones, planta X/Y para compartimentos, etiquetando altura frente a fondo.

### Documento y protección del contenido

- El v1 continúa leyéndose/guardándose como v1. Crear explícitamente el primer interior produce v2 con opciones comunes y un registro plano de niveles enlazados por IDs estables de nivel y región padre. No se crean capas Layer ni se modifican los proyectos Modular Drawers.
- El decoder valida tipos, IDs únicos, padres existentes, un único interior por región, profundidad máxima de dos niveles interiores y ausencia de ciclos/referencias huérfanas. Límite de 500 niveles/1500 regiones totales; cada partición mantiene sus límites previos.
- Crear un interior inicia una región; reabrirlo sólo navega, sin sobrescribirlo ni crear entrada de historial. Configuración de cada cajón independiente, incluida persistencia/JSON y recuperación tras recargar.
- Al editar explícitamente el padre se conservan proporciones interiores y reservas físicas, validando todo el documento antes de guardar. Los candados útiles descendientes pueden rechazar el cambio. Durante drag se conserva el último borrador válido y se informa del conflicto.
- Dividir/unir una región con interior se rechaza. Remove interior layout elimina explícitamente ese nivel y sus descendientes; Undo los restaura con sus candados. No se borran interiores en silencio.
- Un cajón puede convertirse en hueco abierto sin cajón, siempre que se quite explícitamente su interior previo. Dividir/unir huecos conserva el tipo; no se mezclan huecos y cajones en una unión sin cambiar primero su tipo de manera explícita.
- Historial de documento completo: undo/redo entre niveles; si Undo elimina el nivel que se está mostrando, se vuelve al padre disponible. Navegar no crea entradas.

### Reservas y límites de esta iteración

Los cajones ocupan el hueco útil de la carcasa. Las baldas/particiones compartidas se representan con media reserva en cada lado vecino, sin bandas separadas; así el motor de fronteras actual sigue funcionando. La medida asignada incluye esa media pared, mientras la útil descuenta la holgura, paredes de cajón y suelo donde corresponde. Los huecos abiertos reservan sólo la parte estructural de la balda/partición.

Compartimentos: su dominio usa ancho útil del cajón y fondo común menos una pared trasera de carcasa, dos holguras y dos paredes de cajón. Las paredes de cajón se descuentan una vez al formar ese dominio; cada divisor compartido reserva la mitad en sus vecinos. Altura de contenido y suelo ya se descuentan en la vista frontal, no del fondo en planta.

Interior options permite editar balda3,6, pared/suelo de cajón2, holgura0,5 y divisor2 mm iniciales. Pared/suelo/holgura coinciden con `defaultShelfDrawerParams`; divisor y balda son parámetros de ensayo 2D. No se han definido todavía frontales, tiradores, retenciones, techo de carga ni interfaz de montaje; estos valores no validan resistencia o fabricación. Los overrides por carcasa/cajón, tipos/altura de divisor y scoop siguen pendientes.

### Verificación

- 57 pruebas dirigidas correctas: esquema jerárquico y reservas, locks descendientes, datos inválidos/ciclos/huérfanos, persistencia Custom, fronteras y suite de tipos de proyecto existente (Shelf/Insert).
- Trece pruebas Playwright correctas en el recorrido completo: se añaden navegación, interiores independientes, arrastre y cotas exactas dentro de un compartimento, import/export v2, recarga, protección de hijos, locks descendientes y eliminación reversible de interiores. La prueba de huecos se amplía con split/merge y sus undo.
- `pnpm run check`: 0 errores y 0 advertencias al final de la iteración. Pendiente valoración del usuario; no declarar completa la fase 2D ni iniciar 3D.

Validación posterior (2026-12-07): el usuario indica «ya lo he probado parece que funciona» y «como está ahora es funcional». Se acepta funcionalmente el estado actual. Pide mejorar más adelante las vistas para que se entienda bien cada elemento. Quedan pendientes claridad visual, configuración individual/overrides y revisión de reservas físicas; no inferir aceptación de resistencia, imprimibilidad ni fase completa.

Esta actualización sólo registra feedback; sin cambios de código ni nuevas pruebas/check, al tratarse exclusivamente de documentación.

## Iteración 5 — globales y excepciones individuales

Acceso: seleccionar una carcasa/cajón → Individual shell/drawer options. Cada campo muestra Global o Custom y el global actual. Activar Customize crea una excepción explícita aun cuando su valor coincida con el global; Use global elimina sólo esa excepción. Los globales están identificados como Global shell options y Global interior options.

### Alcance y reglas

- Carcasa: grosor de sus paredes y grosor de las baldas/particiones compartidas de sus cajones. Cajón: pared, suelo, holgura por lado y grosor común de los divisores de sus compartimentos. No se añade selector de profundidad individual.
- Un cambio global actualiza los parámetros heredados y conserva todas las excepciones, incluso las de valor numérico igual al global anterior. Cambiar una opción no convierte las demás en personalizadas.
- El resolver usa valores efectivos tanto para las cotas frontales como para el fondo útil de compartimentos y las medias reservas de paredes compartidas. Las envolventes asignadas no crecen al personalizar espesores.
- Restaurar el global o cambiar una excepción se valida de forma atómica contra las medidas útiles bloqueadas, incluidos los niveles descendientes. Un fallo conserva documento, selección y perfil previo, sin entrada de historial.
- Dividir copia sólo las excepciones explícitas en ambas regiones nuevas. Unir requiere que valores y modos de herencia coincidan; un mismo tamaño efectivo con distinto modo Global/Custom no equivale a la misma configuración futura. Se informa del conflicto y se requiere igualar o restaurar antes de unir.
- Los huecos abiertos conservan la configuración de cajón de forma latente para recuperarla al volver a ser cajón; esas paredes no se descuentan mientras sean huecos. Eliminar explícitamente un interior limpia las excepciones de los niveles eliminados; Undo las recupera dentro del documento completo.
- Si un cambio no modifica las dimensiones de un nivel, no se vuelven a escalar sus coordenadas, evitando deriva numérica por alternar herencia sin cambiar medidas.

### Persistencia y compatibilidad

Crear la primera excepción produce v3 con arrays de perfiles por IDs (carcasa: regionId; cajón: levelId+regionId). Al quitar la última excepción se conserva v3 con arrays vacíos. Los archivos v1/v2 no se actualizan por abrirlos o por editar sus parámetros globales. Crear niveles interiores dentro de v3 mantiene v3 y todos sus perfiles.

El decoder limita cantidades, rechaza duplicados/referencias huérfanas, valores no finitos o inválidos y claves fuera del ámbito permitido, incluida profundidad individual. Compara las reservas guardadas con los valores efectivos; no admite que el JSON declare una excepción y conserve cotas útiles incompatibles.

No se cambia el catálogo/inventario, Modular Drawers, impresión ni exportadores STL/3MF. Las reservas siguen siendo valores 2D de ensayo; falta revisión de fabricación y claridad visual acordada con el usuario.

### Verificación

- 62 pruebas dirigidas correctas: esquema/resolver, excepciones, herencia por parámetro, reposición Global rechazada por lock, copia al dividir, rechazo al unir perfiles distintos, JSON/metadata inválida y ausencia de deriva en 30 alternancias; incluye suite de tipos Shelf/Insert y fronteras.
- Dos nuevos flujos Playwright ya comprobados: carcasa personalizada frente a global, copia al dividir, reset/undo y roundtrip v3; cajones independientes, herencia de otros parámetros y reset impedido por lock de compartimento.
- `pnpm run check`: 0 errores y 0 advertencias. Las quince pruebas completas de navegador pasan, incluidas las trece anteriores de jerarquía, captura en cruces, historial y JSON. Se ejecutan después de check para evitar recargas de Vite durante la prueba. Funcionalidad individual pendiente de valoración del usuario.

### Claridad del desplegable individual

El usuario señala que no se reconoce como desplegable y cuesta encontrarlo. Se añade flecha explícita abierta/cerrada en las cabeceras plegables del inspector Custom Designer (sin depender del marcador nativo que anula el reset CSS). El bloque individual, anidado en Selected regions, usa marco y cabecera de ancho completo dentro de su celda, con estado All global o recuento de parámetros Custom incluso plegado. Foco visible y apertura nativa por teclado conservados.

Verificado visualmente en la app local; dos flujos Playwright existentes de opciones individuales pasan y check da 0 errores/advertencias. Sin nuevos tests para este ajuste visual reversible, ni cambios de datos/geometría. Pendiente valoración visual del usuario.

Confirmación posterior: el usuario indica «ya veo las opciones del cajón». Se confirma la localización visual de ese bloque; no inferir aceptación de todos los parámetros/excepciones ni de las vistas restantes. Registro documental, sin cambios de código ni repetición de pruebas.

## Iteración 6 — contexto de las vistas 2D

El dibujo muestra Shell, Drawer, Open space o Compartment con la misma numeración que el inspector. La cabecera indica el interior editado y distingue frente (ancho/alto) de planta (ancho/fondo); las cotas exteriores nombran sus ejes. Una miniatura de sólo lectura sitúa la carcasa o el cajón dentro del Kallax. La leyenda distingue reservas constructivas de espacio útil y la explicación detallada queda en HelpTip. Las etiquetas que no caben se ocultan, conservando el nombre accesible y las medidas completas del inspector.

Sin cambios del motor, reservas, medidas guardadas, esquema ni historial. La miniatura no crea niveles ni modifica el proyecto. Pendiente valoración visual del usuario; no cierra la fase 2D ni valida fabricación.

Verificación: `pnpm run check` con 0 errores/advertencias y las 15 pruebas Playwright correctas, incluyendo nombre/contexto del interior, JSON, locks, arrastres y pantalla estrecha. Actualizados los selectores accesibles para los nombres explícitos del dibujo.

Feedback posterior: el usuario responde «ok, genial vamos a continuar». Se toma como aceptación de esta mejora de contexto visual, sin inferir validación física ni cierre de toda la fase.

## Iteración 7 — mínimos útiles editables

Selected permite configurar Minimum useful width y height (depth en compartimentos). A diferencia del candado, el mínimo permite variar el tamaño por encima del límite. Se utiliza Constraints del motor existente y su codec; no se cambia el esquema ni se migran diseños. No amplía automáticamente una región para acomodar un mínimo mayor que su tamaño actual. Los valores inválidos se rechazan y el campo recupera su valor guardado.

Dividir copia ambos mínimos en las dos regiones; una división que no los cumpla se rechaza. Unir conserva el mayor mínimo de cada eje. Se mantienen los candados y excepciones como antes. Los cambios del padre o de grosores deben seguir respetando las restricciones descendientes. Undo/Redo y persistencia incluyen los mínimos como parte del documento completo. Pendiente prueba del usuario.

Verificación: check sin errores/advertencias; las 15 regresiones Playwright anteriores pasan y el nuevo flujo de mínimos pasa tras esperar explícitamente el autosave antes de recargar. La primera ejecución del nuevo test recargaba antes del debounce de 300 ms del guardado existente y recuperaba el documento anterior; la prueba ahora comprueba el estado persistido, sin temporización fija. Cubre límite de separador, tamaño exacto inválido, mínimo inválido, split incompatible, herencia, merge, Undo/Redo, recarga y rechazo de profundidad por mínimo descendiente.

## Iteración 8 — persistencia al salir y revisión de fase 1

Se atiende la pérdida de la última operación al recargar durante los 300 ms del autosave, detectada en la iteración anterior. El workspace registra beforeunload/pagehide para vaciar el guardado pendiente mediante el gestor existente; retira ambos listeners al desmontarse. No cambia el debounce general de otros módulos, ni guarda el borrador local de un arrastre. No se garantiza persistencia ante cierre forzado del proceso o almacenamiento del navegador no disponible.

La prueba dispara edición y salida en la misma tarea del navegador para comprobar ambos eventos sin depender de la velocidad del equipo. Comprueba también recarga real inmediata y salida durante un arrastre sin confirmar.

Verificación: check 0 errores/advertencias, 62 tests dirigidos correctos y 17 flujos Playwright completos correctos. Se añade después el caso de referencia de la especificación, también correcto: izquierda ancha/derecha estrecha y carcasa inferior de ancho completo; cajones 3/2/2 con medidas desiguales y tres compartimentos en uno, comprobados en JSON exportado. Total 18 flujos comprobados (17 en lote y el caso de referencia por separado). Corrección de persistencia pendiente de confirmación del usuario.

### Contraste con los criterios de fase 1

| Grupo | Evidencia y límite |
| --- | --- |
| Configuración inicial | Tipo de proyecto separado, referencia KALLAX compartida, acceso desde Projects y región inicial única. |
| Operaciones 2D | Motor puro y canvas compartido; split 50 %, subdivisión, merge rectangular, selección, arrastre y teclado, cotas útiles, mínimos, locks, Undo/Redo. Cubiertos por suites de motor/navegador. |
| Jerarquía | Carcasas → cajones/huecos → compartimentos con navegación y datos independientes; cambios del padre validados contra restricciones descendientes. |
| Persistencia | JSON versionado v1/v2/v3 con validación antes de reemplazar; export/import, proyectos aparcados y recarga cubiertos. Se refuerza el guardado al salir. |
| Calidad técnica | Editor desacoplado de Three/JSCAD y de Modular Drawers; suites de tipos de proyecto conservadas. La suite global histórica mantiene los fallos ajenos documentados; no afirmar ausencia absoluta de regresiones. |

Los criterios de implementación tienen cobertura técnica; la aceptación de usuario y la revisión física de las reservas son estados separados. No marcar automáticamente todas las casillas de la especificación ni declarar cerrada la fase por ejecutar tests. Para la siguiente fase deben definirse pared trasera/topes, reservas de frontales, guías/retención y conexión Keys antes de fabricar; no son controles pendientes que haya que inventar dentro del motor 2D. La fase 2 comenzará con una propuesta mecánica concreta sobre el documento actual.

## Iteración 9 — primera preview 3D básica autorizada

El usuario acepta empezar con carcasas independientes, baldas completas, trasera completa y cajones básicos, dejando tiradores/decoración, Keys y división de impresión para después. Esta autorización permite comenzar el bloque 3D sin inferir validación de fabricación.

`kallaxCustomBasic3d.ts` resuelve cajas exteriores y cavidades en posición de uso (X derecha, Y hacia el fondo, Z arriba). Convierte el origen superior del frente 2D sin invertir las posiciones de los cajones. Cada carcasa conserva sus propias paredes, incluso junto a otra; se restan sus aperturas a profundidad común menos la trasera. Las medias reservas de partición del 2D producen baldas/paredes completas del grosor efectivo. Los huecos abiertos tienen apertura pero no cajón; una carcasa sin interior configurado se muestra vacía.

Los cajones tienen suelo plano, cuatro paredes y techo abierto. El hueco útil frontal coincide con usefulRect; se añade el suelo hacia abajo y las paredes hacia fuera dentro de la reserva ya guardada. Suelo separado del apoyo por la holgura configurada; paredes/trasera conservan esa misma holgura. El fondo útil coincide con el dominio en planta de compartimentos. No se descuenta una segunda reserva de frontal: la pared delantera básica es la propia pared del cajón. Un frontal añadido futuro deberá resolver explícitamente su reserva.

El camino de carga nominal es suelo del cajón → suelo/balda de profundidad completa → laterales de la carcasa. La holgura inferior es nominal: en uso el cajón puede asentarse por gravedad sobre su apoyo. No hay guías, retención ni seguro contra extracción, Keys, divisores interiores 3D o tiradores. No se ha comprobado flexión/carga ni se ofrece aún export o orientación de fabricación; una carcasa de profundidad completa puede exceder la cama y requerirá la fase de partición. No reducir paredes ni huecos para hacerla caber.

Preview 3D carga el visor existente y un worker específico sólo bajo demanda, desde un snapshot validado del documento. Los colores identifican carcasa/cajón; mostrar/ocultar tipos y sacar cajones son controles de presentación. La extracción mueve sólo cajones hacia −Y sin regenerar CSG. El 2D sigue montado y se oculta durante la preview, conservando selección/navegación. Volver a 2D y abrir de nuevo genera el snapshot actualizado. Se conserva el formato v1/v2/v3 y el JSON no cambia por visualizar. Profundidades inviables muestran error, sin cambiar medidas silenciosamente.

Verificación: check 0 errores/advertencias; build correcto (avisos de fuente histórica y tiempos de plugins); 68 tests dirigidos, incluidos 6 casos nuevos de geometría/volumen, espesores individuales, medidas útiles/fondo, carcasas independientes, huecos y profundidad inválida. Las 19 pruebas Playwright pasan; el nuevo flujo comprueba generación bajo demanda, visor, extracción, visibilidad, vuelta al 2D y JSON inalterado, sin errores de ejecución. Captura visual inspeccionada. Corregida durante desarrollo la asignación del color por vértice del worker y la visibilidad nativa de checkboxes bajo el reset de estilos. Validación visual del usuario y prueba física pendientes.

## Iteración 10 — cajón implícito por carcasa

El usuario señala que sólo aparecen tres cajones entre seis huecos y que únicamente había abierto Edit drawers en algunos, sin editarlos. Confirma la regla: cada carcasa debe contener un cajón completo por defecto y sólo Open space explícito debe dejarla vacía. Sustituye la interpretación inicial de la iteración 9 (sin nivel persistido = carcasa vacía).

El resolver 3D obtiene una distribución transitoria mediante enterInterior cuando falta la persistida, usando los mismos parámetros/reservas del editor. No escribe el documento, cambia su versión ni modifica distribuciones existentes. Entrar al editor puede materializar el nivel existente implícitamente, como antes, pero ya no cambia la forma ni la cantidad de piezas. Eliminar una distribución restaura ese cajón por defecto; para dejar vacío se usa Open space. Las carcasas heredadas sin nivel también reciben esa interpretación por decisión explícita del usuario. Se conserva la geometría de todo nivel ya configurado y sus huecos abiertos.

Verificación: check 0 errores/advertencias, seis tests geométricos correctos (incluye igualdad de formas antes/después de abrir el editor, JSON v1 intacto y carcasas vecinas con cajones predeterminados). Dos Playwright dirigidos correctos: seis carcasas muestran seis cajones antes/después de Edit drawers; marcar Open space reduce a cinco y Undo restaura seis; controles 3D y documento inalterado al visualizar siguen pasando. Pendiente confirmación del usuario.

## Iteración 11 — compartimentos fijos en 3D

El usuario autoriza mostrar la distribución interior con divisores fijos y el grosor ya configurado en 2D. Se usan las celdas útiles del nivel de compartimentos como cavidades del cajón, en vez de restar una única cavidad general. El material entre las celdas forma divisores continuos de altura útil completa; se conserva un solo sólido por cajón, sin mallas superpuestas de separadores. Se respeta el grosor efectivo por cajón y los cruces/divisiones en T. Un nivel con una sola celda no añade tabiques. Cajones sin distribución de compartimentos conservan su interior básico y los huecos abiertos siguen sin generar cajón.

La planta usa X derecha/Y fondo: las cavidades se colocan respecto al origen interior delantero del cajón, con el mismo ancho/fondo útiles del editor. Todas parten sobre el suelo existente, nunca lo atraviesan ni añaden una segunda base, y alcanzan la altura útil del cajón. El suelo transmite la carga de los divisores al apoyo; las uniones con paredes y cruces son continuas. Se conservan envolvente, holguras y espacio útil. No se configura todavía otra altura, ranuras, retención, redondeos ni scoop. Preview usa el mismo worker y la extracción mueve divisores y cajón juntos; añade el recuento de compartimentos configurados sin escribir ni migrar JSON.

La geometría prueba continuidad nominal y medidas, no resistencia o imprimibilidad física. Orientación/capas y esbeltez de tabiques dependen de la altura elegida y requieren laminado/prueba cuando se prepare fabricación. No hay export nuevo ni cambio de interfaz de shells impresas.

Verificación: check 0 errores/advertencias, 70 tests dirigidos correctos. Los nuevos casos en T a 2 y 3,2 mm comprueban grosor, posición X/Y, altura, medidas útiles, volumen sólido frente a suma de cavidades, suelo completo de 2,5 mm, ausencia de invasión de carcasa y JSON sin cambios. Las 21 pruebas Playwright pasan; el nuevo flujo comprueba tres compartimentos, extracción, visibilidad, vista superior, retorno al 2D y documento/selección conservados. Captura visual inspeccionada con las tres celdas visibles. Pendiente valoración del usuario.

## Iteración 12 — prototipo de Keys traseras

El usuario pide continuar con las conexiones entre carcasas. La inspección distingue las Keys de fabricación de Shelf (unen secciones cortadas de una pieza) de su interfaz externa de milanos. Se reutiliza el perfil con asiento de `shelfManufacturing.ts`, exportando la función existente sin modificar sus coordenadas, holguras ni sólido. No se convierte el milano modular en otra interfaz ni se altera la geometría/export existente de Shelf.

Propuesta implementada sólo en preview: llaves verdes que puentean la junta en las traseras completas. Montaje desde fuera hacia dentro por la cara trasera, antes de introducir el conjunto en Kallax. Perfil de 32 × 14 mm, holgura de alojamiento 0,15 mm, cabeza de 0,8 mm y retranqueo exterior/interior de 0,1 mm, conservando el perfil histórico. Para paredes desiguales se usa el grosor menor; el socket no invade el cajón y queda respaldo adicional en la trasera mayor. Un cambio de grosor cambia la longitud del vástago, por lo que no todas las llaves históricas son intercambiables.

El planner calcula cada tramo de contacto positivo entre pares de rectángulos, no filas/columnas globales. Atiende carcasas grandes contra varias pequeñas y descarta contactos sólo puntuales. Requiere traseras ≥2,4 mm, tramo ≥36,4 mm y espacio normal ≥18,2 mm en cada carcasa. Reserva 18,2 mm desde cada extremo del tramo, con una o dos llaves según longitud. Comprueba cajas de reserva de sockets con 2 mm entre ellas; si es necesario omite sitios o prueba uno central, avisando de la reducción. No aumenta paredes ni modifica regiones para hacer caber conexiones. El criterio conservador puede reducir llaves en T aunque las siluetas nominales no se corten, para conservar material entre alojamientos.

Camino nominal de carga: las cabezas y el cuello resisten desplazamiento en el plano trasero y las puntas históricas aportan interferencia por presión. No hay captura positiva contra separación normal al plano (el sentido del tirón de los cajones). Por ello NO se da por satisfecho todavía el requisito de retención sin adhesivo: puede requerir pegamento, permitido en la especificación, y ensayos físicos de extracción/carga. Se separa la holgura rígida de la cabeza de la interferencia de las puntas en las pruebas; no se interpreta ésta como prueba elástica o de resistencia. Antes de fabricar habrá que revisar orientación, capas, acceso a alojamientos y necesidad de soporte del asiento, sin prometer impresión sin soportes.

El worker construye sockets sólo en las carcasas y conserva los sólidos de cajones/compartimentos. Las llaves son piezas distintas que no se desplazan con la extracción de cajones. Show rear Keys permite ver los alojamientos y Back inspeccionar la trasera; el botón Back es opcional en el visor compartido y no cambia su UI habitual. Los avisos de configuración quedan visibles en una lista con scroll. El encuadre reserva profundidad adicional según la extracción real, evitando alejar innecesariamente la vista trasera ensamblada. No se añade formato persistido, configuración de impresión ni export. El prototipo no congela interfaz ni declara validación física.

Verificación: check 0 errores/advertencias y build correcto (avisos históricos de fuente/tiempos de plugins). 75 tests dirigidos pasan, con cinco nuevos de contacto/T, ausencia de conexiones puntuales, carcasas estrechas, falta de espacio/pared, grosores desiguales y separación de cabeza rígida/puntas de presión. Las 44 pruebas existentes de shelfManufacturing también pasan; sólo se exportó su función de perfil, sin modificarla. Los 22 casos Playwright quedan comprobados: la ejecución larga se interrumpió con código 143 tras 12 casos correctos y los diez restantes se ejecutaron después con resultado correcto. El flujo nuevo verifica Keys/Back/visibilidad y JSON intacto, sin errores de ejecución; captura trasera inspeccionada. Pendiente valoración visual del usuario y prueba física de retención/carga.

## Iteración 13 — distinguir visualmente las carcasas

El usuario señala que las Keys se perciben pero no las carcasas por separado. Las traseras coplanares compartían el mismo color. El worker asigna tonos azules diferentes entre vecinas por contacto real, de forma determinista según posición; no cambia normales, sólidos ni dimensiones. Los cajones conservan naranja y las Keys verde. La asignación es exclusiva de preview y no se guarda en el proyecto ni modifica colores de Shelf.

Check con 0 errores/advertencias y los dos flujos Playwright existentes de Keys y seis cajones predeterminados pasan. La captura trasera inspeccionada muestra las dos carcasas separadas por tono y las Keys sobre la junta. Sin nuevos tests para este cambio visual reversible ni repetición de geometría/fabricación. Pendiente valoración visual del usuario.

## Iteración 14 — posición de milanos por contacto

El usuario confirma que el sombreado distingue carcasas y Keys, pero cuestiona por qué se han introducido llaves traseras. Aporta validación física del montaje de un módulo completo con los milanos anteriores; posibles ajustes de holgura quedan por decidir. Se descarta el prototipo de Keys para esta función y se conserva su código como antecedente separado. La preview activa vuelve a sólidos básicos sin sus sockets ni llaves. No se toca el perfil, retícula, archivos ni export de Shelf.

El nuevo planner `kallaxCustomDovetails.ts` mide `jointProfile` y `shelfSocketProfile` existentes, conservando cabeza de 30 mm, proyección 2,4 mm, expansión histórica de socket y sus flancos adicionales. No se modifica la holgura de 0,2 mm ni el ensanchamiento lateral de 0,1 mm. El rail propuesto conserva inicio a 10 mm del frente y final en la trasera. Reserva de respaldo hembra explícita: 1 mm, procedente del ensayo autorizado con paredes de 3,6 mm; no sustituye silenciosamente el fallback histórico de 1,2 mm de Shelf.

Se intersectan los intervalos reales de cada pareja de caras colindantes, excluyendo contactos puntuales. Se calcula un único par macho/hembra en el centro de cada tramo: la carcasa izquierda aporta macho derecho y la inferior macho superior. Una grande contra varias pequeñas obtiene tantos puntos en esa cara como parejas de contacto. No se impone retícula global ni se usan fronteras del motor que agrupan varios vecinos en un único arrastre. El extremo del socket debe conservar al menos el mayor grosor de las dos paredes o socket+respaldo; la hembra debe dejar ≥1 mm, la raíz macho ≥1,2 mm y el fondo permitir ≥10 mm de rail tras su inicio. Un incumplimiento produce contacto no disponible y aviso, sin cambiar perfiles, dimensiones ni reservas útiles.

En Preview 3D aparece el desplegable Dovetail positions con mapa frontal numerado y parejas/posiciones X/Z (Z desde abajo). Es planificación de ubicación, identificada como placement only; aún no añade machos ni resta hembras a la geometría. El worker entrega sólo datos numéricos del mapa junto a la preview y no escribe el documento. La validación física del módulo anterior respalda su encaje declarado por el usuario, no la resistencia o montaje de todas las distribuciones libres. Antes de aplicar sólidos hay que comprobar intersecciones en esquinas/T, trayectorias de deslizamiento, acceso y topes conservados; conservar sección no garantiza coincidencia posicional con módulos/marcos de retícula antiguos.

Verificación: check 0 errores/advertencias y 75 tests dirigidos correctos (los cinco nuevos cubren lateral grande/pequeñas, superior grande/pequeñas de anchos desiguales, géneros, punto sin contacto, tramo corto, respaldo, sección original, ejes y JSON intacto). Cuatro flujos Playwright de preview pasan; el nuevo mapa comprueba tres contactos y dos machos de una misma carcasa, ausencia de Keys, JSON intacto y anchura de 390 px sin desbordamiento. Repetido sólo ese flujo tras aumentar legibilidad de numeración; captura inspeccionada. Pendiente valoración del usuario sobre el mapa y posterior integración geométrica.

## Iteración 15 — sólidos de milanos, deslizamiento e inspección

El usuario autoriza aplicar el perfil probado a las posiciones calculadas. `kallaxCustomDovetails3d.ts` extruye directamente jointProfile/shelfSocketProfile de Shelf; no modifica los perfiles ni sus parámetros. Une los machos al sólido de su carcasa y resta las hembras al de su pareja, sólo en contactos disponibles. Un contacto rechazado no genera ninguna de las dos mitades y conserva el aviso del planner.

Posiciones de uso X/derecha, Y/fondo, Z/arriba. El rail conserva inicioY10 mm y finalY=profundidad; el socket empieza9,8 mm y sale0,1 mm por detrás, como Shelf. La raíz macho se solapa0,1 mm con su pared, garantizando unión volumétrica; la hembra mantiene ≥1 mm de respaldo y el tope frontal intacto. Los machos sólo aparecen en contactos internos, dentro de la envolvente del vecino: no se añaden salientes a las caras exteriores sin pareja ni se reduce el hueco de cajones/compartimentos. Los cajones conservan exactamente sólidos y colocación.

El orden de inserción se obtiene de las dependencias hembra→macho: colocar hembras primero e introducir machos por detrás, con los cajones retirados. Un ciclo rechaza la generación para revisión. Una comprobación de cajas espaciales seguida de intersección CSG entre shells rechaza volumen de colisión superior a1e−4 mm³ en la posición ensamblada. Las extrusiones uniformes y los ensayos de deslizamiento verifican entrada trasera; el movimiento hacia delante sobrepasa el juego longitudinal original de0,2 mm y encuentra el tope. Es verificación rígida nominal, no medida de fuerza o flexión.

Preview cambia el indicador a applied y muestra el orden de inserción. Shell view permite Assembly o una carcasa, junto a Show drawers para inspeccionar perfiles. La selección individual añade contornos mediante EdgesGeometry y el renderer de contorno ya existente; no altera sólidos, colores de material ni dimensiones. Drawer extraction sigue siendo sólo presentación y las cifras se identifican como totales de proyecto. El mapa comparte columna de parejas/orden de inserción para conservar legibilidad. El worker entrega propietario de cada malla como metadata transitoria; no se cambia formato ni JSON guardado.

No se declara intercambiabilidad automática con cualquier módulo de retícula: los centros han de coincidir. Las pruebas cruzadas construyen una carcasa Shelf real con paredes3,6, techo3,6 y respaldo1, alinean cotas y comprueban nuevo macho/hembra anterior y macho anterior/nueva hembra, en lateral y altura. El montaje físico de un módulo anterior aportado por el usuario no valida aún carga del conjunto libre. Fabricación, orientación/capas, cortes y export siguen pendientes.

Verificación: check 0 errores/advertencias y build correcto (avisos históricos de fuente/tiempos de plugins). 107 tests dirigidos en lote, incluidos los 28 de Shelf y cuatro nuevos de sólidos/deslizamiento; después se añaden y pasan dos cruces con Shelf real (seis tests del archivo geométrico correctos). Las pruebas cubren perfil y raíz unida, respaldo, entrada desde atrás, juego frontal/tope, T con dos machos de una misma carcasa, ausencia de invasión de cajones en uso/extracción, envolvente global, contacto inválido sin medias conexiones y JSON sin cambios. Cuatro Playwright de preview pasan; se repite el flujo de mapa/aislamiento tras añadir contornos y reorganizar el orden de inserción. Capturas individuales de macho y hembra inspeccionadas, viewport390 px sin desbordamiento, selección/JSON conservados. Pendiente valoración del usuario y prueba física del nuevo conjunto.

## Iteración 16 — límites de shells pequeñas y avisos

El usuario acepta visualmente las shells con su milano y pide probar tamaños forzados: colocar conexiones donde quepan sin dañar la pieza y avisar cuando no. Con el perfil completo y las reservas simétricas actuales, el centro del tramo maximiza el menor margen a ambos extremos. Si el contacto mide menos que socket+dos reservas, el intervalo de posiciones válidas está vacío: desplazarlo no ayuda y podría invadir otra carcasa o un borde. Se conserva esa política, sin reducir perfiles, holguras, paredes ni contenido. No se afirma que estos criterios conservadores cubran cualquier refuerzo geométrico futuro.

Los avisos ahora cuantifican contacto disponible y mínimo requerido, pared/backing, raíz y longitud de rail, según el motivo. El mínimo mostrado se redondea hacia arriba al centésimo y los valores muy próximos al límite conservan precisión adicional para evitar «37,74 disponible y 37,74 requerido» con resultado rechazado. Se calcula el grafo no dirigido de contactos disponibles: si quedan varios grupos de shells, se avisa explícitamente. Esto informa de conectividad nominal, no valida resistencia ni obliga a unir unidades que el usuario quiera independientes.

Se verifica un caso mixto con una shell alta y dos vecinas, una de sólo20 mm: se omite únicamente el par que no cabe en ese tramo, sin generar macho huérfano ni cortar su hembra; las otras dos conexiones se conservan y el conjunto sigue conectado indirectamente. Una comprobación con sonda geométrica conserva la pared del vecino en la conexión omitida.

Los tamaños extremos también destapaban un error poco específico al materializar un cajón predeterminado imposible. Antes de crearlo se valida ancho/alto útil frente a sus paredes, suelo y holguras. El error identifica Shell y medidas necesarias/disponibles, conserva dimensiones y JSON y no convierte el módulo en un hueco abierto. Los fallos de profundidad también identifican la Shell. La preview muestra «Preview unavailable» en vez de contar cero piezas como si fuese una configuración correcta.

Verificación final: check 0 errores/advertencias y131 tests dirigidos correctos, incluidos Shelf y compatibilidad cruzada. La matriz nueva recorre contactos de16,24,30,35,45,60 mm y justo por debajo/en/encima del límite medido, en laterales y suelo/techo, incluyendo el centésimo inmediatamente inferior. Comprueba omisión/volumen intacto, perfil sin escalar, respaldo, envolvente, grupos y JSON. Cinco flujos Playwright correctos: nuevo caso30 mm sin milanos/60 mm con milano/10 mm con error de cajón y reparación, además de mapas, T, seis cajones y controles 3D. Repetido el flujo límite tras afinar precisión de mensajes. Pendiente valoración de avisos y prueba física del nuevo conjunto libre.
