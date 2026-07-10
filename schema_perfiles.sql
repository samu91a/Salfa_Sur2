-- ============================================================
-- Script SQL — Nuevas tablas para Sistema de Perfiles de Cargo
-- Ejecutar en el Editor SQL de Supabase
-- ============================================================

-- 1. Tabla principal de perfiles de cargo
CREATE TABLE IF NOT EXISTS public.perfiles_cargo (
    id TEXT PRIMARY KEY,                    -- Mismo ID que el cargo (FK lógica a cargos.id)

    -- Sección 1: Identificación (campos adicionales no presentes en tabla cargos)
    ciudad TEXT DEFAULT '',
    gerencia TEXT DEFAULT '',
    area TEXT DEFAULT '',
    unidad TEXT DEFAULT '',
    reporta_a TEXT DEFAULT '',
    areas_a_cargo TEXT DEFAULT '',
    num_reportes_directos TEXT DEFAULT '',

    -- Sección 2: Propósito
    proposito_principal TEXT DEFAULT '',

    -- Sección 3: Contribuciones (array de objetos {numero, accion, logro_esperado})
    contribuciones JSONB DEFAULT '[]'::jsonb,

    -- Sección 4: Riesgos Críticos (array de strings)
    riesgos_criticos JSONB DEFAULT '[]'::jsonb,

    -- Sección 5: Resultados Clave (array de strings)
    resultados_clave JSONB DEFAULT '[]'::jsonb,

    -- Sección 6: KPIs (array de strings)
    kpis JSONB DEFAULT '[]'::jsonb,

    -- Sección 7-8: Relaciones
    relaciones_internas JSONB DEFAULT '[]'::jsonb,
    relaciones_externas JSONB DEFAULT '[]'::jsonb,

    -- Sección 9: Formación y Experiencia
    formacion TEXT DEFAULT '',
    experiencia TEXT DEFAULT '',
    otros_conocimientos JSONB DEFAULT '[]'::jsonb,

    -- Sección 12-13: Condiciones y Requisitos
    condiciones_fisicas JSONB DEFAULT '[]'::jsonb,
    otros_requisitos JSONB DEFAULT '[]'::jsonb,

    -- Sección 14: Aprobaciones
    realizado_por TEXT DEFAULT '',
    aprobado_por TEXT DEFAULT '',
    fecha_aprobacion TEXT DEFAULT '',
    ocupante_actual TEXT DEFAULT '',

    -- Metadata del sistema
    estado_perfil TEXT DEFAULT 'Borrador',
    version TEXT DEFAULT 'V1',
    fecha_creacion TIMESTAMPTZ DEFAULT now(),
    fecha_actualizacion TIMESTAMPTZ DEFAULT now(),
    notas_internas TEXT DEFAULT ''
);

-- 2. Tabla de historial de aprobaciones
CREATE TABLE IF NOT EXISTS public.historial_aprobaciones (
    id SERIAL PRIMARY KEY,
    perfil_id TEXT,
    accion TEXT,
    comentario TEXT DEFAULT '',
    usuario TEXT DEFAULT '',
    fecha TIMESTAMPTZ DEFAULT now()
);

-- 3. Habilitar RLS
ALTER TABLE public.perfiles_cargo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_aprobaciones ENABLE ROW LEVEL SECURITY;

-- 4. Políticas de lectura pública
CREATE POLICY "Lectura publica perfiles_cargo" ON public.perfiles_cargo FOR SELECT USING (true);
CREATE POLICY "Lectura publica historial_aprobaciones" ON public.historial_aprobaciones FOR SELECT USING (true);

-- 5. Políticas de escritura para usuarios autenticados
CREATE POLICY "Escritura admin perfiles_cargo" ON public.perfiles_cargo FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Escritura admin historial_aprobaciones" ON public.historial_aprobaciones FOR ALL USING (auth.role() = 'authenticated');

-- 6. Políticas temporales de INSERT público (para pruebas iniciales, igual que las demás tablas)
CREATE POLICY "Permitir insert perfiles_cargo" ON public.perfiles_cargo FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir insert historial_aprobaciones" ON public.historial_aprobaciones FOR INSERT WITH CHECK (true);
