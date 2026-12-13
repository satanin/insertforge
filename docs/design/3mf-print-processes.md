# Procesos de impresión en 3MF con placas

## Custom Designer — perfiles independientes, 2026-12-08

Por autorización del usuario, Custom Designer usa `src/lib/data/bambuKallaxCustomProcesses.json`: **Insertforge Kallax Custom Designer v0.1**, snapshot inicial de Shell v0.1, y **Insertforge Kallax Custom Designer Drawer v0.1**, snapshot inicial de Drawer v0.1. Todos los valores iniciales coinciden con los perfiles del módulo anterior; se podrán ajustar por separado sin cambiar los exports Shelf Storage. El campo `basedOn` documenta el origen, sin herencia en runtime.

Proyectos mixtos Custom usan su perfil base como proceso global y aplican settings de shell/cajón por objeto. Las Keys usan el proceso de su pieza de origen. Archivos homogéneos de cajones muestran la variante Drawer. Se conservan impresora/filamento neutros, límite de brim y herencia oficial Extra Draft. Pendiente laminado e impresión del usuario; no extrapolar las estimaciones del módulo anterior a estas geometrías.

## Perfil de shells y cajones, 2026-12-06

**Referencia vigente confirmada por el usuario:** tras seleccionar Bambu PLA Matte para X1C0,4, el tercer archivo conserva Shellv0.1, Rectilinear y caudal22mm³/s. El usuario informa **6h28 y358,65g**. Esta cifra sustituye las estimaciones previas para su shell. Impresión, encaje y resistencia pendientes; no extrapolar al cajón ni a otros módulos.

**Referencia aportada por el usuario:** su shell abierta y laminada en Bambu Studio indica8h22 totales (8h14 de impresión,7m22 de preparación) y314,79g. Las cifras locales6h15/331,81g no representan ese archivo y no deben comunicarse como su resultado esperado. Hace falta comparar geometría y configuración efectiva del proyecto guardado en Studio; los avisos de importación impiden asumir que el proceso se aplicó íntegramente.

Inspección del archivo guardado con errores: el proceso conserva0,28mm,2 paredes,2+2capas,5% y200mm/s, pero usa Generic PLA con caudal máximo12mm³/s, densidad1,24g/cm³ y tiempo de enfriamiento8s; la comparación previa usaba Bambu PLA Matte22mm³/s,1,32g/cm³ y4s. Además cambian las secciones:113,62×85,3×189,92mm frente111,95×82,6×189,93mm. El relleno quedó Cubic. El caudal limita la velocidad efectiva y la densidad influye en el peso estimado: no es una comparación de procesos controlada. Para la siguiente prueba seleccionar Bambu PLA Matte de X1C0,4 sobre el export corregido, sin elevar manualmente el caudal para perseguir un tiempo objetivo.

Revisión de compatibilidad tras apertura en la GUI: el relleno Rectilinear se serializa como `zig-zag` en `sparse_infill_pattern`. `rectilinear` pertenece a otros campos y Bambu lo sustituía por Cubic. Las estimaciones anteriores deben repetirse con el código corregido. El preset incrustado necesita `inherits` apuntando a `0.28mm Extra Draft @BBL X1C`; se repite esa referencia en `inherits_group[0]`. Nombres de objetos y placas exportados sin caracteres prohibidos por Studio (por ejemplo, `section 1-2`), sin cambiar nombres guardados del proyecto. Pendiente confirmar apertura en la GUI del usuario.

El usuario pide separar shells/cajones y empezar las pruebas priorizando velocidad y ahorro de material. Los procesos se definen en `src/lib/data/bambuKallaxProcesses.json`, con versión independiente de la app. Ambos parten de Extra Draft0,28 y están pendientes de validación impresa.

| Ajuste | Insertforge Kallax Shell v0.1 | Insertforge Kallax Drawer v0.1 |
| --- | --- | --- |
| Paredes |2|2|
| Capas superiores/inferiores |2/2|3/3|
| Relleno |5% rectilíneo|5% rectilíneo|
| Exterior/interior |200/200mm/s|200/250mm/s|
| Superficie superior |200mm/s|150mm/s|
| Primera capa |50mm/s|50mm/s|
| Soportes |Desactivados|De árbol automáticos, sólo desde la cama|

Se conservan más capas en el suelo del cajón que en la shell. Esta base de ensayo requiere comprobar cierre de superficies, unión entre capas, ajuste de llaves y carga.

Los juegos completos incluyen las llaves con el proceso de su pieza. Los exports individuales y por secciones también incluyen configuración y placas. Un archivo con un único tipo usa su perfil global y su nombre. Los proyectos mixtos usan base global Extra Draft y aplican los valores de Shell/Drawer como ajustes por objeto, incluidas las llaves de cada placa. Los accesorios independientes conservan Extra Draft. El brim automático de5mm se limita al margen de cama menos0,2mm; un brim explícito conserva prioridad dentro de ese límite.

Se trasladan únicamente parámetros de proceso, conservando el contenedor neutro de impresora/filamento. Elegir X1C0,4 y Bambu PLA Matte al abrir en Bambu Studio. La prueba física del perfil y de la nueva entrada de guía sigue pendiente.

