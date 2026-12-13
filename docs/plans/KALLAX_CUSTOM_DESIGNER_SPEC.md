# Kallax Custom Designer — Especificación funcional y técnica

**Versión:** 0.1.0

**Estado:** Inicio del desarrollo
**Rama:** feature/kallax-custom-designer

## 1. Objetivo del proyecto

Desarrollar un nuevo módulo de la aplicación llamado **Kallax Custom Designer**, independiente del módulo existente Kallax Storage.

El objetivo es permitir al usuario diseñar sistemas de almacenamiento personalizados para un hueco de una estantería IKEA Kallax, utilizando diferentes distribuciones de carcasas, cajones y compartimentos interiores.

Mientras que Kallax Storage está principalmente orientado al almacenamiento de cartas de juegos de mesa, Kallax Custom Designer debe permitir crear soluciones de almacenamiento de propósito general.

Algunos ejemplos de uso son:

- Componentes de juegos de mesa.
- Miniaturas.
- Cartas.
- Dados.
- Fichas y monedas.
- Juegos de pequeño tamaño.
- Accesorios.
- Material de modelismo.
- Otros objetos de diferentes dimensiones.

El usuario podrá diseñar distribuciones asimétricas, con cajones de diferentes anchuras y alturas, aprovechando el espacio disponible de la Kallax.

## 2. Entorno de desarrollo y estrategia Git

Esta funcionalidad requerirá varias iteraciones antes de estar preparada para producción. Por este motivo, todo el desarrollo se realizará en un worktree independiente.

### Instrucciones iniciales

Antes de modificar ningún fichero:

1. Identificar la raíz del repositorio.
2. Comprobar el estado actual de Git.
3. Identificar la rama estable que debe utilizarse como base.
4. Revisar los worktrees y ramas existentes.
5. Crear un nuevo worktree con la rama `feature/kallax-custom-designer`.
6. Utilizar preferiblemente `kallax-custom-designer` como nombre del directorio del worktree, respetando las convenciones existentes del proyecto.
7. Si la rama o el worktree ya existen, comprobar su estado antes de realizar ninguna operación.
8. No modificar los archivos ni los cambios pendientes del worktree original.

### Restricciones

- Todo el desarrollo de esta funcionalidad debe realizarse en el nuevo worktree.
- No interferir con el desarrollo de otras funcionalidades.
- No interferir con posibles correcciones de bugs.
- No realizar merges a la rama principal sin autorización.
- No realizar despliegues a producción.
- Realizar commits pequeños, coherentes e incrementales.
- Mantener actualizada esta especificación conforme se acuerden nuevas decisiones.

## 3. Principios generales de desarrollo

- Reutilizar al máximo las funcionalidades existentes de Kallax Storage.
- Evitar duplicar lógica, componentes o generadores.
- No introducir regresiones en los módulos existentes.
- Mantener desacoplada la interfaz de configuración de la generación de geometría 3D.
- Crear componentes reutilizables.
- Respetar la arquitectura, tecnologías y convenciones actuales del proyecto.
- Implementar pruebas para la lógica de negocio.
- Desarrollar la funcionalidad de manera incremental.
- No implementar funcionalidades de fases posteriores sin haber completado y validado las anteriores.

Antes de tomar decisiones sobre la arquitectura concreta, analizar el código existente.

## 4. Referencias de diseño

La principal referencia para el editor visual es:

https://bento3d.design/tray

Nos interesa especialmente su forma de configurar espacios mediante divisiones horizontales y verticales, permitiendo subdividir independientemente las diferentes regiones.

El resultado físico deseado es un módulo que ocupe un hueco de una Kallax y que contenga cajones de diferentes tamaños, anchuras y alturas, organizados de forma personalizada.

No debemos estar limitados a una cuadrícula uniforme.

Debe ser posible crear, por ejemplo:

- Una columna ancha y otra estrecha.
- Tres cajones de diferentes alturas en una columna.
- Dos cajones en la columna contigua.
- Un cajón que ocupe todo el ancho de la parte inferior.
- Varios cajones pequeños dentro de una misma carcasa.
- Diferentes compartimentos dentro de cada cajón.

La referencia de Bento3D debe servir como inspiración para la experiencia de usuario, no como una obligación de replicar exactamente su interfaz.

## 5. Modelo funcional

El sistema tendrá cuatro niveles jerárquicos.

### Nivel 1: Kallax

Representa el espacio disponible dentro de un hueco de la estantería.

Contiene:

- Dimensiones exteriores.
- Profundidad.
- Configuración global.
- Distribución de carcasas.
- Configuración opcional de impresión.

Las dimensiones y restricciones deben reutilizar las existentes en Kallax Storage.

No introducir valores de dimensiones diferentes sin analizar previamente cómo se gestionan en el módulo existente.

### Nivel 2: Carcasas

