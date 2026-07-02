# Estructura Requerida del Archivo Excel (`datos_competencias.xlsx`)

Para que la plataforma de Gestión y Reestructuración de Competencias Específicas de Salfa Sur funcione correctamente, el archivo Excel debe llamarse **exactamente** `datos_competencias.xlsx` y estar ubicado en la misma carpeta que el archivo `index.html`.

A continuación se detalla la estructura obligatoria de **hojas (pestañas)** y **columnas**. Es de suma importancia respetar los nombres exactos (incluyendo mayúsculas, minúsculas y espacios).

---

## Consideraciones Generales y Nomenclatura de Niveles

La plataforma utiliza los siguientes nombres exactos para la jerarquía de niveles. Si escribes un nombre distinto (por ejemplo, "Sup. Táctico" en lugar de "Superior Táctico"), la plataforma no lo reconocerá:

1. **`Superior Estratégico`** (Alta dirección y estrategia)
2. **`Superior Táctico`** (Estrategia, dirección y negocio)
3. **`Intermedio`** (Coordinación, procesos y táctica)
4. **`Inicial`** (Autogestión, operación y servicio)
5. **`Pendiente`** (Utilizado cuando un cargo o competencia aún no tiene nivel asignado)
6. **`Eliminada`** (Utilizado en la columna Estado para competencias descartadas)

---

## Detalle de Hojas y Columnas

### 1. Hoja: `Competencias_Actuales`
Contiene el pool general de competencias específicas y su estado actual.
* **Columnas Obligatorias:**
  - `ID`: Número identificador único (ej: 1, 2, 3...).
  - `Nombre de la Competencia`: El nombre original de la competencia.
  - `Categorías de Cargo (Antiguo)`: Cargos a los que aplicaba anteriormente (texto informativo).
  - `Nivel Nuevo`: Nivel al que pertenece ahora (debe ser *Superior Estratégico*, *Superior Táctico*, *Intermedio*, *Inicial* o *Pendiente*).
  - `Estado`: Estado de la competencia (*Activa*, *Modificada*, *Eliminada*, *Pendiente*).
  - `Justificación`: Texto explicando la razón si el estado es *Eliminada*.
  - `Nombre Nuevo`: Si el estado es *Modificada*, aquí va el nuevo nombre.

### 2. Hoja: `Cargos`
El maestro de todos los cargos de la empresa.
* **Columnas Obligatorias:**
  - `ID Cargo`: Identificador único (ej: C1, C2, C3...).
  - `Código`: Código interno del cargo.
  - `Nombre Completo del Cargo`: Nombre oficial del cargo.
  - `Categoría Antigua`: Categoría a la que pertenecía en el sistema antiguo.
  - `Nivel Nuevo`: Nivel al que ha sido asignado (*Superior Estratégico*, *Superior Táctico*, *Intermedio*, *Inicial* o *Pendiente*).

### 3. Hoja: `Comp_Cargos_Antiguo`
Mapeo histórico de cómo se distribuían las competencias antes.
* **Columnas Obligatorias:**
  - `ID Competencia`: El ID de la competencia.
  - `Categoría de Cargo`: A qué categoría antigua aplicaba.

### 4. Hoja: `Asignacion_Comp_Cargos`
Tabla que cruza cargos con las competencias que tienen asignadas de forma definitiva en el nuevo sistema.
* **Columnas Obligatorias:**
  - `ID Cargo`: Identificador del cargo.
  - `Nombre del Cargo`: Nombre del cargo (para legibilidad humana).
  - `ID Competencia`: Identificador de la competencia asignada.
  - `Nombre de la Competencia`: Nombre de la competencia asignada.
  - `Nivel`: El nivel del cargo (ej: *Superior Táctico*).

### 5. Hoja: `Configuracion`
Configuraciones internas de la herramienta.
* **Columnas Obligatorias:**
  - `Clave`: Nombre del ajuste.
  - `Valor`: Valor del ajuste.

### 6. Hoja: `Eliminadas_Referencia`
Histórico de competencias que fueron eliminadas del pool.
* **Columnas Obligatorias:**
  - `ID Competencia`: Identificador de la competencia.
  - `Nombre`: Nombre de la competencia eliminada.
  - `Razón de Eliminación`: Por qué se eliminó.

### 7. Hoja: `Propuesta_Taxonomica`
Registro de la progresión de la consultoría.
* **Columnas Obligatorias:**
  - `Nivel Nuevo`: Nivel asignado actualmente (ej: *Superior Estratégico*).
  - `ID Competencia`: Identificador.
  - `Nombre de la Competencia`: Nombre actual.
  - `Nivel Anterior`: Nivel en el que estaba originalmente.

### 8. Hoja: `Jerarquia_Cargos`
Equivalencias conceptuales.
*(Esta hoja puede tener columnas descriptivas según se requiera para entender la transición entre la jerarquía antigua y la nueva).*

### 9. Hoja: `Comp_Transversales_Cardinal`
Contiene las competencias del Nivel Cardinal que se aplican automáticamente a **todos** los cargos.
*(Nota: El nombre de la hoja se mantiene así porque Excel tiene un límite estricto de 31 caracteres para los nombres de las pestañas).*
* **Columnas Obligatorias:**
  - `ID`: Identificador de la transversal (ej: T1, T2...).
  - `Nombre de la Competencia`: Título de la competencia.
  - `Descripción`: Definición de la habilidad.

### 10. Hoja: `Mapeo_Categorias_Niveles`
Reglas para la autoclasificación (asignación automática) de cargos que no tienen nivel cuando se sube el Excel.
* **Columnas Obligatorias:**
  - `Categoría Antigua`: El nombre exacto de la categoría antigua (ej: *Gerente Sucursal*).
  - `Nivel Nuevo`: A qué nivel nuevo debe mapearse automáticamente (ej: *Superior Estratégico*).

### 11. Hoja: `Conexiones_Competencias`
Guarda el trazado de conexiones de progreso (Many-to-Many) entre niveles.
* **Columnas Obligatorias:**
  - `ID Origen`: ID de la competencia origen.
  - `Nivel Origen`: Nivel de la competencia origen (ej: *Inicial*).
  - `ID Destino`: ID de la competencia de destino.
  - `Nivel Destino`: Nivel de la competencia de destino (ej: *Intermedio*).

---

## Recomendaciones Técnicas Adicionales

1. **Evitar Celdas Combinadas:** La librería de lectura del sistema web procesa los datos celda por celda. Las celdas combinadas en las tablas pueden causar que la plataforma no lea correctamente algunos datos.
2. **Sin Fila de Totales o Subtotales:** Las tablas deben ser rangos planos de datos, iniciando con la cabecera en la **Fila 1**.
3. **Manejo de Acentos:** La plataforma manejará bien los acentos (`á`, `é`, `í`, `ó`, `ú`), siempre que el nombre en Excel coincida exactamente con lo detallado aquí. Por ejemplo, siempre usar **Superior Estratégico** con tilde.
