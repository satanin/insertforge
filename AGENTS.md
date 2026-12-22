# AGENTS.md

## Project

- Nombre visible: `InsertForge`
- Origen: fork de `Counter Slayer`
- Proposito: aplicacion Svelte + JSCAD para disenar piezas imprimibles relacionadas con juegos de mesa
- Workspace: `/Users/raul/projects/insertforge`

## Core workflow rules

- Leer primero `HANDOFF.md` al retomar una sesion.
- Usar `rg` para busquedas rapidas.
- Usar `apply_patch` para cambios manuales en archivos.
- No hacer commit sin confirmacion del usuario, salvo que la tarea pida explicitamente preparar ramas/commits.
- No marcar un problema como resuelto hasta que el usuario confirme que funciona.
- No actualizar `HANDOFF.md` como cerrado si el cambio no esta validado.
- Preferir iteraciones pequenas y verificables.
- Durante pruebas e iteraciones locales no subir version por cada cambio. Agrupar version y changelog cuando las decisiones esten tomadas y se prepare un bloque para commit/push; no hacer commit/push sin autorizacion.
- Ejecutar `pnpm run check` al final de una iteracion tecnica salvo que haya una razon clara para no hacerlo.
- No revertir cambios del usuario sin permiso explicito.
- Mantener `HANDOFF.md` corto y enlazar documentos largos desde ahi.

## Documentation conventions

- Plegables/selectores: mantener indicadores visibles en todos los niveles. Reutilizar reglas de `design-system.css`; no ocultar marcador/flecha nativa sin equivalente propio ni duplicar SVG existentes. Conservar nombre accesible limpio, foco/teclado y espacio de texto. Ver `docs/design/ui-guidelines.md`.

- El selector de módulos/tipos de proyecto en Projects usa dos columnas y dos filas de tarjetas iguales; en móvil estrecho pasa a una columna para mantener la lectura.

- Custom Designer: la barra bajo el plano reserva siempre el espacio máximo de opciones contextuales; ocultar opciones sin retirar su reserva (fuera de foco/accesibilidad). Cambiar selección o mostrar Fill/Restore no debe alterar posición/escala del diagrama ni añadir scroll en la vista.

- Custom Designer: Split/Merge/Delete se muestran bajo el plano. Alineación compara extremos contiguos con el epsilon del modelo; el imán es opcional, de3 mm, guardado en el navegador fuera del JSON. El arrastre sólo acepta snaps que respeten límites y reflow; flechas y campos siguen siendo exactos. Mantener estable la altura de los avisos durante el gesto y no permitir que las ayudas de la barra intercepten otros controles.

- Custom Designer toma como referencia visual Kallax Modular Drawers de main: inspector Print setup / Project / Selected, accesos rápidos, paneles ajustables75/25 y medidas en dos columnas. Reutilizar CustomWorkspaceFrame/Inspector/PrintSetup y estilos compartidos; conservar su jerarquía libre shell/drawer/compartment, volumen opcional y modelo/export propios, sin copiar restricciones de retícula de Modular.

- En el inspector Shelf, las subsecciones plegables directas usan encabezado de ancho completo; reservar el estilo enmarcado e indentado (`shelfNestedDisclosure`) para desplegables dentro de otra subsección, como Project → Options → Project colours.

- `HANDOFF.md` es el indice/TODO operativo del repo.
- `docs/plans/` contiene planes largos, integraciones y notas de diseno.
- `README.md` describe el producto para humanos.
- Si una decision es estable y cambia como debe trabajar Codex en este repo, debe resumirse tambien en `AGENTS.md`.

## Architecture overview

- `src/lib/stores/project.svelte.ts`
  - estado principal del proyecto y seleccion
- `src/lib/types/project.ts`
  - tipos del dominio
- `src/lib/models/*`
  - logica geometrica y helpers por tipo
- `src/lib/workers/geometry.worker.ts`
  - generacion en background y export STL/3MF
- `src/routes/+page.svelte`
  - composicion principal de la app

## Current product constraints

- Rendimiento de tubos: mantener sólidos originales/doble precisión en el worker para export; Float32 transferible es sólo preview, con deltas por pieza y buffers GPU reutilizados. Aplicar deltas recibidos a su base ordenada aunque el ID sea obsoleto y mostrar sólo el actual. Caché nativa limitada a un patrón de tapa, clave por geometría/fase y liberación explícita. Auto longitud cambia alojamiento/keepout/marco: actualizar tapa cuando corresponde, sin reutilizar sólidos con medidas antiguas ni reducir resolución para acelerar. Ver `docs/plans/game-mat-tube.md`.