Las carcasas son estructuras independientes que pueden contener uno o varios cajones.

El usuario podrá distribuir diferentes carcasas dentro del hueco disponible de la Kallax.

Cada carcasa tendrá:

- Anchura.
- Altura.
- Profundidad común.
- Grosor de paredes.
- Configuración de pared trasera.
- Distribución interior de cajones.
- Configuración de las uniones con las carcasas contiguas.

Las carcasas independientes se unirán mediante Keys.

### Nivel 3: Cajones

Cada carcasa podrá contener uno o varios cajones de diferentes dimensiones.

Los cajones descansarán sobre baldas completas.

Cuando existan varios cajones dentro de una carcasa, se generarán las baldas y paredes verticales necesarias para separarlos.

Cada cajón podrá tener su propia configuración y distribución interior.

### Nivel 4: Compartimentos

Cada cajón podrá subdividirse en diferentes compartimentos para almacenar objetos.

La distribución de estos compartimentos utilizará el mismo sistema de edición de divisiones horizontales y verticales.

Los compartimentos podrán tener diferentes tamaños y propiedades individuales.

### Ejemplo de jerarquía

- Kallax
  - Carcasa A
    - Cajón A1
      - Compartimento 1
      - Compartimento 2
    - Cajón A2
    - Cajón A3
  - Carcasa B
    - Cajón B1
    - Cajón B2
  - Carcasa C
    - Cajón C1
      - Compartimento 1
      - Compartimento 2
      - Compartimento 3

## 6. Editor visual 2D reutilizable

Esta es la primera fase del desarrollo y la prioridad actual.

El editor debe permitir configurar distribuciones rectangulares mediante divisiones horizontales y verticales recursivas.

Debe ser un componente genérico, independiente de Kallax Custom Designer y de la generación de modelos 3D.

En el futuro podría reutilizarse para otros configuradores, como bandejas, insertos para juegos de mesa o cajas personalizadas.

### 6.1. Operaciones básicas

El editor comienza con una única región rectangular que representa todo el espacio disponible.

El usuario debe poder:

- Seleccionar una región.
- Dividirla verticalmente.
- Dividirla horizontalmente.
- Subdividir cualquiera de las regiones resultantes.
- Modificar las dimensiones de las regiones.
- Eliminar divisiones.
- Unificar regiones cuando sea posible.
- Deshacer operaciones.
- Rehacer operaciones.

Las nuevas divisiones se crearán inicialmente al 50%.

Posteriormente podrán modificarse mediante el arrastre de separadores o introduciendo dimensiones exactas.

### 6.2. Divisiones recursivas

No utilizar una cuadrícula tradicional de filas y columnas como único modelo de distribución.

Cada región debe poder dividirse independientemente de las demás.

Por ejemplo:

- Dividir el espacio principal verticalmente en dos regiones.
- Dividir la región izquierda horizontalmente en tres regiones.
- Dividir la región derecha horizontalmente en dos regiones.
- Subdividir una de las regiones inferiores verticalmente.

Las divisiones no deben afectar a regiones ajenas a la rama de distribución correspondiente, salvo cuando sea necesario resolver restricciones de dimensiones.

### 6.3. Modificación de dimensiones

El usuario podrá modificar las dimensiones mediante:

- Arrastre de separadores con el ratón.
- Introducción de valores exactos en milímetros.

La interfaz debe actualizarse inmediatamente al modificar una dimensión.

Debe mantenerse la coherencia entre las dimensiones de todas las regiones.

El espacio total ocupado nunca podrá superar el espacio disponible.

### 6.4. Bloqueo de dimensiones

El usuario podrá bloquear independientemente la anchura y la altura de una región.

Una dimensión bloqueada no podrá modificarse indirectamente al mover otro separador.

Cuando una operación sea incompatible con las dimensiones bloqueadas:

- Limitar el movimiento al rango válido, o
- Rechazar la operación mostrando una explicación.

No modificar silenciosamente una dimensión bloqueada.

### 6.5. Validaciones

El editor deberá validar:

- Dimensiones mínimas.
- Dimensiones positivas.
- Grosor de paredes y separadores.
- Espacio disponible.
- Tolerancias aplicables.
- Restricciones heredadas de regiones superiores.
- Compatibilidad con dimensiones bloqueadas.
- Ausencia de solapamientos.

No deben generarse regiones con dimensiones inválidas.

Los errores deben mostrarse de manera comprensible para el usuario.

### 6.6. Visualización

El editor debe mostrar:

- Límites exteriores.
- Regiones disponibles.
- Separadores.
- Región seleccionada.
- Dimensiones en milímetros.
- Dimensiones exteriores.
- Dimensiones útiles cuando sean aplicables.
- Indicadores de dimensiones bloqueadas.
- Indicadores de errores o restricciones.

