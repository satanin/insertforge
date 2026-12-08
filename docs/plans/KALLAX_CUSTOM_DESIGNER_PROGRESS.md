# Kallax Custom Designer — seguimiento y propuesta

Actualizado: 2026-12-08. Estado actual: preview 3D de carcasas/cajones/compartimentos fijos con milanos aplicados por contacto y vista individual de carcasa. Keys traseras descartadas. Sin export/fabricación del Custom Designer; pendiente valoración visual y ensayo físico del nuevo conjunto. Las secciones iniciales conservan el análisis histórico; decisiones vigentes en iteraciones 14–15. Fuentes: [especificación v0.1.0](KALLAX_CUSTOM_DESIGNER_SPEC.md) y [petición original](KALLAX_CUSTOM_DESIGNER_REQUEST.md).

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