- Etiquetas: `LabelFontPicker` y catálogo compartidos entre tubo v4 (`labelFont`) y separadores Card Storage (`StorageDivider.font`). Ausencia equivale a Classic original, sin migrar ni cambiar geometría. Tipografías nuevas explícitas, con contornos/licencias/fuentes versionados; no sustituir un asset bajo el mismo ID si cambia la geometría. Preservar selección en JSON/presets/exports y verificar huecos, medidas, respaldo y bicolor. No confundir contorno geométrico correcto con legibilidad impresa. Ver `docs/design/label-fonts.md`.

- Game Mat Tube: presets publicados sólo desde JSON revisados en `src/lib/presets/game-mat-tube/`; autoría exclusiva del mantenedor en desarrollo local (`import.meta.env.DEV`), con borradores de navegador y export JSON. Producción sin autor/lectura de borradores; nunca publicar localStorage automáticamente. Selector siempre visible bajo el título del proyecto; cargar un preset usa su título como Project.name y cabecera, conservando impresora. Guardar diseño v4 sin nombre de proyecto ni impresora; rechazar si no cabe, sin reajustar límites/medidas. No deducir presets de tapetes oficiales sin medidas/referencia de edición; DRG procede del3MF del usuario, Castles/Harakiri de sus medidas420×Ø60mm.

- Game Mat Tube: v3 conserva el SCAD de marzo (`bf43f5c`); v4 identifica por hash la fuente recuperada el2026-12-15, con fase global del patrón, marco curvo y clip opcional. Transición explícita con copia previa y medidas/opciones conservadas; rechazar fuera de límites sin reajustar, nunca migrar al abrir. Mantener JSCAD y referencias de ambas revisiones intactas. La fase impide compartir una sola malla central entre índices distintos. Print bed/exports deben contar el relieve del marco. Comparación de tres mallas del3MF impreso: máximo muestreado<0,0002mm; no sustituye aceptación física ni confirma toda variante de pared fina. Ver `docs/plans/game-mat-tube.md` antes de cambiar geometría.

- Game Mat Tube: por decisión del usuario el modelo es JSCAD (v3); OpenSCAD/threads-scad originales son referencia de desarrollo, no motor de la app. Las booleanas del tubo usan Manifold 4.0.0 sobre mallas JSCAD en doble precisión; el BSP puro produjo caras superpuestas y se descartó sin conservar sus reparaciones/particiones. No extender este cambio a otros módulos. Conservar defaults/límites probados en 5–6 tubos de 2/3 piezas, fase/triangulación/seam, transiciones, subdivisión/diagonales del patrón y etiqueta; no añadir mínimos ni cambiar holguras silenciosamente. Comparar superficies en ambos sentidos, volumen, límites y mallas de export con las fuentes conservadas antes de cambiar geometría. V1 es el borrador JSCAD distinto; V2 identificaba SCAD y requiere cambio explícito a v3 conservando parámetros y copia JSON. Print bed/exports comparten packing/poses; 3MF completo usa sólidos/snapshot cacheados, escritor compartido y group3mf. No declarar encaje físico validado sólo por comparación geométrica ni repetir tubos completos sin identificar una diferencia que lo justifique. Ver `docs/plans/game-mat-tube.md`.

- Shelf storage admite módulos de1/2/3celdas. El triple comienza abierto con Keys only para evitar divisores transversales; requiere probar impresión/carga antes de darlo por validado. El volumen y el margen de cama son de proyecto y se conservan al seleccionar, crear, unir o restablecer módulos. El triple limita su brim exterior a2,8mm o margen−0,2mm. Lap and Keys queda reservado a proyectos heredados. No reducir holguras ni paredes para hacerlo caber. Una shell de referencia triple ocupa243mm; comprobar cabida con los parámetros actuales, no asumirla para cualquier formato.
- Custom Designer: dividerMode en compartments (desde v8), fijo si ausente. Extraíbles usan reservas existentes, sin invadir celdas útiles; ranuras de pared abiertas hasta arriba incluso para paneles bajos. Prototipo: holgura0,2/lado, ranura0,8, pared/suelo≥2 y respaldo≥1,2; encuentros a media madera, longitudinales primero y transversales después. Revisar backing real al añadir scoops/redondeos. Cambios futuros de encaje necesitan revisar compatibilidad/revisión de interfaz si hay piezas impresas; aún no es estándar validado. Insertos planos, sin segmentación segura implementada: no recortarlos ni adelgazar para que quepan; avisar/bloquear export de los que excedan cama. Insertos independientes mantienen Extra Draft, también por objeto en mixtos. Fijos y perfiles Shell/Drawer anteriores deben conservarse.