Las dimensiones representadas deben corresponderse con los cálculos reales, incluyendo los grosores de paredes y separadores.

### 6.7. Historial

Implementar un sistema de Undo y Redo.

Las operaciones que modifican una distribución deben poder deshacerse.

Debe estudiarse cómo gestionar el arrastre de un separador para evitar generar una entrada en el historial por cada pequeño movimiento del ratón.

Una operación completa de arrastre debería tratarse como una única acción del historial.

### 6.8. Modelo de datos

Considerar inicialmente un árbol binario de divisiones.

Cada nodo podrá representar:

- Una región final.
- Una división horizontal.
- Una división vertical.

Una división tendrá dos nodos hijos.

El modelo podrá almacenar:

- Identificador estable.
- Orientación de la división.
- Posición de la división.
- Dimensiones.
- Restricciones.
- Dimensiones bloqueadas.
- Propiedades específicas de la región.

El árbol binario es una propuesta inicial, no una obligación técnica.

Antes de adoptarlo, evaluar:

- Facilidad de modificación.
- Serialización.
- Agrupación y reorganización de carcasas.
- Bloqueo de dimensiones.
- Eliminación de divisiones.
- Posibilidad de representar distribuciones más complejas.
- Limitaciones ante distribuciones rectangulares que no puedan construirse mediante divisiones recursivas.

La representación persistente debe ser independiente de la tecnología utilizada para dibujar el editor.

## 7. Reutilización del editor

El mismo componente de edición de distribuciones se utilizará en tres contextos.

### Editor de carcasas

Vista frontal de la Kallax.

Ejes X y Z.

Las regiones representan carcasas independientes.

Las carcasas pueden tener diferentes anchuras y alturas.

Cada carcasa tendrá su propia distribución interior de cajones.

### Editor de cajones

Vista frontal de una carcasa.

Ejes X y Z.

Las regiones representan cajones o huecos abiertos.

Los separadores representan baldas completas o paredes verticales de la carcasa.

### Editor de compartimentos

Vista superior de un cajón.

Ejes X e Y.

Las regiones representan compartimentos.

Los separadores representan divisores interiores.

Las propiedades particulares de cada contexto no deben introducirse directamente en la lógica genérica del editor.

## 8. Diseño de la interfaz

La interfaz estará inspirada en Bento3D y deberá respetar el estilo visual existente de la aplicación.

Se propone una distribución con:

### Área principal

- Editor visual 2D.
- Visualización de las regiones.
- Selección de elementos.
- Separadores interactivos.
- Dimensiones.
- Controles de división horizontal y vertical.
- Undo y Redo.

### Panel de propiedades

Mostrará las propiedades del elemento seleccionado.

Dependiendo del nivel de edición:

- Propiedades globales.
- Propiedades de una carcasa.
- Propiedades de un cajón.
- Propiedades de un compartimento.
- Propiedades de un divisor.

### Navegación jerárquica

El usuario debe poder navegar entre los diferentes niveles de configuración.

Ejemplo:

Kallax > Carcasa 1 > Cajón 2 > Compartimentos

Debe ser sencillo regresar a un nivel superior sin perder la configuración realizada.

Evaluar la posibilidad de disponer de una pequeña vista general de la distribución mientras se editan los niveles inferiores.

### Flujo general propuesto

1. Size: configuración de dimensiones y valores globales.
2. Layout: configuración visual de carcasas, cajones y compartimentos.
3. Preview: visualización 3D.
4. Export: exportación de las piezas.

La organización definitiva de la interfaz debe adaptarse a los patrones existentes de la aplicación.

## 9. Configuración global

El usuario dispondrá de valores globales aplicables a todas las carcasas y cajones.

Entre ellos:

- Dimensiones exteriores de la Kallax.
- Profundidad común.
- Grosor de paredes de carcasas.
- Grosor de baldas.
- Grosor de paredes de cajones.
- Grosor de bases de cajones.
- Grosor de divisores.
- Tolerancias.
- Configuración de pared trasera.
- Configuración de frontales.
- Dimensiones opcionales de impresión.

Los valores globales deben poder sobrescribirse individualmente cuando sea aplicable.

El usuario debe poder identificar fácilmente si una propiedad:

- Utiliza el valor global.
- Tiene un valor personalizado.

También debe poder restaurar el valor global.

La profundidad será común para todos los módulos y no podrá sobrescribirse individualmente.

## 10. Carcasas

### 10.1. Estructura

El sistema debe permitir combinar:

- Carcasas independientes con un único cajón.
- Carcasas compartidas por varios cajones.

El usuario podrá decidir cómo agrupar los cajones.

Esto permitirá reducir el número de paredes duplicadas, ahorrar filamento y simplificar determinados montajes.

Los cajones descansarán sobre baldas completas, priorizando la robustez de la estructura.

### 10.2. Pared trasera

La pared trasera será configurable por el usuario.

