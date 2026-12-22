# Snap Card Box

En Insert → Add loose tray, Snap Card Box crea una variante de Card Storage sin divisores ni inclinación. El formato, funda y grosor son los del proyecto. Se dimensiona por cantidad o largo exterior. La altura máxima rechaza conjuntos demasiado altos. El modelo independiente [snapCardBox.ts](../../src/lib/models/snapCardBox.ts) recibe medidas exteriores y opciones en mm, sin depender de Project ni Layer. Devuelve Base y Lid con poses de montaje e impresión y, opcionalmente, texto de 0,36 mm en bicolor o 0,20 mm grabado. La cara escrita apoya en cama. Un 3MF con inlay agrupa letras y tapa. En STL seleccionar Engraved para conservar la inscripción, ya que el inlay enrasado se fusiona en una cara lisa.

El usuario confirmó las dimensiones y el funcionamiento del cierre en una caja impresa. Se retira la marca experimental. Quedan por comprobar el color a dos capas, la retención del imán y la fatiga del cierre.

## Proceso 3MF

Al exportar una caja sola o sus piezas desde Export parts, InsertForge Snap Card Box v0.1 parte de Extra Draft y separa base y tapa en placas de referencia de 256 × 256 mm. Los proyectos mixtos conservan su exportación genérica. Abrir como proyecto en Bambu Studio, comprobar cama, impresora y filamentos. El texto enrasado ocupa dos capas, la primera de 0,20 mm a 30 mm/s y ancho 0,42 mm y la segunda de 0,16 mm. Ambas piezas usan 0,16 mm, dos paredes Arachne, cinco capas superiores e inferiores con mínimo 0,9 mm, 15 % rectilíneo, pared exterior a 80 mm/s, sin soportes ni brim.

Laminado inicial con una sola capa de texto de Screaming Antelope, 78 cartas de 59 × 91 mm con Premium, Cinzel Black bicolor, X1C de 0,4 mm con PLA Matte y Basic en Bambu Studio 2.6.1.55. Estimaciones totales de ambas placas para la misma malla, incluyendo preparación.

| Variante | Tiempo | Material |
|---|---:|---:|
| Ajustes KDM adaptados, tapa 0,16 | 2 h 20 min 53 s | 87,01 g |
| Ensayo base 0,24 y tapa 0,16 | 2 h 15 min 18 s | 81,74 g |
| Ensayo base 0,24 y tapa 0,20 | 2 h 02 min 48 s | 80,36 g |
| v0.1 elegido, ambas a 0,16 | 3 h 09 min 04 s | 89,15 g |
| 8 %, tres capas superiores y exterior a 160 mm/s | 1 h 51 min 20 s | 76,28 g |

Se prioriza el acabado. En la muestra, la transición del resalte en el G-code pasa de un salto lateral de 0,48 mm a 0,26 mm entre los dos primeros trazados del saliente. Relleno rectilíneo tras observar errores ZFiller con el giroide al 15 %. Pendiente probar acabado, legibilidad de trazos finos, resistencia del cierre, agarre del imán y adhesión en la cama real. El laminado no valida estas propiedades.

## Referencia y adaptación

Medidas del archivo privado KDM Organiser V4 AMS - Stash corregido.3mf, sin incorporar sus mallas. Hay varias familias. Por ejemplo, White Lion usa paredes de 2 mm y botones en los lados largos. Se tomó Stash (objetos 148 y 146) con dos mitades de 99 × 55 × 36, solape 6 y altura cerrada 66. Hueco de sección 93 × 49, paredes 3, suelo 2, labio 1, esquinas exteriores R2, dos resaltes R0,75 en los extremos y ranuras R1. Se aproximan los extremos de los resaltes y los arcos de agarre. No se garantiza intercambio con las piezas originales.

El alojamiento central interior de Stash tiene 24 lados, Ø10,1 entre vértices (aprox. 10,014 entre caras), profundidad 1 y techo 2. Para un imán Ø10 × 2, el modo Stash reserva el milímetro que sobresale. Por defecto se aloja completo con techo 3. Queda 1 mm de respaldo, 0,8 bajo el grabado o 0,64 de material base más 0,36 de texto en la incrustación. Sin imán, techo 2. No hay imán en la base. El cierre es mecánico. Holgura de montaje de ensayo 0,2 por lado y sobre el labio, editable de 0 a 0,4. Con 0,2 los resaltes requieren flexión nominal de 0,55 por lado al insertar. El diámetro se puede calibrar de 9,8 a 10,4.

Comprobar en laminador la primera capa, trazos, voladizos de resaltes y ranuras y continuidad del labio. Validar fuerza de apertura, fatiga y retención del imán en una muestra antes de repetir. No hay perfil de impresión ni ajuste a presión validados. Cinzel Black es la alternativa predeterminada para cajas nuevas. La fuente original del 3MF no está identificada. Las cinco fuentes de contorno se prueban con varias cadenas. Classic queda fuera de esta variante por aristas abiertas observadas en la prueba de exportación.