- Custom Designer: posición objetivo de frontal enrasada, sin opción superpuesta por decisión del usuario. Frontal independiente/intercambiable opcional y aplazado. La aceptación visual/funcional del tirador no valida carga; revisar resistencia del conjunto antes de ensayos impresos.
- Custom Designer: InteriorLevel.dividerHeight (desde v7, sólo compartments) es altura fija en mm desde el suelo interior; ausencia significa Full height que sigue al padre. Uniforme para los divisores de ese cajón. Conservarla al editar otros parámetros; si el padre queda más bajo, rechazar sin recortar ni reajustar silenciosamente. Mantener paredes exteriores/suelo y plano X/Y.
- Nombre de Custom Designer en Project.name, usando updateProjectName y guardado/importación canónicos. No duplicarlo en CustomDesigner ni confundirlo con nombres de perfiles. Exports nombrados y snapshot3MF deben usar el documento cacheado que generó la geometría; JSON es el formato de reapertura editable.

- Custom Designer: drawerFronts (desde v6) guarda modo global y excepciones por cajón; sin ese campo conserva Plain front y geometría anterior. Elegir modo es explícito, sin redimensionar contenido. Propagar/copiar/restaurar en split, rechazar merge de excepciones distintas y limpiar referencias al quitar interiores/shells. Conservar versión vigente al editar impresora/opciones/emptyShellIds. Tirador integrado sobresale hacia fuera y su volumen real cuenta para cortes/cama; abertura cerrada conserva puente y uniones laterales. Mínimos de frente/espesor son márgenes de prototipo, no interfaz física congelada. Frontal superpuesto descartado; independiente opcional/aplazado.

- Perfiles Custom Designer independientes en src/lib/data/bambuKallaxCustomProcesses.json, por autorización del usuario2026-12-08: base Insertforge Kallax Custom Designer v0.1 y variante Drawer v0.1, snapshots iniciales de Shell/Drawer v0.1. Mixtos usan base Custom y parámetros por objeto/propietario de Keys. Cambios futuros de Custom no modifican bambuKallaxProcesses.json ni exports Shelf Storage. Sin selector de proceso; impresora/filamento neutros y brim limitado al margen.

- Custom Designer: Merge selected puede ajustar automáticamente una frontera menos de5 mm para lograr unión rectangular, por petición explícita del usuario. Mantener validación geométrica exacta y locks/opciones/interiores; no sustituir por tolerancia de solapes. Ajuste+unión son una operación Undo. En5 mm o más no autoalinear; no volver a introducir paso/botón de confirmación para ajustes menores.

- Custom Designer: Delete shell elimina la región y su contenido; vecinas de un lado completo absorben su área, conservando IDs/opciones y respetando locks. Reflow de interiores supervivientes y Undo del documento completo. No dejar huecos nuevos. Conservar lectura de emptyShellIds (v5) del prototipo anterior: Restore shell recupera contenido y Remove empty space redistribuye su área. Preservar v5 en ediciones posteriores; no migrar al abrir.

- Custom Designer: Manufacturing no presupone impresora. Sin volumen explícito conserva piezas completas; aplicar límites guarda metadata v4 y las ediciones posteriores deben conservarla. Las Keys de sección recomponen una pieza cortada y no sustituyen los milanos entre carcasas. Si no hay cortes/conectores seguros conservar el original con aviso, sin adelgazar paredes ni reducir contenido. Exports deben usar los sólidos cacheados del worker y el escritor de placas compartido (group3mf, perfiles Shell/Drawer v0.1 por objeto en mixtos y Keys con perfil del propietario). Excluir cama visual y bloquear destinos fuera de volumen. Laminado y validación física siguen pendientes.


- Sistema visual compartido en `src/routes/design-system.css`: claro/oscuro y densidades balanced14px/36px y compact13px/32px; Density es preferencia de navegador, fuera del proyecto. Conservar Classic y canvas/cámara/reparto al cambiar apariencia. Usar tokens/primitivas compartidos, no nuevas escalas locales. Base rem sobre raíz histórica14px. Ver `docs/design/ui-guidelines.md`.

