# Kallax Custom Designer — petición inicial archivada

Recibida el 2026-12-07. Texto original íntegro a continuación. La especificación general adicional anunciada en la petición no se ha recibido; no debe inferirse a partir de las imágenes. Propuestas y decisiones pendientes en [seguimiento](KALLAX_CUSTOM_DESIGNER_PROGRESS.md).

Referencias aportadas: `kallax-referencia.png` (composición frontal asimétrica) y `bento3d-referencia.png` (editor de regiones con cotas). Originales recibidos en `/home/raulg/Descargas/`. Referencia de interacción: https://bento3d.design/tray . Las imágenes son referencias visuales, no especificaciones mecánicas.

---

Vamos a comenzar el desarrollo de una nueva funcionalidad para nuestra aplicación llamada **Kallax Custom Designer**.

He trabajado previamente en ChatGPT en el diseño funcional de este módulo y hemos definido una especificación detallada que te proporcionaré junto con este prompt. Utilízala como fuente de referencia durante todo el desarrollo.

## 1. Preparación del entorno de trabajo

Esta funcionalidad es relativamente grande y requerirá múltiples iteraciones antes de estar preparada para producción. Por este motivo, quiero desarrollarla utilizando un Git worktree independiente.

Antes de modificar ningún fichero:

- Comprueba el estado actual del repositorio.
- Revisa las ramas y worktrees existentes.
- Identifica la rama estable que debemos utilizar como base.
- Crea un nuevo worktree con la rama `feature/kallax-custom-designer`.
- Utiliza `kallax-custom-designer` como nombre del directorio, respetando las convenciones del proyecto.
- Asegúrate de que todas las operaciones posteriores se realizan en el nuevo worktree.
- No modifiques el worktree original ni sus cambios pendientes.

Quiero poder seguir desarrollando otras funcionalidades y corrigiendo bugs de la aplicación de forma completamente independiente.

No realices merges a la rama principal ni despliegues a producción sin mi autorización explícita.

## 2. Documentación

Guarda la especificación que te proporciono como `KALLAX_CUSTOM_DESIGNER_SPEC.md`, utilizando el directorio de documentación del proyecto si existe.

Este documento será nuestra fuente de referencia durante todo el desarrollo.

Además, crea un documento `KALLAX_CUSTOM_DESIGNER_PROGRESS.md` en el mismo directorio, donde mantendremos:

- Fases del desarrollo.
- Tareas pendientes.
- Tareas completadas.
- Decisiones técnicas.
- Cambios respecto a la especificación original.
- Problemas conocidos.
- Próximos pasos.

Mantén ambos documentos actualizados durante el desarrollo para que podamos continuar trabajando incluso desde nuevas sesiones de Codex sin perder el contexto.

## 3. Análisis del proyecto existente

Antes de implementar la funcionalidad, analiza el código actual de la aplicación, especialmente el módulo Kallax Storage.

Necesito que identifiques:

- Arquitectura actual.
- Componentes de interfaz reutilizables.
- Gestión de dimensiones de Kallax.
- Gestión de grosores y tolerancias.
- Generación de geometría 3D.
- Sistemas de Keys y colas de milano.
- Configuración de dimensiones de impresión.
- División automática de piezas.
- Persistencia de configuraciones.
- Importación y exportación.
- Previsualización 3D.
- Estrategia de testing.
- Patrones visuales y de navegación.

El objetivo es reutilizar todo lo posible sin duplicar código ni introducir regresiones en Kallax Storage.

No quiero que el nuevo módulo sea una copia de Kallax Storage modificada.

## 4. Primera fase: editor visual 2D

Vamos a centrarnos exclusivamente en desarrollar el editor 2D.

La referencia de interacción es:

https://bento3d.design/tray

Queremos crear un editor que permita distribuir un espacio rectangular mediante divisiones horizontales y verticales recursivas.

El editor debe ser genérico y reutilizable, ya que lo utilizaremos en tres contextos:

- Distribución de carcasas dentro de una Kallax.
- Distribución de cajones dentro de una carcasa.
- Distribución de compartimentos dentro de un cajón.

En todos los casos, el comportamiento básico del editor será el mismo.

### Funcionalidades requeridas

- Selección de regiones.
- Divisiones horizontales.
- Divisiones verticales.
- Divisiones recursivas.
- Nuevas divisiones inicialmente al 50%.
- Arrastre de separadores.
- Introducción de dimensiones exactas en milímetros.
- Bloqueo independiente de anchura y altura.
- Eliminación de divisiones.
- Unificación de regiones.
- Undo y Redo.
- Validación de dimensiones mínimas.
- Validación de restricciones.
- Visualización de dimensiones exteriores y útiles.
- Navegación entre los diferentes niveles de configuración.
- Persistencia del diseño.
- Importación y exportación JSON.

### Arquitectura