Opciones:

- Pared trasera completa.
- Carcasa abierta.
- Carcasa abierta con topes traseros.

La opción con topes debe impedir que los cajones se introduzcan más de lo necesario sin requerir una pared trasera completa.

### 10.3. Unión entre carcasas

Las carcasas independientes se conectarán mediante Keys.

Reutilizar, siempre que sea posible, el sistema existente de Kallax Storage.

Las uniones deben evitar que una carcasa se desplace al extraer su cajón.

Debe tenerse en cuenta que una carcasa grande puede estar en contacto con varias carcasas pequeñas.

Las posiciones de las Keys deberán calcularse utilizando las superficies de contacto reales.

### 10.4. Huecos abiertos

Se contempla permitir que determinados espacios de una carcasa permanezcan abiertos, sin generar un cajón.

### 10.5. Montaje

- Evitar tornillos siempre que sea posible.
- Permitir pegamento cuando sea necesario.
- Considerar tornillos únicamente si son imprescindibles para garantizar la resistencia estructural.

## 11. Cajones

### 11.1. Dimensiones

Las dimensiones del cajón se calcularán a partir de:

- Dimensiones disponibles dentro de la carcasa.
- Grosor de paredes.
- Grosor de baldas.
- Tolerancias.
- Configuración del frontal.
- Configuración de la pared trasera.

Todos los cajones utilizarán una profundidad común, ajustando sus dimensiones físicas cuando sea necesario por razones de tolerancia o construcción.

### 11.2. Propiedades configurables

- Grosor de paredes.
- Grosor de base.
- Tolerancias.
- Distribución interior.
- Tipo de frontal.
- Tipo de tirador.
- Posición del frontal.
- Dimensiones bloqueadas.

Los valores individuales podrán sobrescribir los valores globales cuando corresponda.

### 11.3. Frontales

El frontal podrá estar:

- Enrasado con la carcasa.
- Superpuesto a la carcasa.

Se contempla la posibilidad de generar un frontal independiente e intercambiable.

El sistema de unión del frontal independiente será mediante encaje a presión.

Esto permitirá imprimir el frontal independientemente del cuerpo del cajón y utilizar diferentes materiales o colores.

### 11.4. Tiradores

Se contemplan inicialmente:

- Tirador integrado.
- Hueco para introducir los dedos.

El diseño concreto de los tiradores se definirá en la fase correspondiente.

## 12. Compartimentos interiores

Cada cajón podrá tener una distribución personalizada de compartimentos.

### 12.1. Divisores

Se permitirán dos tipos de divisores:

**Divisores fijos**

- Impresos junto al cajón.
- Forman parte de su estructura.
- Pueden aprovecharse para dividir piezas grandes mediante colas de milano.

**Divisores extraíbles**

- Impresos como piezas independientes.
- Se introducen mediante ranuras.
- Permiten modificar la distribución física del cajón posteriormente.

El usuario podrá seleccionar el tipo de divisor.

### 12.2. Altura de divisores

La altura de los divisores será configurable.

No es obligatorio que los divisores alcancen la altura completa del cajón.

Se deberán validar sus dimensiones respecto a la altura útil disponible.

### 12.3. Extracción de componentes pequeños

La geometría interior será configurable individualmente por compartimento.

Se contemplan inicialmente:

- Base plana.
- Esquinas interiores redondeadas.
- Geometría tipo scoop o rampa curva.

El objetivo de las geometrías redondeadas y scoop es facilitar la extracción de monedas, fichas, dados y otros objetos pequeños.

## 13. Impresión 3D y división de piezas

Reutilizar al máximo el sistema existente de Kallax Storage.

### 13.1. Configuración de impresora

La configuración de las dimensiones de impresión será completamente opcional.

No asumir que el usuario dispone de una impresora concreta.

Si el usuario no configura las dimensiones de impresión:

- Generar todas las piezas completas.
- No realizar divisiones automáticas.
- No aplicar restricciones basadas en un modelo de impresora predeterminado.

Si el usuario configura las dimensiones:

- Comprobar si cada pieza cabe en el volumen disponible.
- Mantener completas las piezas que puedan imprimirse sin dividir.
- Dividir automáticamente aquellas que excedan las dimensiones permitidas.

Debe reutilizarse el comportamiento actual de Kallax Storage respecto a las dimensiones de impresión y la orientación de piezas.

### 13.2. Cajones sin divisores

Cuando un cajón sin divisores exceda las dimensiones de impresión, utilizar Keys para conectar las diferentes piezas.

### 13.3. Cajones con divisores fijos

Cuando un cajón contenga divisores fijos y necesite dividirse:

- Aprovechar la posición de los divisores siempre que sea viable.
- Utilizar colas de milano siguiendo el sistema existente de Kallax Storage.
- Utilizar Keys como alternativa cuando no exista una división adecuada.