- Consistencia UI (criterios del usuario2026-11-26): inputs/selects con fondo y dimensiones comunes y ancho completo de su celda; campos aislados al100%. Botones de panel al100% si únicos, dos en columnas50/50 menos gap, misma altura; ajustar texto hasta mínimo definido y luego separar en filas, sin recorte ni desbordamiento. Export parts recompone nombre/metadatos/medidas sin partir números/unidades. Ayuda de acciones sobre el propio botón por hover/foco y acceso táctil, sin `?` lateral que descuadre; ayudas de campos no reducen ancho. No introducir variantes visuales sin razón funcional. Ver `docs/design/ui-guidelines.md`; valores de densidad/tipografía aún en revisión.

- Compatibilidad de shell: toda modificación debe conservar el encaje con las shells impresas anteriores del sistema, salvo decisión explícita del usuario de romper compatibilidad. Verificar paso, machos, alojamientos, topes y encaje en ambos sentidos. Conservar las revisiones incompatibles como interfaces distintas.

- Estantería: proteger por defecto en UI los parámetros que alteran la retícula o el encaje (incluido contenido/etiqueta mientras el resolver derive de ellos la envolvente); mostrarlos como información y editar sólo tras desbloqueo explícito de prototipo. Longitud, nombre, color y área de impresión siguen accesibles. Nuevos cajones heredan una copia de la configuración del seleccionado o primer cajón; no migrar piezas existentes silenciosamente.

- Estantería: asa desmontable como una U invertida continua alojada en asiento central, enrasada con la altura del cajón y dentro de sus laterales intactos; tirador compacto en L. Desmontaje hacia arriba y retirada antes de cambiar la carta identificativa. Labios interiores de captura del cajón con mínimo 2 mm de holgura nominal, sin invadir el contenido ni sustituir los apoyos inferiores. Conservar orientación de fabricación compartida con export.
- La etiqueta frontal de estantería reserva una funda Premium independientemente de la funda del contenido: incluir envolvente y holgura de inserción, mostrar medidas efectivas y conservar material sólido suficiente a ambos lados de la ranura y bajo el apoyo de la U.
- El montaje del asa no debe cortar la unión superior entre frontal y laterales del cajón: conservar el camino de carga continuo y adaptar la pieza desmontable alrededor de esas paredes, manteniendo continuo también su puente superior.
- Estantería compacta: las caras con alojamientos hembra (suelo/izquierda) conservan el mínimo de respaldo del milano; techo/derecha/trasera usan el espesor solicitado. No recuperar espacio reduciendo huecos de cartas/fundas. Los cambios de paso X/Z invalidan compatibilidad de retícula con shells impresas/marcos anteriores aunque el perfil del milano se conserve; mantener snapshots de marcos sin redimensionarlos silenciosamente.
- Ensayo autorizado 2026-10-28: permitir respaldo de socket mínimo 1 mm mediante parámetro explícito (fallback histórico1,2), con suelo/laterales3,6 y techo3,2. Retención opcional del asa por clip impreso integrado al respaldo, separada del camino principal de carga de la U; comprobar por separado holgura rígida e interferencia elástica. Pendiente validación física, no congelar aún interfaz.
- Sistema de estantería: todas las variantes de una unidad comparten envolvente/paso e interfaz de conexión, con o sin ventana/carta; contenido, asa y opciones interiores se adaptan a la unidad, no redimensionan su retícula. Módulos mayores ocupan múltiplos enteros del paso y alinean conectores por celda. Las medidas actuales siguen en pruebas: no declarar estándar congelado sin validación del usuario. Una vez fijado, cualquier cambio incompatible exige revisión explícita de interfaz y conservar la anterior para reproducir piezas existentes.

- Ensayo autorizado 2026-10-29 tras prueba C+F pegada: suelo cajón2 mm sin carriles inferiores, laterales2, shell3,6; aumento explícito de altura shell0,3 respecto a suelo1,7. Paso de referencia80,2×109,55. Conservar espacio útil/holguras; marcos sólo se sincronizan explícitamente. La validación de tirón manual corresponde a la muestra pegada, no a retención sin adhesivo ni carga/flexión del conjunto.

