# Bandejas modulares para Rise of Myths Cthulhu

## Objetivo y referencia

Reproducir la organización de la referencia del usuario con tokens troquelados originales: módulos extraíbles por familias, pilas identificables y acceso lateral amplio. Usar alojamientos circulares y rectángulos redondeados, sin exigir una silueta específica por ficha.

El JSON recibido contiene 27 grupos de tokens/monedas (166 unidades) y un grupo de cuatro diales de 120 × 65,5 × 7,2 mm. No contiene bandejas ni grupos de dados. Faltan los tokens irregulares y las medidas útiles del espacio reservado al conjunto. No modificar el JSON original ni completar medidas por inferencia fotográfica.

## Soporte actual de imanes

- Sólo Card Draw tiene parámetros `magnetHoleDiameter` y `magnetHoleDepth`, con valores predeterminados de 6 y 3 mm.
- `src/lib/models/cardTray.ts` resta cuatro cilindros horizontales desde las caras izquierda/derecha, próximos a las esquinas. Añade 0,1 mm al diámetro y a la profundidad nominales. Es una implementación local, no una interfaz modular común.
- Counter Tray no tiene alojamientos de imanes. No existe aún un sistema general que empareje conexiones entre bandejas.

## Propuesta a estudiar

- Conexiones opcionales por cara, desactivadas en piezas existentes. Configuración de conjunto compartida para que módulos vecinos coincidan, con selección de las conexiones activas por módulo.
- Definir diámetro/grosor real del imán, holgura diametral y profundidad adicional por separado. Los valores históricos de Card Draw no deben convertirse automáticamente en valores validados para tokens.
- Referenciar los centros a una misma altura desde el suelo exterior y a posiciones compartidas en el tramo de contacto. No basta con poner dos imanes junto a las esquinas de cada módulo: módulos de longitudes distintas pueden no alinearlos.
- Mostrar conexiones enfrentadas en preview y advertir si una cara queda sin pareja o si los módulos tienen alturas incompatibles. Mantener el proyecto funcional sin imanes.
- Preferir un alojamiento ciego accesible desde la cara lateral, para pegar el imán después de imprimir. No requiere pausar la impresión. Embebido durante impresión sería otro modo futuro.
- Conservar respaldo, suelo y material alrededor del alojamiento. Las paredes actuales de Counter Tray son de 2 mm por defecto: un imán de 3 mm de grosor no cabe conservando respaldo sin añadir material. Resolver con un refuerzo local visible o un aumento explícito de envolvente; nunca invadir el hueco útil ni cambiar el tamaño silenciosamente.
- Detectar interferencias con pilas, canales de dedos, esquinas redondeadas y conexiones vecinas. Si no queda material suficiente, rechazar la conexión y mostrar el motivo.
- Identificar las parejas y su polaridad durante montaje. La geometría no detecta una polaridad física invertida; valorar una plantilla de montaje.

## Mecánica y fabricación

Los imanes mantienen módulos juntos en la mesa; no asumir que permiten levantar el conjunto cargado. Las monedas metálicas pueden interactuar con ellos: comprobar distancia al contenido y comportamiento real antes de adoptar el sistema.

Suelo abajo implica alojamientos horizontales: revisar techo del hueco, puentes y acabado sin soportes. Comparar hueco circular con techo adaptado a impresión si el laminado lo exige, conservando el asiento del imán. Sin un perfil concreto, los espesores de respaldo y holguras siguen siendo márgenes por definir y probar.

## Iteración propuesta

1. Completar inventario y medidas del espacio útil; repartir módulos por uso durante la partida.
2. Elegir tamaño de imán y diseñar dos muestras enfrentadas con el mismo suelo, pared y orientación previstos para las bandejas.
3. Comprobar laminado, inserción, pegado, alineación, polaridad y proximidad a las monedas. Validar unión y separación con carga.
4. Integrar controles en Manufacturing y aplicar a los módulos seleccionados sólo tras validar la muestra. Preview y export deben compartir geometría y coordenadas.

Estado: estudio, sin geometría nueva de imanes ni validación física. La forma redondeada de tokens se publica por separado en v1.2.54.
