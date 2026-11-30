# Procesos de impresión en 3MF con placas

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