- Ensayo autorizado 2026-10-29: techo elevado a3,6 mm, igual al grosor nominal de suelo/laterales; respaldo socket1 mm. Referencia Kallax335×335 mm editable basada en capturas del usuario y prueba física. Asa ajustada validada por usuario, retirada difícil aceptada; carga completa y techo nuevo pendientes. Actualizar marcos sólo explícitamente al cambiar el paso.

- Estantería: priorizar ensamblajes completamente impresos; herrajes solo si no hay una solución impresa adecuada. Mirando desde la entrada, las conexiones de carcasa tienen macho arriba/derecha y hembra abajo/izquierda, dejando el lateral izquierdo sin salientes para una pared. Separar posición de uso y orientación de impresión por pieza; preview de fabricación y exports deben compartir las mismas transformaciones.

- Al diseñar piezas imprimibles, revisar conjuntamente mecánica y fabricación antes de proponer geometría: caminos de carga, material residual alrededor de encajes, espesores imprimibles, orientación/capas, puentes, voladizos y soportes. No reducir paredes a restos de una sola línea por restar holguras. Mostrar refuerzos/espesores efectivos que cambien la envolvente; conservar el espacio útil. Sin perfil de impresora, declarar los márgenes de diseño y dejar pendiente laminado e impresión; un test geométrico no valida resistencia ni imprimibilidad.

- Las explicaciones y tips se muestran bajo demanda mediante `HelpTip` (hover, foco, clic/táctil); evitar párrafos permanentes de ayuda. Colocar el botón junto al texto o título relacionado mediante `HelpRow`, aprovechando el ancho sin crear una fila exclusiva. En campos, situarlo junto a la etiqueta y conservar el ancho completo del input. Mantener visibles datos actuales, errores y advertencias de la configuración.

- `New · Beta` es la opción predeterminada; Classic sigue disponible y se respeta su preferencia guardada. Ambas comparten estado de proyecto, geometría y visor. El modo es una preferencia del navegador, fuera del JSON del proyecto. Cambiar el aspecto no debe remontar el canvas, cambiar cámara ni reducir su tamaño/reparto inicial (75/25 en desktop). La adopción de otra librería UI queda aplazada por decisión del usuario.

- `Card Well`: los mínimos exteriores nunca reducen huecos/holguras de cartas. Hendiduras de extracción pasantes y redondeo deben respetar esos huecos; mantener caras de apilado planas. El giro del layout es de presentación y no cambia los ejes de parámetros/export.

- El inventario del juego vive a nivel de `Project`, independiente de `Layer`. Las piezas referencian grupos y cantidades; duplicar piezas no debe duplicar asignaciones ni existencias.
- Aplicar contenido del inventario es explicito y usa snapshots de medidas; editar el inventario no debe redimensionar silenciosamente las piezas existentes.
- Los formatos de carta del proyecto no duplican variantes Premium. El ancho y largo de los formatos del catálogo incluyen la funda (Standard American 59 × 91 mm). Elegir funda por pieza/pila cambia sólo el grosor, incluso sin funda. La holgura de la pieza se añade aparte. El ajuste `Project.cardSleeveThicknesses` configura 0,3/0,5/0,72 mm por defecto. Conservar 0,8 mm en Premium histórico y como reserva mínima de la etiqueta frontal Shelf. Geometría y exports deben recibir `getProjectCardSizes(project)` (proyección con grosores), sin guardar esa proyección en el catálogo. Las referencias `inventory-*` conservan su grosor snapshot; los grosores históricos personalizados usan una excepción explícita hasta elegir un preset.