No asumir que cualquier divisor permite realizar una unión estructuralmente válida.

### 13.4. Carcasas

Las carcasas también deberán poder dividirse automáticamente cuando excedan las dimensiones de impresión.

El sistema concreto de división de carcasas deberá estudiarse durante la fase de generación 3D.

Priorizar:

- Resistencia.
- Facilidad de impresión.
- Facilidad de montaje.
- Reutilización de los sistemas de unión existentes.
- Reducción de piezas innecesarias.
- Evitar tornillos.

### 13.5. Validaciones de impresión

Tener en cuenta:

- Dimensiones de impresión disponibles.
- Orientaciones posibles.
- Grosor de paredes.
- Tolerancias.
- Posición de divisores.
- Resistencia de las uniones.
- Espacio requerido por Keys y colas de milano.

## 14. Persistencia

El usuario podrá:

- Guardar diseños dentro de la aplicación.
- Recuperar diseños existentes.
- Exportar diseños mediante JSON.
- Importar diseños mediante JSON.

La persistencia debe reutilizar los mecanismos existentes de la aplicación cuando sea posible.

El esquema de configuración debe estar versionado para permitir futuras migraciones.

Debe almacenarse toda la información necesaria para recuperar el diseño sin pérdida de configuración.

Entre otros datos:

- Dimensiones globales.
- Distribución de carcasas.
- Distribución de cajones.
- Distribución de compartimentos.
- Propiedades individuales.
- Dimensiones bloqueadas.
- Configuración de impresión.
- Configuración de divisores.
- Configuración de frontales.

No utilizar el estado visual del editor como única fuente de información persistente.

Validar los datos importados antes de utilizarlos.

## 15. Previsualización 3D

En fases posteriores, el usuario podrá visualizar:

- El conjunto completo.
- Las diferentes carcasas.
- Los cajones individualmente.
- Los compartimentos.
- Las piezas generadas para impresión.
- Las uniones.
- Una vista explosionada del conjunto, si resulta viable.

La generación 3D deberá consumir el modelo de configuración producido por el editor 2D.

El editor 2D no debe depender del generador 3D para funcionar.

Modificar la distribución no debería requerir regenerar continuamente toda la geometría 3D.

## 16. Exportación

Reutilizar las funcionalidades existentes de exportación de la aplicación.

El usuario deberá poder identificar y exportar las piezas necesarias para imprimir su diseño:

- Carcasas.
- Cajones.
- Frontales independientes.
- Divisores extraíbles.
- Keys.
- Otras piezas de unión.

Los formatos de exportación serán los soportados por la aplicación, incluyendo STL y 3MF cuando estén disponibles.

## 17. Funcionalidades fuera del alcance inicial

Dejar para fases posteriores:

- Subida de ilustraciones decorativas.
- Generación de frontales con imágenes.
- Generación de plantillas PDF para decorar los frontales.
- Decoración avanzada.
- Relieves personalizados.
- Diferentes profundidades individuales.
- Distribución de módulos delante y detrás dentro de una Kallax.

Estas funcionalidades no deben condicionar innecesariamente la primera implementación.

## 18. Plan de desarrollo incremental

### Fase 0 — Análisis y preparación

- Crear el worktree.
- Analizar la arquitectura de la aplicación.
- Analizar Kallax Storage.
- Identificar componentes reutilizables.
- Identificar los modelos de configuración existentes.
- Identificar sistemas de persistencia.
- Identificar sistemas de generación 3D.
- Identificar Keys y colas de milano.
- Identificar restricciones de dimensiones y tolerancias.
- Identificar sistemas de previsualización y exportación.
- Evaluar posibles componentes compartidos.

### Fase 1 — Editor visual 2D

- Crear el nuevo módulo Kallax Custom Designer.
- Añadir su acceso a la navegación de la aplicación.
- Implementar el modelo de distribuciones.
- Implementar el componente visual reutilizable.
- Implementar divisiones horizontales.
- Implementar divisiones verticales.
- Implementar divisiones recursivas.
- Implementar selección de regiones.
- Implementar arrastre de separadores.
- Implementar edición manual de dimensiones.
- Implementar restricciones.
- Implementar bloqueo de dimensiones.
- Implementar eliminación de divisiones.
- Implementar Undo y Redo.
- Implementar navegación entre niveles.
- Implementar persistencia.
- Implementar importación y exportación JSON.
- Implementar pruebas.

Esta es la fase que debemos comenzar ahora.

### Fase 2 — Carcasas y cajones básicos

- Generación 3D de carcasas.
- Generación 3D de cajones.
- Baldas completas.
- Agrupación de cajones en carcasas.
- Configuración de paredes traseras.
- Tolerancias.
- Keys entre carcasas.
- Previsualización 3D básica.

### Fase 3 — Compartimentos interiores

