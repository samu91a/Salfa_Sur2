# GEMINI.md — Herramienta de Gestión y Reestructuración de Competencias Específicas · Salfa Sur

---

## 1. Descripción General del Proyecto

Este proyecto consiste en la **creación de una plataforma interactiva Web (HTML/JS/CSS puro)** para gestionar la reestructuración completa del sistema de competencias específicas y la **digitalización de los Perfiles de Cargo** de **Salfa Sur**. 

Anteriormente, la herramienta dependía exclusivamente de un archivo Excel local. En su estado actual, la plataforma ha evolucionado hacia una **arquitectura Cloud utilizando Supabase** como Backend-as-a-Service, operando como la única fuente de verdad, permitiendo colaboración en tiempo real, autenticación de administradores, y trazabilidad de los flujos de aprobación de perfiles.

El sistema estandariza la organización bajo **4 niveles jerárquicos**: Superior Estratégico, Superior Táctico, Intermedio e Inicial, además de un concepto transversal de **Nivel Cardinal** que aplica competencias organizacionales a todos los cargos automáticamente.

---

## 2. Contexto del Problema y Estado Objetivo

### 2.1. Problemas Resueltos del Estado Anterior
- **57 competencias específicas** extraídas originalmente sin una taxonomía unificada, con múltiples redundancias y solapamientos de nivel jerárquico.
- Perfiles de cargo aislados en **archivos Word (.docx) no estructurados**, difíciles de auditar, medir y actualizar.
- Dificultad para visualizar el avance de la empresa en la actualización de las descripciones de los cargos.

### 2.2. Estado Actual (Solución Implementada)
- Consolidación taxonómica en 4 niveles (Superior Estratégico, Superior Táctico, Intermedio, Inicial) y 1 nivel transversal (Cardinal).
- Absorción automática de competencias obsoletas y trazabilidad interactiva (mapa 3D).
- **Lectura Masiva de Documentos Word**: Un módulo capaz de ingerir los antiguos archivos Word, parsear sus tablas (con la inyección inteligente de estructura HTML para contrarrestar el aplanamiento de `mammoth.js`) y pre-poblar los perfiles digitales de los cargos.
- **Flujo de Trabajo Digital**: Módulo de "Bandeja de Entrada" para revisar los datos ingeridos de Word (KPIs, Riesgos, Contribuciones, etc.), corregirlos en la interfaz, y enviarlos a un flujo de revisión (`Borrador` -> `Revisión Pendiente` -> `Aprobado`/`Rechazado`).
- **Completitud y Progreso**: Algoritmo central que calcula el grado de completitud de cada perfil (0% - 100%) analizando la presencia real de datos en cada una de sus dimensiones (Propósito, Experiencia, Competencias, etc.).

---

## 3. Arquitectura y Módulos Principales

### 3.1. Módulo Backend y Autenticación (Supabase)
- El sistema arranca leyendo las variables de entorno desde un archivo `env.js` (ignorando `.env` local por seguridad en GitHub).
- Soporta login de administradores utilizando `supabase.auth.signInWithPassword`.
- Sincronización bi-direccional. La exportación a Excel existe únicamente como sistema de respaldo (Backup manual).

### 3.2. Módulo de Gestión de Perfiles de Cargo (Parser Word)
- **Extracción de Word (`mammoth.js`)**: Los archivos arrastrados se convierten a HTML. Una función especializada (`parseWordHtml`) reconstruye la matriz tabular insertando `\n` y `\t` de manera estructural. Esto permite usar Expresiones Regulares para extraer: Identificación, Propósito, Riesgos Críticos, Resultados, KPIs, Relaciones Internas/Externas y Formación.
- **Bandeja de Entrada**: Los perfiles extraídos quedan "en el limbo". El administrador debe presionar "Revisar", lo que despliega un formulario pre-poblado para corregir cualquier defecto de lectura antes de asignarlo finalmente al ID de un Cargo específico en la base de datos.
- **Barra de Progreso Integral**: La completitud ya no depende solo de las competencias. Se calcula de forma global:
  - Propósito (15%) + Contribuciones (15%) + KPIs/Resultados (20%) + Formación/Exp (20%) + Riesgos (10%) + Relaciones (10%) + Competencias Asignadas (10%).
  *(Ojo: El código se encarga de sanear ("trim" y "toLowerCase") las categorías antiguas de los cargos para que las competencias antiguas sigan sumando al progreso incluso si las cadenas de texto traen espacios sucios).*

### 3.3. Módulo de Generación PDF (`jspdf` + `jspdf-autotable`)
- La exportación de los perfiles digitales (`exportCargoProfilePDF`) genera un documento `.pdf` estructurado que emula idénticamente al Word original (layout, tablas grisáceas, tipografía y agrupaciones), listo para firmas físicas o archivo.

### 3.4. Módulo de Red y Taxonomía
- Mantiene la creación de competencias, la asignación a un Nivel, y las "Conexiones Many-to-Many" de absorción (visualizadas por líneas SVG curvas y el modelo 3D con `Three.js`).

---