La decisión de noviembre documentada a continuación queda como antecedente. La nueva excepción autoriza el perfil de shells/cajones, sin selector de proceso.

Verificación local2026-12-06 con Bambu Studio2.6.1.55: el programa carga el proceso con el nombre/valores esperados. Comparación offline de una shell de referencia380mm y8llaves sobre geometría/colocación idénticas (hash del modelo3MF coincidente), usando máquina X1C0,4 y Bambu PLA Matte oficiales del paquete instalado. Se reutilizó la disposición de la placa aportada por el usuario para respetar la zona frontal excluida de X1C; la colocación automática pegada al borde no sirve como referencia de laminado con ese perfil de máquina.

| Proceso | Tiempo estimado total | Material |
| --- | --- | --- |
| Extra Draft base |7h28m15s|381,18g|
| Insertorge Shell v0.1 |9h10m11s|477,29g|
| Insertforge Kallax Shell v0.1 rápido |6h15m03s|331,81g|

Estimaciones del mismo modelo de referencia. El CLI generó G-code completo para ambos; la comprobación adicional de reexportar el archivo ya laminado falló después de generar el G-code del perfil nuevo. No se usó ese reexport como entregable. Artefactos temporales en `/tmp/insertforge-shell-profile-check`. La revisión impresa sigue pendiente.

Comparación adicional de un cajón Keys only de referencia380mm con sus llaves, misma geometría y auto-colocación de Bambu Studio: propuesta compartida anterior3h16m29s/195,42g; Drawer v0.1 rápido2h51m19s/179,88g. Máquina X1C0,4 y Bambu PLA Matte oficiales. Son estimaciones de ese cajón, no una medición de resistencia ni una garantía para otras configuraciones.

Los archivos de placas conservan `model_settings.config` y una configuración de proyecto válida. Eliminar esta última hace que Bambu Studio pueda tratar el archivo como geometría y perder su asignación de placas. No reducir el archivo a una configuración parcial rellenada silenciosamente con defaults.

Decisión del usuario2026-11-29: ocultar opciones de proceso y dejar una única base Bambu0,28 Extra Draft para reducir tiempo de impresión. El usuario ajusta impresora, filamento y proceso en su laminador. `bambuPlateConfiguration` usa siempre Extra Draft, también en accesorios. `Project.shelfExportProcess` y `manufacturing.bambuProcess` antiguos se conservan por compatibilidad, pero no afectan al proceso exportado. La comparación inferior documenta ambos perfiles; no son opciones disponibles en la interfaz.

Los valores provienen de los perfiles oficiales `0.20mm Standard @BBL X1C` y `0.28mm Extra Draft @BBL X1C`, variante Direct Drive Standard/boquilla0,4. Snapshot de Bambu Studio2.6.1.55 en `src/lib/data/bambu3mfProcesses.json`, generado con:

```sh
python scripts/snapshot-bambu-processes.py /ruta/a/perfiles/oficiales/BBL/process
```

Fuente: https://github.com/bambulab/BambuStudio/tree/master/resources/profiles/BBL/process

El proceso externo se identifica como `InsertForge · Bambu …`, sin hacerse pasar por un preset instalado. No se importan los perfiles personales del usuario ni se cambian límites de movimiento, macros de máquina, filamento o volumen configurado. El usuario sigue seleccionando su impresora y filamento reales en Bambu Studio. Ambos procesos llevan dos paredes y15% de relleno grid oficiales;5% giroide no se fuerza como ajuste general.

## Verificación del cambio, 2026-11-29

Los exports de accesorios KALLAX (juegos laterales, superiores, inferiores y descargas individuales de remate/llave) fuerzan brim exterior de4 mm con separación0,1 mm. Si el margen configurado es menor, se limita a margen−0,2 mm (mínimo0) para no invadir el borde de cama. La separación existente entre cuerpos es6 mm: los brims vecinos pueden unirse y se retiran tras imprimir. No se cambian geometría, encajes ni proceso del resto del proyecto; se puede modificar/desactivar en Bambu Studio, Others → Bed adhesion. Pendiente prueba física de deformación.

Placa idéntica de cuatro apoyos inferioresV2 y llave (cinco cuerpos), X1 Carbon0,4 y mismo filamento. Se aplicaron únicamente los mismos ajustes de máquina/filamento a las tres copias temporales; cada una conservó su proceso propio. Geometría de los tres archivos comparada mediante hash de recursos de malla: idéntica. Laminado offline mediante CLI de Bambu Studio2.6.1.55, sin alterar sesión ni presets del usuario.

| Proceso | Capa | Pared exterior/interior | Aceleración de proceso | Estimación total | Material |
| --- | --- | --- | --- | --- | --- |
| Genérico anterior |0,20 mm|60/60 mm/s|500 mm/s²|7h39m19s|81,61g|
| Bambu Standard |0,20 mm|200/300 mm/s|10000 mm/s²|2h26m56s|79,64g|
| Bambu Extra Draft |0,28 mm|200/200 mm/s|10000 mm/s²|2h09m47s|78,31g|

Son estimaciones de esa placa, no garantías para otras geometrías ni mediciones de impresión física. Los cambios de relleno/formato de pared propios del preset también forman parte de la comparación. Artefactos y G-code en `/tmp/insertforge-process-comparison` durante esta sesión.
