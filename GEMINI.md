# GEMINI.md — Herramienta de Gestión y Reestructuración de Competencias Específicas · Salfa Sur

---

## 1. Descripción General del Proyecto

Este proyecto consiste en la **creación de una herramienta interactiva (HTML)** para gestionar la reestructuración completa del sistema de competencias específicas de **Salfa Sur**. La empresa necesita migrar desde un modelo de competencias desestructurado (extraído directamente de los perfiles de cargo) hacia un nuevo sistema estandarizado con **4 niveles jerárquicos**: Superior Estratégico, Superior Táctico, Intermedio e Inicial. Adicionalmente, existe un concepto transversal de **Nivel Cardinal** que agrupa las competencias cardinales aplicadas a todos los cargos.

La herramienta trabaja con **datos locales almacenados en un archivo Excel** ubicado en la misma carpeta (`datos_competencias.xlsx`). Cualquier modificación realizada en la herramienta HTML se puede escribir de vuelta al Excel y viceversa: el Excel es la fuente de verdad del sistema.

---

## 2. Contexto del Problema

### 2.1. Estado Actual

- Existen **57 competencias específicas** definidas actualmente en los perfiles de cargo de Salfa Sur.
- Estas competencias fueron extraídas directamente de los perfiles de cargo existentes, sin una taxonomía unificada.
- Hay **redundancias**: varias competencias son sinónimos o variaciones menores de la misma habilidad (por ejemplo: "Orientación al detalle" y "Atención al detalle"; "Responsabilidad" y "Responsabilidad y compromiso").
- Hay **inconsistencias de nivel**: competencias que se usan tanto para cargos iniciales como para cargos superiores.
- El sistema operaba anteriormente con 4 niveles implícitos: Cardinal, Superior, Intermedio e Inicial, pero sin un esquema formal estructurado en su base de datos.

### 2.2. Estado Objetivo

- Consolidar las competencias en un sistema limpio y estandarizado de **4 niveles jerárquicos**:
  - **Superior Estratégico** (antes Cardinal): Alta dirección y estrategia (Gerentes y Subgerentes). Tienen competencias específicas propias del nivel Superior Estratégico, además de la asignación automática de competencias transversales del **Nivel Cardinal**.
  - **Superior Táctico** (antes Superior): Estrategia, dirección y negocio (Jefes).
  - **Intermedio**: Coordinación, procesos y táctica (Coordinadores, Supervisores, Facilitadores, Encargados).
  - **Inicial**: Autogestión, operación y servicio (Vendedores, Asistentes, Auxiliares, Productivos).
- Eliminar redundancias entre competencias generales.
- Definir un pool de **competencias transversales** del **Nivel Cardinal** que se aplican automáticamente a todos los cargos.
- Asignar automáticamente cada cargo a un nivel jerárquico según su categoría.
- Permitir la asignación manual de competencias específicas a cargos de otros niveles, restringiendo las opciones únicamente al nivel correspondiente.

---

## 3. Requisitos Funcionales de la Herramienta

### 3.1. Vista de Competencias Actuales (Sistema Antiguo)

- Mostrar las **57 competencias actuales** ordenadas desde la más básica hasta la más exigente (por su número de ID: 1 a 55, considerando que hay dos competencias con número 31 y dos con número 36).
- Cada competencia muestra:
  - Su **número identificador** original.
  - Su **nombre completo** o su nombre modificado.
  - Los **cargos asociados** en el sistema antiguo.
- Filtro de rango numérico **dinámico** que calcula automáticamente el mínimo y máximo ID detectados en el archivo Excel.
- Botón **"Nueva Competencia"** que permite agregar competencias que no existen en el sistema actual. El formulario solicita el nombre, el nivel jerárquico de destino (Superior Estratégico, Superior Táctico, Intermedio, Inicial o Pendiente) y el estado (Activa o Pendiente). El ID se genera automáticamente.

### 3.2. Gestión de Cargos por Nivel (Autoclasificación)