Hemos considerado utilizar un árbol binario de divisiones como modelo de datos, pero quiero que evalúes esta solución teniendo en cuenta la arquitectura actual y sus posibles limitaciones.

La lógica de distribución debe estar desacoplada de:

- La interfaz gráfica.
- Kallax Custom Designer.
- La generación de geometría 3D.
- La tecnología utilizada para representar visualmente el editor.

Quiero poder reutilizar este editor en futuros módulos de la aplicación, como configuradores de bandejas, insertos o cajas.

## 5. Experiencia de usuario

La interfaz debe respetar el estilo visual existente de la aplicación.

Me gustaría disponer de:

- Un área central con el editor visual.
- Un panel de propiedades del elemento seleccionado.
- Controles para dividir regiones.
- Separadores que puedan arrastrarse.
- Medidas visibles.
- Navegación jerárquica entre carcasas, cajones y compartimentos.
- Controles de Undo y Redo.

Utiliza Bento3D como inspiración, pero no es necesario reproducir exactamente su interfaz.

La experiencia debe ser intuitiva y permitir crear distribuciones asimétricas sin estar limitado a una cuadrícula uniforme.

## 6. Estrategia de implementación

No implementes toda la funcionalidad de golpe.

Divide el desarrollo en tareas pequeñas y verificables.

Propongo inicialmente este orden:

1. Preparación del worktree y documentación.
2. Análisis del código existente.
3. Diseño del modelo de datos.
4. Implementación de la lógica de distribución.
5. Pruebas unitarias de la lógica.
6. Creación del nuevo módulo en la aplicación.
7. Representación visual de las regiones.
8. Selección de regiones.
9. Divisiones horizontales y verticales.
10. Arrastre de separadores.
11. Edición manual de dimensiones.
12. Restricciones y validaciones.
13. Bloqueo de dimensiones.
14. Eliminación y unificación de regiones.
15. Undo y Redo.
16. Navegación entre niveles.
17. Persistencia.
18. Importación y exportación JSON.
19. Pruebas de integración.
20. Revisión de experiencia de usuario.

Puedes proponer un orden diferente si encuentras razones técnicas para hacerlo.

Realiza commits pequeños, coherentes y descriptivos.

No hagas refactors innecesarios de otras partes de la aplicación.

## 7. Testing

Quiero prestar especial atención a las pruebas de la lógica del editor.

Debemos cubrir, entre otros escenarios:

- Divisiones horizontales y verticales.
- Divisiones recursivas.
- Cálculo de dimensiones.
- Grosor de separadores.
- Restricciones de espacio.
- Dimensiones mínimas.
- Dimensiones bloqueadas.
- Ausencia de solapamientos.
- Eliminación de divisiones.
- Undo y Redo.
- Serialización y deserialización.
- Importación de configuraciones inválidas.
- Precisión de los cálculos.
- Ausencia de errores acumulativos de redondeo.

La lógica debe poder probarse sin necesidad de renderizar la interfaz.

## 8. Restricciones de esta primera fase

No implementar todavía:

- Generación 3D de carcasas.
- Generación 3D de cajones.
- Generación 3D de divisores.
- Keys.
- Colas de milano.
- División de piezas para impresión.
- Frontales intercambiables.
- Tiradores.
- Decoración de frontales.
- Exportación de STL o 3MF.

Todas estas funcionalidades están contempladas en la especificación general, pero pertenecen a fases posteriores.

## 9. Primera tarea que debes realizar

Comienza ahora con las siguientes acciones:

1. Inspecciona el repositorio.
2. Crea el worktree independiente.
3. Verifica que estás trabajando en el nuevo worktree.
4. Guarda la especificación y crea el documento de seguimiento.
5. Analiza el código existente de Kallax Storage.
6. Identifica los componentes y funcionalidades reutilizables.
7. Evalúa el modelo de distribuciones recursivas.
8. Propón la arquitectura del editor 2D.
9. Prepara un plan detallado de implementación.

Cuando hayas completado estas tareas, preséntame:

- Estado del worktree.
- Rama y directorio utilizados.
- Conclusiones del análisis del código.
- Componentes que podemos reutilizar.
- Arquitectura propuesta.
- Modelo de datos propuesto.
- Riesgos técnicos.
- Ficheros y componentes que previsiblemente tendremos que crear o modificar.
- Plan de implementación.
- Estrategia de pruebas.
- Decisiones que necesitemos tomar conjuntamente.

Puedes crear el worktree y los documentos sin esperar mi aprobación.

Sin embargo, antes de comenzar la implementación del editor, quiero revisar contigo las conclusiones del análisis y la arquitectura propuesta.

Si encuentras diferencias entre la especificación y la implementación actual de la aplicación, no hagas suposiciones ni cambies comportamientos existentes sin consultarme.

Vamos a trabajar de forma incremental, revisando y validando cada etapa del desarrollo.
