# Kallax Custom Designer — seguimiento y propuesta

Fecha: 2026-12-07. Estado: preparación y análisis realizados; arquitectura pendiente de revisión del usuario. Editor sin implementar. Fuentes: [especificación v0.1.0](KALLAX_CUSTOM_DESIGNER_SPEC.md) y [petición original](KALLAX_CUSTOM_DESIGNER_REQUEST.md). Especificación general recibida.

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

## Arquitectura propuesta (sin aprobar)

1. **Motor puro TypeScript** en `src/lib/layout/`: tipos, resolución de rectángulos, restricciones, comandos y codec. Ninguna dependencia de Svelte, DOM, localStorage, KALLAX, Three o JSCAD. Recibe IDs o factoría inyectada y devuelve resultados sin mutar el documento.
2. **Controlador de edición**: selección, nivel activo, borrador de arrastre y transacciones de historial. El historial contiene el documento completo del diseñador, de modo que undo atraviesa niveles. Navegar o seleccionar no crea entradas. Un arrastre completo genera una sola entrada; Escape/pointercancel restaura el estado anterior. Ediciones inválidas no entran al historial ni se guardan.
3. **Vista genérica SVG**: consume rectángulos/divisores resueltos, transforma coordenadas de puntero al espacio local y emite intenciones por ID. SVG facilita cotas, escalado y regiones anidadas sin cargar el visor 3D. Área de interacción del divisor mayor que su espesor dibujado; teclado y panel numérico como alternativa al arrastre.
4. **Adaptador KALLAX**: significado de región, hueco real, márgenes, paredes, holguras, niveles y políticas de mínimos. Mantiene proyectos separados del sistema modular. No introduce aún conexiones físicas.
5. **Integración de app**: workspace nuevo, entrada en Projects y serialización validada. Mantener el estado/cámara del workspace existente y preferencias fuera del JSON. El editor genérico podrá integrarse después en otros módulos sin migrarlos ahora.

## Modelo de datos propuesto

Esquema orientativo, no contrato congelado:

```ts
type Node =
  | { kind: 'region'; id: string; constraints: Constraints }
  | { kind: 'split'; id: string; axis: 'x' | 'y'; gapMm: number;
      position: { mode: 'ratio'; value: number }
        | { mode: 'first-mm' | 'second-mm'; value: number };
      constraints: Constraints; first: Node; second: Node };
type Constraints = {
  minWidthMm?: number; minHeightMm?: number;
  lockedWidthMm?: number; lockedHeightMm?: number;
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
- Propuesta inicial: unir dos hojas hermanas suprimiendo su separador. Colapsar un subárbol es otra acción explícita que elimina todas sus divisiones; nunca borrar silenciosamente niveles hijos. Uniones de vecinos no hermanos quedan pendientes de decisión, no se darán por incluidas si se acepta el árbol limitado.
- Antes de cada operación, calcular intervalos factibles por eje desde hojas a raíz: en el eje del corte se suman tamaños y gap; en el transversal se intersecan intervalos de ambos hijos. Un bloqueo es un intervalo puntual y conserva una medida absoluta, no un porcentaje.
- Resolver de raíz a hojas las posiciones permitidas, manteniendo proporciones preferidas cuando hay libertad. Locks de descendientes limitan arrastres de ancestros. Si no existe solución, devolver errores estructurados por nodo/eje y mantener el documento anterior.
- La edición de una medida exacta no implica bloqueo permanente: crea preferencia absoluta de primer/segundo hijo. El candado fija además el valor exigido. Modificar un eje compartido por hermanos puede requerir editar un ancestro; rechazar si el objetivo no es realizable por la ruta y los locks.
- Arrastrar puede limitarse al intervalo factible mostrando el límite; entrada manual fuera de rango debe dar error sin corrección silenciosa. No desbloquear ni reducir mínimos automáticamente.
- Dividir una región bloqueada conserva la envolvente del nodo padre. Unificar debe preservar locks compatibles y rechazar conflictos; metadatos y niveles hijos requieren política explícita y confirmación de pérdida cuando corresponda.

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
3. **Unificación:** ¿hermanos/colapso de subárbol cubren la primera fase o se exige cualquier unión rectangular de vecinos? La segunda opción puede requerir reestructurar el árbol o un modelo de particiones más general.
4. **Física representada en 2D:** usuario prefiere carcasas independientes por imprimibilidad. Cada una conserva sus paredes exteriores; puede contener varios cajones con baldas completas y paredes interiores compartidas. Reservas/holguras efectivas por nivel pendientes. No descontar dos veces una pared.
5. **Bloqueos:** propuesta fija dimensión asignada del nodo en mm; confirmar si el usuario espera bloquear cota útil. Confirmar política al dividir/unificar una región con contenido/niveles descendientes.
6. **Jerarquía confirmada por §7:** compartimentos en planta X/Y; carcasas y cajones en frontal X/Z. El motor usa coordenadas locales 2D y el adaptador mapea ejes físicos. Se contemplan también huecos abiertos sin cajón.
7. **Tamaño y mínimos iniciales:** usar hueco medido editable, no retícula Modular; decidir valores de ejemplo y precisión numérica visible. No congelar mínimos estructurales sin requisitos físicos.
8. **Persistencia compartida del navegador:** un worktree aísla archivos Git, no localStorage si se usa el mismo origen. Las pruebas nuevas deben usar puerto/origen o contexto Playwright separado; no borrar proyectos del usuario. Vite fija actualmente puerto 5175.
9. **Compatibilidad:** migración actual convierte tipos desconocidos; desplegar el nuevo formato antes de actualizarla provocaría pérdida de significado. No convertir proyectos impresos ni alterar pasos/interfaces históricas.

## Registro y próximos pasos

- [x] Leer HANDOFF y reglas, inspeccionar estado/ramas/worktrees.
- [x] Crear y verificar worktree desde main; analizar fuentes existentes.
- [x] Guardar texto recibido y propuesta con mapa de reutilización, modelo, plan y tests.
- [x] Recibir especificación general v0.1.0 y archivar petición inicial.
- [ ] Aclarar unificación y candados con ejemplos; revisar decisiones con el usuario.
- [ ] Aprobar contrato del motor; comenzar paso 1 sólo después de esa revisión.
- [ ] Implementación y validación funcional del editor (no iniciadas).

Validación de esta iteración: sólo documentación, sin dependencias instaladas en el worktree nuevo. No se ejecutan `pnpm run check` ni tests de aplicación porque no cambia código ejecutable; se verifica diff y estado Git. No declarar funcionalidad validada.

### Contraste con la especificación v0.1.0

- Impresora opcional y sin cama asumida: no heredar automáticamente una cama predeterminada de Modular Drawers. Sin configuración, piezas futuras completas. Fabricación fuera de la fase 2D.
- Keys entre carcasas sobre contactos reales es requisito futuro. No asumir que llaves de partición longitudinal o milanos de retícula son directamente esa interfaz; estudiar la diferencia en fase 3D sin modificar el módulo existente.
- Profundidad común sin override; propiedades específicas y globales/overrides pertenecen al adaptador, no al árbol genérico.
- Bloqueos por eje son requisito explícito de §6.4. Pendiente aclarar exterior frente a útil; no se ha acordado eliminar la función.
- Unificar «cuando sea posible» no implica aprobar la limitación a hermanos. Explicar con ejemplo de cuatro regiones y mantener pendiente la decisión.
- Nombre especificado: Kallax Custom Designer. Carcasas independientes y planos quedan aclarados; todavía no está aprobada toda la arquitectura.
- Esta revisión sólo cambia documentación; implementación sin iniciar.