- `Miniature Rack` sigue siendo `loose tray` por ahora.
- `Card Storage` es `loose tray` con piezas dependientes (separadores/tapa); su altura maxima incluye todo el conjunto y no debe crecer por `autoHeight`.
- `Layered Box` debe seguir alineandose funcional y visualmente con `Box`.
- En Box y Layered Box: Dimensions agrupa envolvente y ajuste al espacio; Manufacturing agrupa tolerancia, espesores y opciones estructurales; Lid agrupa texto/opciones propias de la tapa. Los campos numéricos usan celdas de igual ancho; no expandir un campo a dos columnas sin necesidad funcional.
- El mismo criterio se aplica a todos los editores imprimibles: Dimensions contiene medidas/límites de la pieza y autoHeight; Manufacturing contiene espesores, holguras, redondeos, extracción y retención. Medidas del contenido en Content; colocación/espaciado en Distribution; parámetros específicos de tapa en Lid. La revisión global sustituye la ubicación anterior de autoHeight de Card Well en Manufacturing. No añadir controles de tamaño que el modelo no soporte ni autoHeight a Card Storage.
- Los nuevos objetos externos no deben forzarse dentro de `Layer` si no encajan semanticamente.
- Shelf storage: formato, funda y orientación son contenido y conservan la envolvente estructural mediante `systemCardEnvelope` (snapshot de medidas orientadas anterior al cambio). Preservar también altura de laterales/guías, no sólo paso exterior. Rechazar formatos que no caben antes de guardar; los ajustes estructurales siguen siendo explícitos por módulo. No migrar ni redimensionar piezas heredadas silenciosamente. Ver `docs/plans/shelf-storage.md`.
- Los cajones de estantería guardan `nameMode` automático/personalizado. Renumerar sólo los automáticos por posición (filas de abajo arriba, izquierda a derecha), excluyendo marcos; un nombre personalizado ocupa su ordinal y se conserva. Unir dos personalizados conserva ambos; dividir uno conserva el nombre en ambos. Nunca deducir que un nombre manual es automático sólo por parecerse al patrón si ya existe `nameMode`.
- Colores KALLAX: shell/cajón/tirador a nivel de proyecto y por módulo; remates sólo a nivel de proyecto (`trimColor` no se copia a parámetros de cajones). Un cambio global aplica ese color a todos y a los nuevos; las modificaciones de otras opciones conservan los colores y las excepciones por módulo. Resaltar selección con contorno, sin tapar los colores elegidos con un tinte.
- En inspectores de estantería, medidas/estados no editables usan `DimensionReadout` dentro de `dimensionSummary`, en dos columnas iguales con una etiqueta y un valor por celda, también en fabricación/exports. Las lecturas únicas, los encabezados y las ayudas ocupan todo el ancho. No concatenar medidas de conceptos distintos en párrafos. Explicar términos técnicos en `HelpTip`; llamar `System cell` al paso de la retícula y distinguirlo de la envolvente con conectores. Orden: Print setup, Project options, Selected module. Export del proyecto dentro de Project options; placas del módulo y Export parts dentro de Selected module, que es plegable. No mantener una sección Parts independiente.
- `HANDOFF.md` debe actuar como lista de trabajo, no como documento largo de diseno.
- Los exports 3MF de JSCAD deben pasar por `group3mf`, incluso sin grupos: comparte vertices exactamente coincidentes por malla para evitar trazos perdidos en Bambu Studio. Mantener un cuerpo de texto por pieza; no sustituir la prueba real de laminado por un chequeo manifold.

- Snap Card Box individual usa el perfil experimental InsertForge Snap Card Box v0.1 sobre Extra Draft, con base y tapa en placas separadas y texto bicolor en las dos primeras capas (0,20 + 0,16 mm). Mantener el export genérico de proyectos mixtos. Ver `docs/plans/snap-card-box.md`.
- Los 3MF con placas usan base oficial Bambu Extra Draft0,28 (boquilla0,4), sin selector de proceso. Excepción autorizada2026-12-06: perfiles separados `Insertforge Kallax Shell v0.1` y `Insertforge Kallax Drawer v0.1`. El usuario prioriza velocidad/ahorro en las pruebas y permite reforzar después según resultados impresos. En proyectos mixtos aplicar cada proceso por objeto, incluidas sus llaves; accesorios independientes conservan Extra Draft. Mantener neutros impresora/filamento y sus macros. Preferencias antiguas de proceso no afectan al export. Conservar placas y limitar brim al margen disponible. Ver `docs/design/3mf-print-processes.md` y mantener pruebas de geometría/placas y comparación de laminado al cambiar perfiles.
- Placas del proyecto de estantería: generar una vez por variante estructural y agrupar juegos de mallas idénticos con multiplicidad `xN` en vista y 3MF; conservar cantidades de conectores. Nombres y contenido que no cambia sólidos no crean variantes imprimibles. Cajón/tirador comparten colocación cuando caben. El empaquetado sólo gira90° alrededor deZ, sin cambiar la cara de apoyo; comprobar márgenes, separación y cantidades. Las placas únicas son plantillas que se imprimen tantas veces como indica su nombre.

## Branch notes