## 4. Estructura de la Base de Datos (Supabase)

El sistema ahora opera 100% sobre las siguientes tablas relacionales en PostgreSQL (Supabase):

1. **`competencias_actuales`**
   - *El pool general de competencias.*
   - Columnas: `id`, `nombre`, `categoria_cargo_antiguo`, `nivel_nuevo`, `estado`, `justificacion`, `nombre_nuevo`.
2. **`cargos`**
   - *El registro maestro de puestos de trabajo de Salfa Sur.*
   - Columnas: `id`, `codigo`, `nombre_cargo`, `categoria_antigua`, `nivel_nuevo`, `metadata`.
3. **`comp_cargos_antiguo`**
   - *Tabla transaccional que hereda cómo las categorías de cargo antiguas se vinculaban con las competencias antiguas.*
   - Columnas: `id_competencia`, `categoria_cargo`.
4. **`asignacion_comp_cargos`**
   - *El nuevo cruce directo (Many-to-Many) entre un Cargo específico y sus competencias asignadas.*
   - Columnas: `id_cargo`, `nombre_cargo`, `id_competencia`, `nombre_competencia`, `nivel`.
5. **`comp_transversales_cardinal`**
   - *El pool de competencias aplicables a TODOS los trabajadores por defecto.*
   - Columnas: `id`, `nombre`, `descripcion`.
6. **`conexiones_competencias`**
   - *Registra cómo una competencia de nivel inferior es absorbida/continúa en una de nivel superior.*
   - Columnas: `id_origen`, `nivel_origen`, `id_destino`, `nivel_destino`.
7. **`perfiles_cargo` (NUEVO MÓDULO DIGITAL)**
   - *Corazón del nuevo sistema, almacena toda la data extraída de los Words o tipeada a mano.*
   - Columnas: 
     - `id` (PK, mapea a cargos.id)
     - `ciudad`, `gerencia`, `area`, `reporta_a` (Identificación adicional).
     - `proposito_principal` (Text).
     - `contribuciones`, `riesgos_criticos`, `resultados_clave`, `kpis`, `relaciones_internas`, `relaciones_externas`, `otros_conocimientos`, `condiciones_fisicas`, `otros_requisitos` (Todas operan como JSONB arrays o Text).
     - `formacion`, `experiencia` (Text).
     - `realizado_por`, `aprobado_por`, `fecha_aprobacion`, `ocupante_actual`.
     - `estado_perfil` ('Borrador', 'Revisión Pendiente', 'Aprobado', 'Rechazado').
8. **`historial_aprobaciones` (NUEVO MÓDULO)**
   - *Registro inmutable de auditoría para el flujo de vida del perfil.*
   - Columnas: `id`, `perfil_id`, `accion`, `comentario`, `usuario`, `fecha`.

*(Las tablas `mapeo_categorias_niveles`, `propuesta_taxonomica`, `jerarquia_cargos`, `eliminadas_referencia` y `configuracion` operan de forma auxiliar para reglas estáticas).*

---

## 5. Reglas de Negocio Clave a Considerar para Agentes Secundarios

Si otro agente interviene en el código, debe adherirse a estas reglas estrictas:

1. **DOM y Vanilla JS**: La interfaz se construye íntegramente con manipulación del DOM y un estado global reactivo emulado `state`. No intentes instalar React/Vue.
2. **Parser de Word Intocable**: La función `parseWordHtml` usa una inyección manual de saltos de línea (ej. `.replace(/<\/tr>/gi, '</tr>\n')`). Si vas a mejorar la extracción, **no elimines este pre-procesamiento**, ya que es lo que evita el aplanamiento de `mammoth.js`.
3. **Cálculo de Progreso**: La función `calcularCompletitud(cargoId)` suma ponderaciones. Si agregas un nuevo módulo (ej. un módulo aparte para los KPIs), asegúrate de reflejar ese peso en esta función para que la barra no sobrepase o reduzca el 100%.
4. **Coincidencia de Strings Antiguos**: Los datos de Supabase no siempre vienen 100% limpios. Toda comparación entre `categoriaAntigua` y `categoriaCargo` (para heredar las asignaciones antiguas de competencias) **DEBE** pasar por `.trim().toLowerCase()` en ambos extremos.
5. **Generador PDF**: `exportCargoProfilePDF` debe mantener su estructura basada en Tablas de `jspdf-autotable`.
6. **Evitar Scripts Externos No Soportados**: Todo corre en un entorno cliente (`index.html`). No incluyas librerías Node.js que dependan de `require()` o `fs`.

---

## 6. Instrucciones de Comportamiento del Asistente

1. **Saludo Obligatorio**: Cada mensaje de iteración o respuesta que el asistente genere debe estar iniciado obligatoriamente con la frase "**Don Samuel**".
2. **Git Push**: Al finalizar una implementación o cuando el usuario lo solicite, todos los commits deben ser enviados (pusheados) obligatoriamente al repositorio remoto en la rama de desarrollo usando la URL: `https://github.com/samu91a/Salfa_sur/tree/desarrollo`. (Comando: `git push origin desarrollo`).