- Al cargar el archivo Excel, si un cargo tiene su campo de nivel nuevo vacío o en "Pendiente", la herramienta lo **autoclasifica de forma inmediata** según las equivalencias parametrizadas en la hoja `Mapeo_Categorias_Niveles` del Excel.
- En la interfaz se presenta una distribución de 4 columnas (Superior Estratégico, Superior Táctico, Intermedio, Inicial) con soporte para **Drag-and-Drop** y botones de asignación rápida para reclasificar cualquier cargo en tiempo real.
- Botón **"Nuevo Cargo"** que permite agregar cargos que no existen en el Excel. El formulario solicita el nombre completo del cargo, la categoría antigua (opcional) y el nivel de asignación (Pendiente, Superior Estratégico, Superior Táctico, Intermedio o Inicial). El ID se genera automáticamente. Los cargos nuevos sin nivel asignado quedan en la zona de "Cargos Sin Asignar".

### 3.3. Gestión de Competencias Transversales (Nivel Cardinal)

- Sección dedicada en el menú lateral: **Comp. Transversales**.
- Permite ver las competencias transversales del nivel Cardinal, con formularios modales para **Añadir**, **Editar** y **Eliminar** competencias.
- Estas competencias se guardan en la hoja `Comp_Transversales_Cardinal` del archivo Excel.

### 3.4. Asignación de Competencias a Cargos

- **Cargos de Nivel Superior Estratégico**:
  - Se muestran las **competencias específicas del nivel Superior Estratégico** con checkboxes de selección manual, al igual que los demás niveles.
  - Adicionalmente, se muestra un panel informativo con las **competencias transversales del Nivel Cardinal** que se aplican automáticamente a todos los cargos.
- **Cargos de otros niveles (Superior Táctico, Intermedio, Inicial)**:
  - Se listan con checkboxes las competencias generales del pool que correspondan a su mismo nivel jerárquico.
  - Las competencias de otros niveles quedan excluidas para evitar errores de asignación cruzada.

### 3.5. Sincronización con Excel

- **Lectura**: Intenta realizar un `fetch` automático del archivo `datos_competencias.xlsx` al iniciar. En caso de fallar por políticas de CORS en navegadores al usar el protocolo `file://`, la interfaz despliega una zona de drag-and-drop y selector para carga manual.
- **Escritura**: El botón "Guardar Excel" compila el estado de la herramienta y genera un archivo `.xlsx` actualizado que el navegador descarga para reemplazar el archivo de origen.

### 3.6. Conexiones entre Competencias (Absorción por Nivel)

- En la vista **"Nueva Jerarquía"** se implementa un **sistema de conexiones many-to-many** entre competencias de distintos niveles jerárquicos.
- El objetivo es trazar la **progresión y absorción** de competencias: una competencia de nivel Inicial (ej: "Comunicación Básica") puede conectarse con una o más competencias de nivel Intermedio (ej: "Comunicación Efectiva"), y así sucesivamente hasta el nivel Superior Estratégico.
- **Modo Conexión**: Un toggle activa el modo de creación de conexiones. El usuario hace click en una competencia de origen, luego en una de destino (de un nivel diferente), y la conexión queda registrada.
- Las conexiones se visualizan como **líneas SVG bezier** superpuestas sobre las columnas de niveles, con colores según el nivel de origen.
- **Hover interactivo**: Al pasar el mouse sobre una competencia, se resaltan todas sus conexiones y se atenúan las demás.
- **Indicadores de estado**: Cada tarjeta de competencia muestra el número de conexiones entrantes y salientes. Las competencias **sin conexiones** se marcan con un indicador de alerta ("huérfanas").
- Las conexiones se persisten en la hoja `Conexiones_Competencias` del archivo Excel.

### 3.7. Visualización 3D de la Red de Competencias