- Custom Designer con shells pequeñas: bajo las reservas simétricas actuales el centro maximiza margen; si el intervalo útil para el perfil está vacío, omitir ambas mitades y avisar con espacio disponible/requerido, sin mover fuera del contacto ni reducir perfil, paredes o huecos. Avisar también de grupos de shells que quedan sin unión. No confundir milano inviable con cajón predeterminado imposible: identificar la Shell y sus medidas en el error; nunca convertirla silenciosamente en Open space. Redondear el mínimo recomendado hacia arriba al centésimo para evitar mensajes donde disponible/requerido parecen iguales pese al rechazo.

- Custom Designer: el usuario confirma montaje físico de un módulo completo con los milanos de Shelf y decide conservar ese perfil/parámetros. Keys traseras descartadas; prototipo archivado en `kallaxCustomKeys.ts`, fuera de preview. Reutilizar `jointProfile`/`shelfSocketProfile` sin ajustar holguras silenciosamente. Un par por contacto positivo: macho derecha/arriba, hembra izquierda/abajo; una grande puede tener varios en una cara. Preview aplica sólidos en `kallaxCustomDovetails3d.ts`: inicio macho10 mm, hembra9,8 y salida trasera, respaldo mínimo1 mm del ensayo autorizado. No reducir huecos ni redimensionar para caber. Contacto no disponible omite ambas mitades con aviso; rechazar solapes entre shells y dependencias cíclicas. Orden de inserción: hembras primero, machos deslizándose desde atrás. Conservar perfil no garantiza coincidencia con posiciones de la retícula modular; prueba cruzada geométrica sólo cuando se alinean las cotas/interfaces. Ensayo físico del nuevo conjunto libre pendiente.

- Custom Designer: cada carcasa tiene un cajón completo por defecto aunque no haya nivel persistido. Abrir Edit drawers materializa esa distribución para editarla, sin cambiar la geometría. Sólo `openIds` explícitos dejan zonas sin cajón. Resolver el cajón implícito con las mismas reservas del editor, sin migrar/escribir el proyecto al visualizar; quitar una distribución restaura el cajón por defecto, no una carcasa vacía.

- Custom Designer v3 guarda excepciones por parámetro y por IDs de carcasa/cajón; v1/v2 no se migran hasta personalizar. Cambios globales conservan excepciones y profundidad común. Split copia sólo ajustes explícitos; merge de modos/valores distintos exige igualarlos/restaurarlos antes. Resolver reservas con valores efectivos y rechazar cambios que violen locks útiles descendientes, sin crecer la envolvente.

- Custom Designer: v1 de carcasas se conserva hasta crear interiores (v2) o excepciones (v3); niveles por IDs fuera de Layer, sin degradar v3 al crear un interior. Reutilizar motor/canvas, distinguir frontal X/Z de planta X/Y y validar candados descendientes en cambios explícitos de padres. No borrar interiores silenciosamente al dividir/unir su región padre. Merge puede retirarlos recursivamente tras confirmación explícita de la UI, con Undo completo y sin modificar otras regiones. Las reservas actuales son parámetros 2D de ensayo, no una interfaz impresa validada.

- Kallax Custom Designer se integra en main como módulo en fase de pruebas, con aviso permanente en selector e inspectores. Desarrollo histórico en `feature/kallax-custom-designer`. Motor2D puro en `src/lib/layout/`, carcasas independientes y cajones/interiores por IDs fuera de Layer; selección/edición2D y3D comparten documento. Fabricación/export usan los mismos sólidos y transformaciones, sin declarar validación física de encaje/carga. Presets del sistema en `src/lib/presets/kallax-custom/*.json`; autoría y borradores locales sólo con `import.meta.env.DEV`, nunca publicar localStorage. Ver especificación y seguimiento en `docs/plans/`.

- Estantería integrada en `main` por autorización del usuario el2026-11-24; `codex/shelf-storage` conserva el desarrollo de esta línea. `Project.projectType` distingue `insert` (predeterminado/archivos antiguos) y `shelf-storage`. Se elige al crear, no convierte el proyecto abierto. Los módulos de estantería no pertenecen a `Layer`; separar conjunto ensamblado y piezas de fabricación. Ver `docs/plans/shelf-storage.md`.

- `main` es la rama de integración y despliegue. El despliegue observado el2026-11-24 es Cloudflare Pages (check de GitHub); los workflows Fly.io del repo no prueban que Fly sea el destino activo.
- El prototipo histórico de `Game Mat Tube` se anotó en `codex/game-mat-tube`; la integración actual en la app se sigue en `docs/plans/game-mat-tube.md`.