- Generación de divisores fijos.
- Generación de divisores extraíbles.
- Ranuras.
- Alturas configurables.
- Bases planas.
- Esquinas redondeadas.
- Geometrías scoop.

### Fase 4 — División automática para impresión

- Configuración opcional de impresora.
- Validación de dimensiones.
- División automática de cajones.
- División automática de carcasas.
- Keys.
- Colas de milano.
- Validaciones estructurales.
- Pruebas de impresión y ensamblaje.

### Fase 5 — Frontales, tiradores y exportación

- Frontales enrasados.
- Frontales superpuestos.
- Frontales independientes.
- Encajes a presión.
- Tiradores integrados.
- Huecos para dedos.
- Previsualización completa.
- Exportación final.

## 19. Criterios de aceptación de la primera fase

La primera fase se considerará completada cuando se cumplan los siguientes criterios.

### Configuración inicial

- [ ] Existe un nuevo módulo llamado Kallax Custom Designer.
- [ ] El módulo utiliza las dimensiones existentes de Kallax Storage.
- [ ] Se puede acceder al módulo desde la navegación de la aplicación.
- [ ] El editor comienza con una única región rectangular.

### Editor

- [ ] Se puede seleccionar una región.
- [ ] Se puede dividir verticalmente.
- [ ] Se puede dividir horizontalmente.
- [ ] Las nuevas divisiones se crean al 50%.
- [ ] Se puede subdividir una región independientemente.
- [ ] Se pueden arrastrar separadores.
- [ ] Se pueden introducir dimensiones exactas.
- [ ] Se pueden bloquear anchuras.
- [ ] Se pueden bloquear alturas.
- [ ] Se pueden eliminar divisiones.
- [ ] Se pueden deshacer operaciones.
- [ ] Se pueden rehacer operaciones.

### Validaciones

- [ ] No se generan regiones con dimensiones negativas o inválidas.
- [ ] No existen solapamientos entre regiones.
- [ ] No se supera el espacio disponible.
- [ ] Se tienen en cuenta los grosores aplicables.
- [ ] Se respetan las dimensiones bloqueadas.
- [ ] Se muestran errores comprensibles.

### Jerarquía

- [ ] Se pueden configurar múltiples carcasas.
- [ ] Una carcasa puede contener múltiples cajones.
- [ ] Un cajón puede contener múltiples compartimentos.
- [ ] Se utiliza el mismo componente de edición en los tres niveles.
- [ ] Se puede navegar entre los diferentes niveles.
- [ ] Cambiar de nivel no provoca pérdida de información.

### Persistencia

- [ ] Se puede guardar un diseño.
- [ ] Se puede recuperar un diseño.
- [ ] Se puede exportar un diseño mediante JSON.
- [ ] Se puede importar un diseño mediante JSON.
- [ ] La exportación e importación conservan la configuración.
- [ ] Los diseños importados se validan.
- [ ] El esquema de configuración está versionado.

### Calidad técnica

- [ ] La lógica de distribución está desacoplada de la interfaz.
- [ ] El editor está desacoplado de la generación 3D.
- [ ] Existen pruebas unitarias de las operaciones de distribución.
- [ ] Existen pruebas para las restricciones de dimensiones.
- [ ] Existen pruebas para dimensiones bloqueadas.
- [ ] Existen pruebas de serialización y deserialización.
- [ ] No se introducen regresiones en Kallax Storage.
- [ ] Se respetan las convenciones del proyecto.

### Caso de uso de referencia

Debe ser posible crear una distribución que contenga:

- Una carcasa izquierda ancha.
- Una carcasa derecha estrecha.
- Una carcasa inferior que ocupe todo el ancho.
- Tres cajones de diferentes alturas en la carcasa izquierda.
- Dos cajones de diferentes alturas en la carcasa derecha.
- Dos cajones de diferentes anchuras en la carcasa inferior.
- Varios compartimentos dentro de cualquiera de esos cajones.

El usuario debe poder modificar las dimensiones, bloquear regiones, guardar el diseño y recuperarlo posteriormente.

## 20. Riesgos y consideraciones técnicas

Prestar especial atención a:

### Cálculo de dimensiones

Distinguir correctamente entre:

- Dimensiones exteriores.
- Dimensiones interiores.
- Espacio ocupado por paredes.
- Espacio ocupado por baldas.
- Espacio ocupado por divisores.
- Tolerancias.
- Dimensiones útiles.

Evitar descontar dos veces el grosor de una pared o separador.

### Dimensiones bloqueadas

El sistema debe resolver restricciones de manera coherente cuando existan varios niveles de distribución y dimensiones bloqueadas.

### Agrupación de carcasas

Evaluar cómo reorganizar cajones entre carcasas sin perder sus propiedades ni sus compartimentos interiores.

### Keys entre carcasas asimétricas