- Desde la vista "Nueva Jerarquía", un botón **"Ver Modelo 3D"** abre un modal a pantalla completa con un **modelo tridimensional interactivo** (Three.js).
- El modelo muestra **4 planos horizontales** (uno por nivel) con las competencias como nodos esféricos y las conexiones como líneas 3D.
- Colores por nivel: Superior Estratégico (#8B5CF6 violeta), Superior Táctico (#1B3A5C azul Salfa), Intermedio (#C72028 rojo Salfa), Inicial (#475569 gris).
- Controles de órbita (rotar, zoom, pan) y tooltips al pasar sobre los nodos.

### 3.8. Favicon

- La herramienta utiliza el logo `SALFASUR_Logo2.png` como favicon del navegador.

---

## 4. Estructura del Archivo Excel (`datos_competencias.xlsx`)

El archivo Excel contiene 10 hojas de datos estructuradas con los siguientes nombres y columnas:

1. **`Competencias_Actuales`**
   - Columnas: `ID`, `Nombre de la Competencia`, `Categorías de Cargo (Antiguo)`, `Nivel Nuevo`, `Estado`, `Justificación`, `Nombre Nuevo`.
2. **`Cargos`**
   - Columnas: `ID Cargo`, `Código`, `Nombre Completo del Cargo`, `Categoría Antigua`, `Nivel Nuevo`.
3. **`Comp_Cargos_Antiguo`**
   - Columnas: `ID Competencia`, `Categoría de Cargo`.
4. **`Asignacion_Comp_Cargos`**
   - Columnas: `ID Cargo`, `Nombre del Cargo`, `ID Competencia`, `Nombre de la Competencia`, `Nivel`.
5. **`Configuracion`**
   - Columnas: `Clave`, `Valor`.
6. **`Eliminadas_Referencia`**
   - Columnas: `ID Competencia`, `Nombre`, `Razón de Eliminación`.
7. **`Propuesta_Taxonomica`**
   - Columnas: `Nivel Nuevo`, `ID Competencia`, `Nombre de la Competencia`, `Nivel Anterior`.
8. **`Jerarquia_Cargos`**
   - Equivalencias conceptuales del sistema antiguo vs. el nuevo.
9. **`Comp_Transversales_Cardinal`**
   - Columnas: `ID`, `Nombre de la Competencia`, `Descripción`. (Nombre acotado para cumplir el límite de 31 caracteres de hoja en Excel).
10. **`Mapeo_Categorias_Niveles`**
    - Columnas: `Categoría Antigua`, `Nivel Nuevo`. Define las reglas para la clasificación automática inicial de cargos.
11. **`Conexiones_Competencias`**
    - Columnas: `ID Origen`, `Nivel Origen`, `ID Destino`, `Nivel Destino`. Almacena las relaciones de absorción/progresión many-to-many entre competencias de distintos niveles.

---

## 5. Resumen de Reglas de Negocio Implementadas

1. **Jerarquía Rigurosa**: Un cargo pertenece a exactamente un nivel (Superior Estratégico, Superior Táctico, Intermedio o Inicial).
2. **Exclusividad**: Una competencia específica del pool general pertenece a un solo nivel en el nuevo sistema o se marca como eliminada.
3. **Transversales + Específicas Superior Estratégico**: El nivel Superior Estratégico tiene competencias específicas propias del pool general (asignables manualmente) y además hereda automáticamente todas las competencias transversales del **Nivel Cardinal** definidas en la sección correspondiente. Estas competencias transversales se aplican a toda la organización.
4. **Restricción de Selección**: Un cargo de nivel Superior Táctico, Intermedio o Inicial solo puede recibir competencias del pool general asociadas a su propio nivel.
5. **Trazabilidad**: Las competencias modificadas guardan el nombre nuevo e histórico, y las eliminadas requieren una justificación obligatoria.
6. **Conexiones Many-to-Many**: Una competencia puede conectarse con múltiples competencias de otros niveles (relación de absorción/progresión). Las conexiones son dinámicas y se pueden crear, modificar y eliminar en tiempo real.
7. **Detección de Huérfanas**: Las competencias sin conexiones a otros niveles se marcan visualmente como "huérfanas" para facilitar la identificación de brechas en la taxonomía.
8. **Visualización 3D**: El modelo tridimensional refleja el estado actual de las conexiones y niveles, permitiendo una exploración interactiva de la estructura completa.

---

## 6. Instrucciones de Comportamiento del Asistente

1. **Saludo Obligatorio**: Cada mensaje de iteración o respuesta que el asistente genere debe estar iniciado obligatoriamente con la frase "**Don Samuel**".