Identificar las superficies de contacto reales entre carcasas de diferentes tamaños.

### Modelo de distribuciones

Evaluar las limitaciones del árbol binario para representar distribuciones complejas y reorganizaciones de elementos.

### Precisión

Evitar errores acumulativos de redondeo al realizar divisiones sucesivas.

Utilizar las unidades y mecanismos de precisión existentes en el proyecto.

### Rendimiento

El editor debe responder de forma fluida durante las operaciones de arrastre.

No realizar cálculos de geometría 3D durante cada modificación del editor.

### Regresiones

Cualquier extracción de lógica compartida desde Kallax Storage debe estar acompañada de pruebas que garanticen que su comportamiento no cambia.

## 21. Instrucciones para comenzar el desarrollo

La tarea actual consiste en preparar el entorno e iniciar la primera fase.

Realizar las siguientes acciones:

1. Inspeccionar el repositorio y comprobar el estado de Git.
2. Crear el worktree independiente y su rama.
3. Confirmar que el worktree original permanece intacto.
4. Guardar esta especificación dentro del nuevo worktree como `KALLAX_CUSTOM_DESIGNER_SPEC.md`, preferiblemente en el directorio de documentación del proyecto si existe.
5. Analizar la arquitectura de Kallax Storage.
6. Identificar los componentes y funcionalidades reutilizables.
7. Analizar cómo introducir el nuevo módulo en la navegación.
8. Proponer la arquitectura del editor 2D.
9. Evaluar el modelo de datos de divisiones recursivas.
10. Preparar un plan incremental de implementación para la fase 1.
11. Presentar los resultados del análisis y las decisiones técnicas relevantes antes de introducir cambios arquitectónicos importantes.

No comenzar todavía la generación de geometría 3D.

No implementar funcionalidades de fases posteriores.

La prioridad absoluta es disponer de un editor 2D funcional, reutilizable y correctamente probado.

Las decisiones de arquitectura deben basarse en el código real del proyecto. Si alguna decisión de esta especificación entra en conflicto con la arquitectura existente, identificar el conflicto y proponer una alternativa antes de modificar el comportamiento de otros módulos.

Mantener esta especificación como fuente de referencia durante todo el desarrollo.

## 20. Registro de aclaraciones

- 2026-12-08: primera iteración extraíble uniforme por cajón, con ranuras suelo/pared abiertas arriba y encuentros a media madera para T/cruces. Fijo sigue predeterminado. Holguras y respaldos nominales de prototipo, sin validación física. Paneles imprimen planos; división de insertos mayores que la cama queda pendiente y su export se bloquea, sin adelgazar ni modificar celdas para encajarlos.

- 2026-12-08: tras validar frontales y preview, el usuario requiere posición enrasada, descarta superpuesta y aplaza el frontal independiente, que debe ser opcional. Se añade altura uniforme configurable de divisores fijos por cajón (Full o mm sobre suelo interior) y nombre editable del proyecto con JSON completo para retomarlo y nombre en STL/3MF. No alterar silenciosamente contenidos ni confundir nombre de proyecto con perfil de impresión. Revisión de carga pendiente antes de imprimir.

- 2026-12-08: el usuario prioriza frontales/tiradores antes de los ensayos de impresión. Primera implementación con frontal integrado y modos Plain/Finger opening/Integrated pull, global y por cajón, sin consumir espacio útil; límites y geometría nominales en la iteración24 de PROGRESS. Frontal superpuesto, desmontable/intercambiable y encaje a presión siguen pendientes. No se considera cerrada la fase de frontales ni validada su resistencia.

- 2026-12-07: especificación v0.1.0 recibida íntegra. Petición inicial conservada en `KALLAX_CUSTOM_DESIGNER_REQUEST.md`; análisis en `KALLAX_CUSTOM_DESIGNER_PROGRESS.md`.
- El usuario prefiere carcasas independientes como en Kallax Storage por facilidad de impresión. Cada carcasa puede contener varios cajones y compartir baldas/paredes interiores según los apartados 5 y 10.
- 2026-12-07: usuario aprueba unir regiones contiguas cuando su unión forme un rectángulo, sin limitar la operación a regiones hermanas del árbol.
- 2026-12-07: los candados fijan dimensiones interiores útiles. La envolvente exterior ya se establece al crear/configurar el cajón; bloquear un compartimento no debe redimensionarla automáticamente. No se aplica un candado exterior por defecto a las carcasas.
- Cambios de paredes, separadores o tolerancias deben respetar las cotas útiles bloqueadas; si no caben dentro de la envolvente existente, rechazar la operación con explicación. Esta es la consecuencia técnica de conservar simultáneamente ambas condiciones.
- Tras los «ok» del usuario comienza implementación incremental: núcleo y primer editor de carcasas. La fase 2D completa sigue pendiente; no se ha iniciado geometría 3D.
- Iteración jerárquica: la primera apertura de un interior crea el documento v2; los v1 permanecen sin interiores hasta esa acción. Las distribuciones de cajones son frontales X/Z y las de compartimentos superiores X/Y. El registro de implementación y sus límites está en PROGRESS; no constituye validación física.
- Parámetros de prueba 2D, editables en Interior options: balda/partición3,6; pared/suelo de cajón2; holgura por lado0,5; divisor2 mm. Pared/suelo/holgura proceden de los defaults existentes de Shelf. El cálculo inicial de fondo útil reserva una pared trasera de carcasa y ambas paredes/holguras de cajón; todavía no incorpora frontales/tiradores. Revisión antes de generar 3D, sin modificar las piezas de Modular Drawers.
- 2026-12-07: el usuario prueba el estado actual y lo considera funcional. La mejora de las vistas para entender claramente cada elemento queda como trabajo posterior. Esta aceptación no valida fabricación ni completa todos los requisitos de fase 1.
- Configuración individual solicitada a continuación: excepciones por parámetro sobre los valores globales. Carcasa: pared exterior y baldas/particiones; cajón: pared, suelo, holgura y divisores de sus compartimentos. Profundidad siempre común. El estado Global/Custom y la vuelta a Global deben ser explícitos; validar también candados descendientes.
- El formato v3 guarda esas excepciones por IDs; v1/v2 se conservan hasta crear la primera excepción. Dividir copia las excepciones; unir configuraciones distintas requiere igualarlas o restaurar globales antes, sin elegir silenciosamente una de ellas. Implementación pendiente de valoración funcional del usuario.
- Feedback de interfaz: las opciones individuales deben reconocerse claramente como desplegable y encontrarse con facilidad. Se refuerza su cabecera con flecha, marco y estado global/personalizado; pendiente valoración del usuario.
- Confirmación posterior: el usuario ya localiza las opciones del cajón. Esta confirmación es visual y no amplía la validación a todos los ajustes individuales.
- 2026-12-08: tras revisar el editor, el usuario autoriza comenzar la primera preview 3D con carcasas independientes, baldas y trasera completas y cajones básicos, sin tiradores/decoración; Keys y división de fabricación después. Esta instrucción actualiza el alcance inicial limitado a 2D. La preview consume el documento existente bajo demanda, sin cambiarlo; reservas, límites mecánicos y pruebas se detallan en PROGRESS. No se considera validación física ni cierre de toda la fase 2.
- 2026-12-08: regla confirmada por el usuario tras probar la preview: cada carcasa contiene un cajón completo por defecto incluso antes de entrar a Edit drawers. Abrir ese editor no debe cambiar la geometría; sólo Open space explícito deja una zona sin cajón. La ausencia de nivel persistido representa el cajón por defecto, sin obligar a migrar archivos al abrirlos.
- 2026-12-08: el usuario autoriza añadir compartimentos a la preview 3D con divisores fijos, tomando distribución y grosor del 2D. Primera implementación a altura útil completa, integrada en el suelo/paredes del cajón; alturas variables, divisores extraíbles y detalles de fabricación siguen pendientes. Ver iteración 11 de PROGRESS.
- 2026-12-08: al continuar con Keys, se implementa un prototipo trasero que reutiliza el perfil con asiento de Shelf. Resuelve contactos reales y avisos de falta de material/solape, sin modificar medidas ni JSON. Es un encaje por presión sin captura positiva frente al tirón del cajón; retención sin adhesivo y carga siguen pendientes de ensayo. No se considera cumplido todavía el requisito de sujeción en seco ni se congela interfaz. Ver iteración 12 de PROGRESS.
- 2026-12-08, decisión posterior: el usuario confirma montaje de un módulo completo con las colas de milano anteriores y decide conservar perfil/parámetros, dejando cualquier ajuste de holgura para una decisión explícita. Se descartan Keys traseras entre carcasas. Las posiciones se calculan por cada pareja de superficies en contacto: una grande junto a dos pequeñas tendrá dos conexiones en esa cara, macho arriba/derecha y hembra abajo/izquierda. Esto sustituye la propuesta de Keys del apartado 10.3 para esta interfaz. Primer paso implementado: mapa de ubicaciones; integración de sólidos, montaje y topes pendiente. Ver iteración 14 de PROGRESS.
- 2026-12-08: el usuario autoriza aplicar esas posiciones a los sólidos. Preview une/resta los perfiles existentes, conserva respaldo y topes, verifica solapes y muestra orden de inserción trasera. Shell view permite revisar cada carcasa. Las pruebas cruzadas verifican coincidencia geométrica con Shelf en ambos sentidos al alinear interfaces; el conjunto libre nuevo continúa pendiente de ensayo físico. Sin cambios de holgura, fabricación ni export. Ver iteración 15 de PROGRESS.
