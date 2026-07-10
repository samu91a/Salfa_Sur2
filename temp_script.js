
        // ─── STATE ──────────────────────────────────────────────────────────────────
        let state = {
            competencias: [],
            cargos: [],
            compCargosAntiguo: [],
            asignacionCompCargos: [],
            config: {},
            eliminadasRef: [],
            propuestaTax: [],
            jerarquiaCargos: [],
            competenciasTransversales: [],
            mapeoCategorias: {},
            conexionesCompetencias: [],
            excelLoaded: false,
            fallasModelo: [],
            currentModalCompId: null,
            currentAsignacionCargoId: null,
            connectionMode: false,
            connectionSource: null,
            selectedNode3D: null,
            theme3D: 'dark',
            selectedCargos: new Set(),
            perfilesCargo: [],
            historialAprobaciones: [],
            currentPerfilEditId: null,
            currentPerfilViewId: null,
            importTempData: null
        };

        // ─── SUPABASE DATA FETCHING ──────────────────────────────────────────────────
        async function fetchSupabaseData() {
            try {
                // 1. Obtener config de env.js
                const configEnv = window.ENV;
                if (!configEnv || !configEnv.SUPABASE_URL || !configEnv.SUPABASE_ANON_KEY) {
                    throw new Error('Credenciales de Supabase no encontradas en window.ENV. Verifica que env.js se generó correctamente.');
                }
                
                // 2. Inicializar Supabase
                const supabase = window.supabase.createClient(configEnv.SUPABASE_URL, configEnv.SUPABASE_ANON_KEY);
                window.supabaseClient = supabase;

                // --- AUTH: Check if admin session exists ---
                try {
                    const { data: { session } } = await supabase.auth.getSession();
                    if (session) {
                        document.body.classList.add('is-admin');
                        const lockBtn = document.getElementById('btnLockLogin');
                        if (lockBtn) lockBtn.style.opacity = '0.7';
                    }
                } catch(e) { console.error('Auth check error', e); }

                // 3. Obtener todas las tablas
                const [
                    { data: competencias },
                    { data: cargos },
                    { data: compCargos },
                    { data: asignacion },
                    { data: conf },
                    { data: eliminadas },
                    { data: propuesta },
                    { data: transversales },
                    { data: mapeo },
                    { data: conexiones },
                    { data: perfilesDb },
                    { data: historialDb }
                ] = await Promise.all([
                    supabase.from('competencias_actuales').select('*'),
                    supabase.from('cargos').select('*'),
                    supabase.from('comp_cargos_antiguo').select('*'),
                    supabase.from('asignacion_comp_cargos').select('*'),
                    supabase.from('configuracion').select('*'),
                    supabase.from('eliminadas_referencia').select('*'),
                    supabase.from('propuesta_taxonomica').select('*'),
                    supabase.from('comp_transversales_cardinal').select('*'),
                    supabase.from('mapeo_categorias_niveles').select('*'),
                    supabase.from('conexiones_competencias').select('*'),
                    supabase.from('perfiles_cargo').select('*'),
                    supabase.from('historial_aprobaciones').select('*').order('fecha', { ascending: false })
                ]);

                // 4. Llenar el state
                state.competencias = (competencias || []).map(r => ({
                    id: String(r.id || ''),
                    nombre: r.nombre_competencia || '',
                    categorias: r.categorias_cargo_antiguo || '',
                    nivelNuevo: r.nivel_nuevo || 'Pendiente',
                    estado: r.estado || 'Activa',
                    justificacion: r.justificacion || '',
                    nombreNuevo: r.nombre_nuevo || ''
                }));

                state.cargos = (cargos || []).map(r => ({
                    idCargo: r.id || '',
                    codigo: '', // Ya no aplica
                    nombre: r.nombre_completo_cargo || '',
                    categoriaAntigua: r.categoria_antigua || '',
                    nivelNuevo: r.nivel_nuevo || 'Pendiente',
                    metadata: r.metadata || {}
                }));

                state.compCargosAntiguo = (compCargos || []).map(r => ({
                    idComp: String(r.id_competencia || ''),
                    categoriaCargo: r.categoria_cargo || ''
                }));

                state.asignacionCompCargos = (asignacion || []).filter(r => r.id_cargo).map(r => ({
                    idCargo: r.id_cargo || '',
                    nombreCargo: r.nombre_cargo || '',
                    idComp: String(r.id_competencia || ''),
                    nombreComp: r.nombre_competencia || '',
                    nivel: r.nivel || ''
                }));

                state.config = {};
                (conf || []).forEach(r => { state.config[r.clave] = r.valor; });
                
                state.eliminadasRef = (eliminadas || []).map(r => ({
                    id: String(r.id_competencia || r.id || ''),
                    nombre: r.nombre || r.nombre_competencia || '',
                    razon: r.razon || r.razon_eliminacion || ''
                }));

                state.propuestaTax = (propuesta || []).map(r => ({
                    nivel: r.nivel_nuevo || '',
                    id: String(r.id_competencia || ''),
                    nombre: r.nombre_competencia || '',
                    nivelAnterior: r.nivel_anterior || ''
                }));

                if (transversales && transversales.length > 0) {
                    state.competenciasTransversales = transversales.map(r => ({
                        id: String(r.id || ''),
                        nombre: r.nombre_competencia || '',
                        descripcion: r.descripcion || ''
                    }));
                } else {
                    state.competenciasTransversales = [
                        { id: 'T01', nombre: 'Liderazgo Estratégico', descripcion: 'Capacidad para orientar la organización hacia objetivos estratégicos a largo plazo.' },
                        { id: 'T02', nombre: 'Visión de Negocio', descripcion: 'Comprensión profunda de las tendencias de la industria, el mercado y el modelo de negocio de Salfa Sur.' },
                        { id: 'T03', nombre: 'Toma de Decisiones Críticas', descripcion: 'Habilidad para tomar decisiones complejas de alto impacto bajo incertidumbre.' },
                        { id: 'T04', nombre: 'Gestión del Cambio y Transformación', descripcion: 'Habilidad para inspirar y liderar procesos de transformación y adaptación en la empresa.' }
                    ];
                }

                state.fallasModelo = [];

                if (mapeo && mapeo.length > 0) {
                    state.mapeoCategorias = {};
                    mapeo.forEach(r => {
                        if (r.categoria_antigua) {
                            state.mapeoCategorias[r.categoria_antigua] = r.nivel_nuevo || 'Intermedio';
                        }
                    });
                } else {
                    state.mapeoCategorias = {
                        'Subgerente': 'Superior Estratégico',
                        'Jefe': 'Superior Táctico',
                        'Coordinador': 'Intermedio',
                        'Supervisor': 'Intermedio',
                        'Facilitador': 'Intermedio',
                        'Encargado': 'Intermedio',
                        'Vendedor': 'Intermedio',
                        'Asistente': 'Intermedio',
                        'Administrador': 'Intermedio',
                        'Auxiliar': 'Inicial',
                        'Productivo': 'Inicial'
                    };
                }

                state.conexionesCompetencias = (conexiones || []).filter(r => r.id_origen).map(r => ({
                    idOrigen: String(r.id_origen || ''),
                    nivelOrigen: r.nivel_origen || '',
                    idDestino: String(r.id_destino || ''),
                    nivelDestino: r.nivel_destino || ''
                }));

                state.perfilesCargo = (perfilesDb || []).map(r => ({
                    id: r.id || '',
                    ciudad: r.ciudad || '',
                    gerencia: r.gerencia || '',
                    area: r.area || '',
                    unidad: r.unidad || '',
                    reportaA: r.reporta_a || '',
                    areasACargo: r.areas_a_cargo || '',
                    numReportesDirectos: r.num_reportes_directos || '',
                    propositoPrincipal: r.proposito_principal || '',
                    contribuciones: r.contribuciones || [],
                    riesgosCriticos: r.riesgos_criticos || [],
                    resultadosClave: r.resultados_clave || [],
                    kpis: r.kpis || [],
                    relacionesInternas: r.relaciones_internas || [],
                    relacionesExternas: r.relaciones_externas || [],
                    formacion: r.formacion || '',
                    experiencia: r.experiencia || '',
                    otrosConocimientos: r.otros_conocimientos || [],
                    condicionesFisicas: r.condiciones_fisicas || [],
                    otrosRequisitos: r.otros_requisitos || [],
                    realizadoPor: r.realizado_por || '',
                    aprobadoPor: r.aprobado_por || '',
                    fechaAprobacion: r.fecha_aprobacion || '',
                    ocupanteActual: r.ocupante_actual || '',
                    estadoPerfil: r.estado_perfil || 'Borrador',
                    version: r.version || 'V1',
                    notasInternas: r.notas_internas || ''
                }));

                state.historialAprobaciones = (historialDb || []).map(r => ({
                    id: r.id,
                    perfilId: r.perfil_id || '',
                    accion: r.accion || '',
                    comentario: r.comentario || '',
                    usuario: r.usuario || '',
                    fecha: r.fecha || ''
                }));

                autoClassifyCargos();
                initializeRangeFilters();

                state.excelLoaded = true;
                document.getElementById('welcomeCard').style.display = 'none';
                showToast('Datos cargados desde Supabase exitosamente', 'success');
                renderAll();

            } catch (err) {
                console.error('Error cargando datos de Supabase:', err);
                showToast('Error al conectar con la base de datos', 'error');
            }
        }

        // ─── INITIALIZATION ─────────────────────────────────────────────────────────
        function initApp() {
            setupDragDrop();
            setTimeout(() => {
                document.getElementById('loadingScreen').classList.add('hidden');
            }, 800);
            renderDashboard();
            fetchSupabaseData();
        }

        if (document.readyState === 'loading') {
            window.addEventListener('DOMContentLoaded', initApp);
        } else {
            initApp();
        }

        function autoClassifyCargos() {
            state.cargos.forEach(c => {
                if (!c.nivelNuevo || c.nivelNuevo === 'Pendiente' || c.nivelNuevo === '') {
                    c.nivelNuevo = state.mapeoCategorias[c.categoriaAntigua] || 'Intermedio';
                }
            });
        }

        function initializeRangeFilters() {
            if (state.competencias.length === 0) return;
            const ids = state.competencias
                .map(c => parseFloat(c.id.replace(/[ab]$/, '')))
                .filter(n => !isNaN(n));
            if (ids.length === 0) return;
            const minId = Math.min(...ids);
            const maxId = Math.max(...ids);

            const rangeFrom = document.getElementById('rangeFrom');
            const rangeTo = document.getElementById('rangeTo');

            rangeFrom.min = minId;
            rangeFrom.max = maxId;
            rangeFrom.value = '';

            rangeTo.min = minId;
            rangeTo.max = maxId;
            rangeTo.value = '';
        }

        function saveExcel() {
            if (!state.excelLoaded && state.competencias.length === 0) {
                showToast('No hay datos cargados para exportar', 'error');
                return;
            }

            const wb = XLSX.utils.book_new();

            // Hoja 1: Competencias_Actuales
            const compData = state.competencias.map(c => ({
                'ID': c.id,
                'Nombre de la Competencia': c.nombre,
                'Categorías de Cargo (Antiguo)': c.categorias,
                'Nivel Nuevo': c.nivelNuevo,
                'Estado': c.estado,
                'Justificación': c.justificacion,
                'Nombre Nuevo': c.nombreNuevo
            }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(compData), 'Competencias_Actuales');

            // Hoja 2: Cargos
            const cargoData = state.cargos.map(c => ({
                'ID Cargo': c.idCargo,
                'Código': c.codigo,
                'Nombre Completo del Cargo': c.nombre,
                'Categoría Antigua': c.categoriaAntigua,
                'Nivel Nuevo': c.nivelNuevo
            }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cargoData), 'Cargos');

            // Hoja 3: Comp_Cargos_Antiguo
            const compCargoData = state.compCargosAntiguo.map(r => ({
                'ID Competencia': r.idComp,
                'Categoría de Cargo': r.categoriaCargo
            }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(compCargoData), 'Comp_Cargos_Antiguo');

            // Hoja 4: Asignacion_Comp_Cargos
            const asigData = state.asignacionCompCargos.map(r => ({
                'ID Cargo': r.idCargo,
                'Nombre del Cargo': r.nombreCargo,
                'ID Competencia': r.idComp,
                'Nombre de la Competencia': r.nombreComp,
                'Nivel': r.nivel
            }));
            if (asigData.length === 0) {
                asigData.push({ 'ID Cargo': '', 'Nombre del Cargo': '', 'ID Competencia': '', 'Nombre de la Competencia': '', 'Nivel': '' });
            }
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(asigData), 'Asignacion_Comp_Cargos');

            // Hoja 5: Configuracion
            const configData = Object.entries(state.config).map(([k, v]) => ({ 'Clave': k, 'Valor': v }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(configData), 'Configuracion');

            // Hoja 6: Eliminadas_Referencia
            const elimData = state.eliminadasRef.map(r => ({
                'ID Competencia': r.id,
                'Nombre': r.nombre,
                'Razón de Eliminación': r.razon
            }));
            if (elimData.length === 0) {
                elimData.push({ 'ID Competencia': '', 'Nombre': '', 'Razón de Eliminación': '' });
            }
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(elimData), 'Eliminadas_Referencia');

            // Hoja 7: Propuesta_Taxonomica
            const propData = state.propuestaTax.map(r => ({
                'Nivel Nuevo': r.nivel,
                'ID Competencia': r.id,
                'Nombre de la Competencia': r.nombre,
                'Nivel Anterior': r.nivelAnterior
            }));
            if (propData.length === 0) {
                propData.push({ 'Nivel Nuevo': '', 'ID Competencia': '', 'Nombre de la Competencia': '', 'Nivel Anterior': '' });
            }
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(propData), 'Propuesta_Taxonomica');

            // Nueva Hoja: Comp_Transversales_Cardinal
            const transData = state.competenciasTransversales.map(t => ({
                'ID': t.id,
                'Nombre de la Competencia': t.nombre,
                'Descripción': t.descripcion
            }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(transData), 'Comp_Transversales_Cardinal');

            // Nueva Hoja: Mapeo_Categorias_Niveles
            const mapData = Object.entries(state.mapeoCategorias).map(([k, v]) => ({
                'Categoría Antigua': k,
                'Nivel Nuevo': v
            }));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapData), 'Mapeo_Categorias_Niveles');

            // Hoja 10: Jerarquia_Cargos (static)
            const jerData = [
                { 'Nivel': 'Superior Estratégico (Antiguo)', 'Tipo de Cargo 1': 'GG', 'Tipo de Cargo 2': 'Gerente Corporativo', 'Tipo de Cargo 3': 'Gerente Sucursal' },
                { 'Nivel': 'Superior Táctico (Antiguo)', 'Tipo de Cargo 1': 'Jefes Corporativo', 'Tipo de Cargo 2': 'Jefe Sucursal', 'Tipo de Cargo 3': '' },
                { 'Nivel': 'Intermedio (Antiguo)', 'Tipo de Cargo 1': 'Analista', 'Tipo de Cargo 2': 'Supervisor/Coordinador/Facilitador/Encargado', 'Tipo de Cargo 3': 'Adm. y Asistente' },
                { 'Nivel': 'Inicial (Antiguo)', 'Tipo de Cargo 1': 'Auxiliar', 'Tipo de Cargo 2': 'Productivo', 'Tipo de Cargo 3': '' },
            ];
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(jerData), 'Jerarquia_Cargos');

            // Hoja 11: Conexiones_Competencias
            const connData = state.conexionesCompetencias.map(c => ({
                'ID Origen': c.idOrigen,
                'Nivel Origen': c.nivelOrigen,
                'ID Destino': c.idDestino,
                'Nivel Destino': c.nivelDestino
            }));
            if (connData.length === 0) {
                connData.push({ 'ID Origen': '', 'Nivel Origen': '', 'ID Destino': '', 'Nivel Destino': '' });
            }
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(connData), 'Conexiones_Competencias');

            XLSX.writeFile(wb, 'datos_competencias.xlsx');
            showToast('Excel guardado exitosamente', 'success');
        }

        async function exportNormalizedReport() {
            if (!state.excelLoaded && state.cargos.length === 0) {
                showToast('No hay datos cargados para exportar', 'error');
                return;
            }

            const reportData = [];

            // Sort cargos by level and name
            const levelOrder = { 'Superior Estratégico': 1, 'Superior Táctico': 2, 'Intermedio': 3, 'Inicial': 4, 'Pendiente': 5 };
            const sortedCargos = [...state.cargos].sort((a, b) => {
                if (levelOrder[a.nivelNuevo] !== levelOrder[b.nivelNuevo]) {
                    return (levelOrder[a.nivelNuevo] || 99) - (levelOrder[b.nivelNuevo] || 99);
                }
                return a.nombre.localeCompare(b.nombre);
            });

            sortedCargos.forEach(cargo => {
                if (cargo.nivelNuevo === 'Pendiente') return;

                // Específicas
                const assignedIds = state.asignacionCompCargos.filter(a => a.idCargo === cargo.idCargo).map(a => a.idComp);
                const specificComps = state.competencias.filter(comp => assignedIds.includes(comp.id));

                specificComps.forEach(comp => {
                    reportData.push({
                        'Nombre del Cargo': cargo.nombre,
                        'Categoría': cargo.categoriaAntigua || 'Sin categoría',
                        'Nivel Jerárquico': cargo.nivelNuevo,
                        'Tipo de Competencia': 'Específica',
                        'ID Competencia': comp.id,
                        'Nombre de la Competencia': comp.nombreNuevo || comp.nombre
                    });
                });

                // Transversales
                const transComps = state.competenciasTransversales || [];
                transComps.forEach(comp => {
                    reportData.push({
                        'Nombre del Cargo': cargo.nombre,
                        'Categoría': cargo.categoriaAntigua || 'Sin categoría',
                        'Nivel Jerárquico': cargo.nivelNuevo,
                        'Tipo de Competencia': 'Transversal',
                        'ID Competencia': comp.id,
                        'Nombre de la Competencia': comp.nombre
                    });
                });
            });

            if (reportData.length === 0) {
                showToast('No hay datos asignados para exportar', 'error');
                return;
            }

            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet('Reporte de Competencias');

            sheet.columns = [
                { header: 'Nombre del Cargo', key: 'Nombre del Cargo', width: 40 },
                { header: 'Categoría', key: 'Categoría', width: 20 },
                { header: 'Nivel Jerárquico', key: 'Nivel Jerárquico', width: 18 },
                { header: 'Tipo de Competencia', key: 'Tipo de Competencia', width: 22 },
                { header: 'ID Competencia', key: 'ID Competencia', width: 15 },
                { header: 'Nombre de la Competencia', key: 'Nombre de la Competencia', width: 50 }
            ];

            reportData.forEach(row => {
                sheet.addRow(row);
            });

            // Styling Header
            sheet.getRow(1).eachCell((cell) => {
                cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: 'FF1B3A5C' } // Salfa Blue
                };
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
                cell.border = {
                    bottom: { style: 'medium', color: { argb: 'FFC72028' } } // Salfa Red line
                };
            });
            sheet.getRow(1).height = 25;

            // Styling Rows
            sheet.eachRow((row, rowNumber) => {
                if (rowNumber > 1) {
                    row.eachCell({ includeEmpty: true }, (cell) => {
                        cell.border = {
                            bottom: { style: 'thin', color: { argb: 'FFEEEEEE' } }
                        };
                        cell.alignment = { vertical: 'middle', wrapText: true };
                        cell.font = { color: { argb: 'FF1B3A5C' } }; // Colored letters
                        if (rowNumber % 2 === 0) {
                            cell.fill = {
                                type: 'pattern',
                                pattern: 'solid',
                                fgColor: { argb: 'FFF1F5F9' } // Zebra highlighting
                            };
                        }
                    });
                }
            });

            const buffer = await workbook.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), 'Reporte_Cargos_SalfaSur.xlsx');
            showToast('Reporte exportado exitosamente', 'success');
        }

        async function exportCompetenciasList() {
            if (state.competencias.length === 0 && state.competenciasTransversales.length === 0) {
                showToast('No hay competencias para exportar', 'error');
                return;
            }

            const reportData = [];

            // 1. Competencias Transversales
            state.competenciasTransversales.forEach(c => {
                reportData.push({
                    'ID Competencia': c.id,
                    'Nombre de la Competencia': c.nombre,
                    'Tipo': 'Transversal',
                    'Nivel': 'Todos',
                    'Dependencia': 'N/A'
                });
            });

            // 2. Competencias Específicas
            const levelOrder = { 'Superior Estratégico': 1, 'Superior Táctico': 2, 'Intermedio': 3, 'Inicial': 4 };
            const sortedSpecific = state.competencias
                .filter(c => c.estado !== 'Eliminada')
                .sort((a, b) => {
                    if (levelOrder[a.nivelNuevo] !== levelOrder[b.nivelNuevo]) {
                        return (levelOrder[a.nivelNuevo] || 99) - (levelOrder[b.nivelNuevo] || 99);
                    }
                    return (a.nombreNuevo || a.nombre).localeCompare(b.nombreNuevo || b.nombre);
                });

            sortedSpecific.forEach(c => {
                let dependencia = 'Ninguna';
                const connection = state.conexionesCompetencias.find(conn => conn.idOrigen === c.id);
                if (connection) {
                    const connectedComp = state.competencias.find(comp => comp.id === connection.idDestino);
                    if (connectedComp) {
                        dependencia = connectedComp.nombreNuevo || connectedComp.nombre;
                    }
                }

                reportData.push({
                    'ID Competencia': c.id,
                    'Nombre de la Competencia': c.nombreNuevo || c.nombre,
                    'Tipo': 'Específica',
                    'Nivel': c.nivelNuevo || 'Sin asignar',
                    'Dependencia': dependencia
                });
            });

            if (reportData.length === 0) {
                showToast('No hay competencias activas para exportar', 'error');
                return;
            }

            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet('Competencias Definitivas');

            sheet.columns = [
                { header: 'ID Competencia', key: 'ID Competencia', width: 15 },
                { header: 'Nombre de la Competencia', key: 'Nombre de la Competencia', width: 50 },
                { header: 'Tipo', key: 'Tipo', width: 15 },
                { header: 'Nivel', key: 'Nivel', width: 15 },
                { header: 'Dependencia', key: 'Dependencia', width: 45 }
            ];

            reportData.forEach(row => {
                sheet.addRow(row);
            });

            // Styling Header
            sheet.getRow(1).eachCell((cell) => {
                cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: 'FF1B3A5C' } // Salfa Blue
                };
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
                cell.border = {
                    bottom: { style: 'medium', color: { argb: 'FFC72028' } } // Salfa Red line
                };
            });
            sheet.getRow(1).height = 25;

            // Styling Rows
            sheet.eachRow((row, rowNumber) => {
                if (rowNumber > 1) {
                    row.eachCell({ includeEmpty: true }, (cell) => {
                        cell.border = {
                            bottom: { style: 'thin', color: { argb: 'FFEEEEEE' } }
                        };
                        cell.alignment = { vertical: 'middle', wrapText: true };
                        cell.font = { color: { argb: 'FF1B3A5C' } }; // Colored letters
                        if (rowNumber % 2 === 0) {
                            cell.fill = {
                                type: 'pattern',
                                pattern: 'solid',
                                fgColor: { argb: 'FFF1F5F9' } // Zebra highlighting
                            };
                        }
                    });
                }
            });

            const buffer = await workbook.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), 'Catalogo_Competencias_SalfaSur.xlsx');
            showToast('Catálogo de competencias exportado', 'success');
        }

        // ─── EXPORT BRANCH DIAGRAM (PDF) ─────────────────────────────────────────────
        function exportBranchDiagramPDF() {
            if (!state.excelLoaded && state.competencias.length === 0) {
                showToast('No hay datos cargados para exportar', 'error');
                return;
            }

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
            const pageW = 297;
            const pageH = 210;

            // Colors by level
            const levelColors = {
                'Superior Estratégico':   { bg: '#8B5CF6', text: '#FFFFFF' },
                'Superior Táctico':   { bg: '#1B3A5C', text: '#FFFFFF' },
                'Intermedio': { bg: '#C72028', text: '#FFFFFF' },
                'Inicial':    { bg: '#475569', text: '#FFFFFF' }
            };
            const transColor = { bg: '#0D9488', text: '#FFFFFF' }; // Teal for transversales

            const levelOrder = ['Superior Estratégico', 'Superior Táctico', 'Intermedio', 'Inicial'];

            // Layout constants — use full page
            const headerH = 17.5;
            const footerH = 10;
            const contentTop = headerH + 6;
            const contentBottom = pageH - footerH;
            const contentH = contentBottom - contentTop;
            const transversalPanelW = 48;
            const treeAreaLeft = transversalPanelW + 12;
            const treeAreaW = pageW - treeAreaLeft - 10;

            // Node dimensions
            const nodeW = 46;
            const nodeH = 22;
            // Fixed Y positions for each level (evenly distributed)
            const levelGap = (contentH - nodeH) / 3;
            const levelY = {};
            levelOrder.forEach((lvl, i) => {
                levelY[lvl] = contentTop + i * levelGap;
            });

            // Transversales from state
            const transversales = state.competenciasTransversales || [];

            // Helper: find comp by id
            function findComp(id) {
                return state.competencias.find(c => c.id === id);
            }
            function compName(comp) {
                return comp ? (comp.nombreNuevo || comp.nombre) : '???';
            }

            // Build tree from a Superior Estratégico comp downward
            function buildBranch(supEstComp) {
                const tree = { comp: supEstComp, level: 'Superior Estratégico', children: [] };

                const supTacticoConns = state.conexionesCompetencias.filter(cn => cn.idDestino === supEstComp.id && cn.nivelDestino === 'Superior Estratégico');
                supTacticoConns.forEach(cn => {
                    const supTacComp = findComp(cn.idOrigen);
                    if (!supTacComp || supTacComp.nivelNuevo !== 'Superior Táctico') return;
                    const supTacNode = { comp: supTacComp, level: 'Superior Táctico', children: [] };

                    const intConns = state.conexionesCompetencias.filter(cn2 => cn2.idDestino === supTacComp.id && cn2.nivelDestino === 'Superior Táctico');
                    intConns.forEach(cn2 => {
                        const intComp = findComp(cn2.idOrigen);
                        if (!intComp || intComp.nivelNuevo !== 'Intermedio') return;
                        const intNode = { comp: intComp, level: 'Intermedio', children: [] };

                        const iniConns = state.conexionesCompetencias.filter(cn3 => cn3.idDestino === intComp.id && cn3.nivelDestino === 'Intermedio');
                        iniConns.forEach(cn3 => {
                            const iniComp = findComp(cn3.idOrigen);
                            if (!iniComp || iniComp.nivelNuevo !== 'Inicial') return;
                            intNode.children.push({ comp: iniComp, level: 'Inicial', children: [] });
                        });

                        supTacNode.children.push(intNode);
                    });

                    tree.children.push(supTacNode);
                });

                return tree;
            }

            // Count total leaf-width of a node
            function treeWidth(node) {
                if (node.children.length === 0) return 1;
                return node.children.reduce((sum, ch) => sum + treeWidth(ch), 0);
            }

            // Hex to RGB
            function hexToRgb(hex) {
                const r = parseInt(hex.slice(1, 3), 16);
                const g = parseInt(hex.slice(3, 5), 16);
                const b = parseInt(hex.slice(5, 7), 16);
                return [r, g, b];
            }

            // Draw a rounded rectangle
            function drawRoundedRect(x, y, w, h, r, fillColor) {
                const rgb = hexToRgb(fillColor);
                doc.setFillColor(rgb[0], rgb[1], rgb[2]);
                doc.roundedRect(x, y, w, h, r, r, 'F');
            }

            // Draw text centered in a box with word-wrap
            function drawNodeText(text, x, y, w, h, textColor, fontSize) {
                const rgb = hexToRgb(textColor);
                doc.setTextColor(rgb[0], rgb[1], rgb[2]);
                doc.setFontSize(fontSize || 8);
                doc.setFont('helvetica', 'bold');

                const maxCharsPerLine = Math.floor(w / 2.2);
                const words = text.split(' ');
                const lines = [];
                let currentLine = '';
                words.forEach(word => {
                    if ((currentLine + ' ' + word).trim().length > maxCharsPerLine) {
                        if (currentLine) lines.push(currentLine.trim());
                        currentLine = word;
                    } else {
                        currentLine = (currentLine + ' ' + word).trim();
                    }
                });
                if (currentLine) lines.push(currentLine.trim());

                const lineHeight = (fontSize || 8) * 0.45;
                const totalTextH = lines.length * lineHeight;
                const startTextY = y + (h - totalTextH) / 2 + lineHeight * 0.7;

                lines.forEach((line, i) => {
                    doc.text(line, x + w / 2, startTextY + i * lineHeight, { align: 'center' });
                });
            }

            // Draw a node
            function drawNode(name, levelLabel, x, y, w, h, levelKey) {
                const colors = levelColors[levelKey] || levelColors['Inicial'];
                drawRoundedRect(x, y, w, h, 3, colors.bg);

                // Level label
                doc.setFontSize(5.5);
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(255, 255, 255);
                doc.text(levelLabel.toUpperCase(), x + w / 2, y + 4.5, { align: 'center' });

                // Comp name
                drawNodeText(name, x, y + 5, w, h - 6, colors.text, 7.5);
            }

            // Draw header
            function drawPageHeader(title, pageNum, totalPages) {
                const blueRgb = hexToRgb('#1B3A5C');
                doc.setFillColor(blueRgb[0], blueRgb[1], blueRgb[2]);
                doc.rect(0, 0, pageW, 16, 'F');

                const redRgb = hexToRgb('#C72028');
                doc.setFillColor(redRgb[0], redRgb[1], redRgb[2]);
                doc.rect(0, 16, pageW, 1.5, 'F');

                doc.setTextColor(255, 255, 255);
                doc.setFontSize(13);
                doc.setFont('helvetica', 'bold');
                doc.text('SALFA SUR', 10, 10.5);

                doc.setFontSize(10);
                doc.setFont('helvetica', 'normal');
                doc.text('  |  Dependencia de Competencias — ' + title, 42, 10.5);

                doc.setFontSize(8);
                doc.text(`Pág ${pageNum}/${totalPages}`, pageW - 10, 10.5, { align: 'right' });
            }

            // Draw transversales panel on the left — compact card design
            function drawTransversalesPanel() {
                const panelX = 6;
                const panelY = contentTop;
                const panelH = contentH;
                const innerW = transversalPanelW - 2;

                // Panel background with subtle shadow effect
                doc.setFillColor(248, 250, 252);
                doc.roundedRect(panelX, panelY, innerW, panelH, 4, 4, 'F');

                // Panel border
                doc.setDrawColor(209, 213, 219);
                doc.setLineWidth(0.4);
                doc.roundedRect(panelX, panelY, innerW, panelH, 4, 4, 'S');

                // Header bar
                const tealRgb = hexToRgb(transColor.bg);
                doc.setFillColor(tealRgb[0], tealRgb[1], tealRgb[2]);
                doc.roundedRect(panelX, panelY, innerW, 12, 4, 4, 'F');
                doc.rect(panelX, panelY + 8, innerW, 4, 'F');

                // Header text
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(6.5);
                doc.setFont('helvetica', 'bold');
                doc.text('COMPETENCIAS', panelX + innerW / 2, panelY + 5, { align: 'center' });
                doc.text('TRANSVERSALES', panelX + innerW / 2, panelY + 9, { align: 'center' });

                // Subtitle badge
                const badgeW = 38;
                const badgeX = panelX + (innerW - badgeW) / 2;
                const badgeY = panelY + 14.5;
                doc.setFillColor(204, 251, 241);
                doc.roundedRect(badgeX, badgeY, badgeW, 5, 2.5, 2.5, 'F');
                doc.setTextColor(tealRgb[0], tealRgb[1], tealRgb[2]);
                doc.setFontSize(5);
                doc.setFont('helvetica', 'bold');
                doc.text('Aplican a todos los niveles', panelX + innerW / 2, badgeY + 3.5, { align: 'center' });

                // Transversales list — compact cards
                const listStartY = panelY + 23;
                const availableH = panelH - 27;
                const cardGap = 2.5;
                const cardH = transversales.length > 0 ? Math.min(22, (availableH - (transversales.length - 1) * cardGap) / transversales.length) : 22;

                transversales.forEach((t, i) => {
                    const cardY = listStartY + i * (cardH + cardGap);

                    // Card background
                    doc.setFillColor(255, 255, 255);
                    doc.roundedRect(panelX + 3, cardY, innerW - 6, cardH, 2, 2, 'F');

                    // Left color accent bar
                    doc.setFillColor(tealRgb[0], tealRgb[1], tealRgb[2]);
                    doc.roundedRect(panelX + 3, cardY, 2, cardH, 1, 1, 'F');

                    // ID badge
                    doc.setFillColor(240, 253, 250);
                    doc.roundedRect(panelX + 7.5, cardY + 1.5, 10, 4, 1.5, 1.5, 'F');
                    doc.setTextColor(tealRgb[0], tealRgb[1], tealRgb[2]);
                    doc.setFontSize(4.5);
                    doc.setFont('helvetica', 'bold');
                    doc.text(t.id || '', panelX + 12.5, cardY + 4.2, { align: 'center' });

                    // Name text
                    doc.setTextColor(30, 41, 59);
                    doc.setFontSize(6);
                    doc.setFont('helvetica', 'bold');

                    const maxTextW = innerW - 14;
                    const splitLines = doc.splitTextToSize(t.nombre || '', maxTextW);
                    const nameStartY = cardY + 7.5;
                    splitLines.forEach((ln, li) => {
                        if (li < 3) { // max 3 lines
                            doc.text(ln, panelX + 7.5, nameStartY + li * 3.2);
                        }
                    });
                });
            }

            // Draw legend at footer
            function drawLegend() {
                const startX = 10;
                const startY = pageH - 8;
                let x = startX;

                levelOrder.forEach(level => {
                    const colors = levelColors[level];
                    const rgb = hexToRgb(colors.bg);
                    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
                    doc.rect(x, startY, 4, 4, 'F');
                    doc.setTextColor(60, 60, 60);
                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.text(level, x + 6, startY + 3);
                    x += 28;
                });

                // Transversal legend
                const tRgb = hexToRgb(transColor.bg);
                doc.setFillColor(tRgb[0], tRgb[1], tRgb[2]);
                doc.rect(x, startY, 4, 4, 'F');
                doc.setTextColor(60, 60, 60);
                doc.text('Transversal', x + 6, startY + 3);
            }

            // Position & draw tree with fixed level Y positions
            function layoutAndDraw(tree) {
                const nodeGap = 6;

                // Assign X positions recursively
                function assignPositions(node, startX) {
                    const width = treeWidth(node);
                    const totalW = width * (nodeW + nodeGap) - nodeGap;
                    const x = startX + totalW / 2 - nodeW / 2;
                    const y = levelY[node.level];
                    node._x = x;
                    node._y = y;
                    node._w = nodeW;
                    node._h = nodeH;

                    let childStartX = startX;
                    node.children.forEach(child => {
                        const childW = treeWidth(child) * (nodeW + nodeGap) - nodeGap;
                        assignPositions(child, childStartX);
                        childStartX += childW + nodeGap;
                    });
                }

                const totalWidth = treeWidth(tree) * (nodeW + nodeGap) - nodeGap;
                const treeStartX = treeAreaLeft + (treeAreaW - totalWidth) / 2;
                assignPositions(tree, Math.max(treeAreaLeft, treeStartX));

                // Draw connections (behind nodes)
                function drawConnections(node) {
                    node.children.forEach(child => {
                        const colors = levelColors[node.level] || levelColors['Superior Estratégico'];
                        const rgb = hexToRgb(colors.bg);
                        doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
                        doc.setLineWidth(0.6);

                        const fromX = node._x + node._w / 2;
                        const fromY = node._y + node._h;
                        const toX = child._x + child._w / 2;
                        const toY = child._y;
                        const midY = (fromY + toY) / 2;

                        doc.line(fromX, fromY, fromX, midY);
                        doc.line(fromX, midY, toX, midY);
                        doc.line(toX, midY, toX, toY);

                        drawConnections(child);
                    });
                }

                // Draw nodes
                function drawNodes(node) {
                    drawNode(compName(node.comp), node.level, node._x, node._y, node._w, node._h, node.level);
                    node.children.forEach(child => drawNodes(child));
                }

                drawConnections(tree);
                drawNodes(tree);
            }

            // Get all Superior Estratégico competencies
            const supEstComps = state.competencias.filter(c => c.nivelNuevo === 'Superior Estratégico' && c.estado !== 'Eliminada');

            if (supEstComps.length === 0) {
                showToast('No hay competencias Superior Estratégico para generar el diagrama', 'error');
                return;
            }

            // Build all branches
            const branches = supEstComps.map(c => buildBranch(c));
            const totalPages = branches.length;

            branches.forEach((tree, idx) => {
                if (idx > 0) doc.addPage();

                drawPageHeader(compName(tree.comp), idx + 1, totalPages);
                drawTransversalesPanel();

                if (tree.children.length === 0) {
                    // No connections — draw solo node centered in tree area
                    const soloX = treeAreaLeft + treeAreaW / 2 - 30;
                    drawNode(compName(tree.comp), 'Superior Estratégico', soloX, levelY['Superior Estratégico'], 60, 22, 'Superior Estratégico');

                    doc.setTextColor(120, 120, 120);
                    doc.setFontSize(9);
                    doc.setFont('helvetica', 'italic');
                    doc.text('Sin competencias conectadas en niveles inferiores', treeAreaLeft + treeAreaW / 2, levelY['Superior Táctico'] + 10, { align: 'center' });
                } else {
                    layoutAndDraw(tree);
                }

                drawLegend();
            });

            doc.save('Diagrama_Dependencia_Competencias_SalfaSur.pdf');
            showToast('Diagrama PDF exportado exitosamente', 'success');
        }

        // ─── DRAG & DROP SETUP ──────────────────────────────────────────────────────
        function setupDragDrop() {
            const dropZone = document.getElementById('dropZone');
            if (dropZone) {
                ['dragenter', 'dragover'].forEach(e => {
                    dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.add('dragover'); });
                });
                ['dragleave', 'drop'].forEach(e => {
                    dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.remove('dragover'); });
                });
                dropZone.addEventListener('drop', ev => {
                    const file = ev.dataTransfer.files[0];
                    if (file && file.name.endsWith('.xlsx')) loadExcel(file);
                    else showToast('Por favor selecciona un archivo .xlsx', 'error');
                });
            }
        }

        // ─── VIEW SWITCHING ─────────────────────────────────────────────────────────
        function switchView(viewId) {
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            document.getElementById('view-' + viewId).classList.add('active');
            document.querySelector(`.nav-item[data-view="${viewId}"]`).classList.add('active');

            if (viewId !== 'cargos' && state.selectedCargos && state.selectedCargos.size > 0) {
                state.selectedCargos.clear();
                updateBulkActionsBar();
            }

            // Re-render specific views when switching
            if (viewId === 'dashboard') renderDashboard();
            if (viewId === 'competencias') renderCompetenciasTable();
            if (viewId === 'cargos') renderCargosView();
            if (viewId === 'nuevo-sistema') renderNuevoSistema();
            if (viewId === 'transversales') renderTransversalesTable();
            if (viewId === 'asignacion') renderAsignacionView();
            if (viewId === 'perfiles') renderPerfiles();
        }

        function renderAll() {
            renderDashboard();
            renderCompetenciasTable();
            renderCargosView();
            renderNuevoSistema();
            renderTransversalesTable();
            renderAsignacionView();
            renderPerfiles();
            updateProposalButtonsVisibility();
        }

        // ─── DASHBOARD ──────────────────────────────────────────────────────────────
        function renderDashboard() {
            const total = state.competencias.length;
            const activas = state.competencias.filter(c => c.estado === 'Activa').length;
            const eliminadas = state.competencias.filter(c => c.estado === 'Eliminada').length;
            const modificadas = state.competencias.filter(c => c.estado === 'Modificada').length;
            const pendientes = state.competencias.filter(c => c.nivelNuevo === 'Pendiente' && c.estado !== 'Eliminada').length;
            const asignadasSupEst = state.competencias.filter(c => c.nivelNuevo === 'Superior Estratégico' && c.estado !== 'Eliminada').length;
            const asignadasSupTac = state.competencias.filter(c => c.nivelNuevo === 'Superior Táctico' && c.estado !== 'Eliminada').length;
            const asignadasInt = state.competencias.filter(c => c.nivelNuevo === 'Intermedio' && c.estado !== 'Eliminada').length;
            const asignadasIni = state.competencias.filter(c => c.nivelNuevo === 'Inicial' && c.estado !== 'Eliminada').length;
            const cargosAsignados = state.cargos.filter(c => c.nivelNuevo !== 'Pendiente').length;
            const totalCargos = state.cargos.length;

            // Update dynamic numbers
            const asignadas = asignadasSupEst + asignadasSupTac + asignadasInt + asignadasIni;
            document.getElementById('compCountDesc').textContent = asignadas;
            document.getElementById('nav-badge-comp').textContent = asignadas;

            document.getElementById('statsGrid').innerHTML = `
        <div class="stat-card" style="--accent:var(--status-active);cursor:pointer;" onclick="switchView('nuevo-sistema')">
            <div class="stat-icon" style="background:var(--status-active-bg);color:var(--status-active);">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <div class="stat-info">
                <div class="stat-label">Asignadas a Nivel</div>
                <div class="stat-value">${asignadasSupEst + asignadasSupTac + asignadasInt + asignadasIni}</div>
                <div class="stat-change" style="color:var(--status-active);">de ${total - eliminadas} activas</div>
            </div>
        </div>
        <div class="stat-card" style="--accent:var(--salfa-blue);cursor:pointer;" onclick="switchView('competencias')">
            <div class="stat-icon" style="background:var(--salfa-blue-50);color:var(--salfa-blue);">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </div>
            <div class="stat-info">
                <div class="stat-label">Total Competencias</div>
                <div class="stat-value">${total}</div>
            </div>
        </div>
        <div class="stat-card" style="--accent:var(--status-pending);cursor:pointer;" onclick="switchView('competencias')">
            <div class="stat-icon" style="background:var(--status-pending-bg);color:var(--status-pending);">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <div class="stat-info">
                <div class="stat-label">Pendientes</div>
                <div class="stat-value">${pendientes}</div>
            </div>
        </div>
        <div class="stat-card" style="--accent:var(--level-cardinal);cursor:pointer;" onclick="switchView('transversales')">
            <div class="stat-icon" style="background:var(--level-cardinal-bg);color:var(--level-cardinal);">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
            </div>
            <div class="stat-info">
                <div class="stat-label">Comp. Transversales</div>
                <div class="stat-value">${state.competenciasTransversales.length}</div>
                <div class="stat-change" style="color:var(--level-cardinal);">Nivel Cardinal</div>
            </div>
        </div>
        <div class="stat-card" style="--accent:var(--salfa-blue);cursor:pointer;" onclick="switchView('cargos')">
            <div class="stat-icon" style="background:var(--salfa-blue-50);color:var(--salfa-blue);">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <div class="stat-info">
                <div class="stat-label">Cargos Asignados</div>
                <div class="stat-value">${cargosAsignados}/${totalCargos}</div>
            </div>
        </div>
    `;

            // Progress by level
            const totalActive = total - eliminadas;
            document.getElementById('progressByLevel').innerHTML = `
        <div style="margin-bottom:20px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                <span style="font-size:13px;font-weight:600;color:var(--level-cardinal);">Superior Estratégico</span>
                <span style="font-size:13px;font-weight:600;color:var(--gray-500);">${asignadasSupEst}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${totalActive ? (asignadasSupEst / totalActive * 100) : 0}%;background:linear-gradient(90deg,#7C3AED,#8B5CF6);"></div></div>
        </div>
        <div style="margin-bottom:20px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                <span style="font-size:13px;font-weight:600;color:var(--level-superior);">Superior Táctico</span>
                <span style="font-size:13px;font-weight:600;color:var(--gray-500);">${asignadasSupTac}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${totalActive ? (asignadasSupTac / totalActive * 100) : 0}%;background:linear-gradient(90deg,var(--salfa-blue-dark),var(--salfa-blue));"></div></div>
        </div>
        <div style="margin-bottom:20px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                <span style="font-size:13px;font-weight:600;color:var(--level-intermedio);">Intermedio</span>
                <span style="font-size:13px;font-weight:600;color:var(--gray-500);">${asignadasInt}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${totalActive ? (asignadasInt / totalActive * 100) : 0}%;background:linear-gradient(90deg,var(--salfa-red-dark),var(--salfa-red));"></div></div>
        </div>
        <div style="margin-bottom:20px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                <span style="font-size:13px;font-weight:600;color:var(--level-inicial);">Inicial</span>
                <span style="font-size:13px;font-weight:600;color:var(--gray-500);">${asignadasIni}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${totalActive ? (asignadasIni / totalActive * 100) : 0}%;background:linear-gradient(90deg,#334155,#475569);"></div></div>
        </div>
        <div>
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                <span style="font-size:13px;font-weight:600;color:var(--status-pending);">Pendientes</span>
                <span style="font-size:13px;font-weight:600;color:var(--gray-500);">${pendientes}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${totalActive ? (pendientes / totalActive * 100) : 0}%;background:linear-gradient(90deg,#D97706,#F59E0B);"></div></div>
        </div>
    `;

            // Eliminated list
            const elimComps = state.competencias.filter(c => c.estado === 'Eliminada');
            document.getElementById('eliminatedCount').textContent = elimComps.length;
            document.getElementById('eliminatedList').innerHTML = elimComps.length === 0
                ? '<div style="text-align:center;color:var(--gray-400);padding:20px;font-size:13px;">No hay competencias eliminadas</div>'
                : elimComps.map(c => `
            <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid var(--gray-100);">
                <span class="comp-num" style="width:32px;height:32px;font-size:11px;background:var(--status-eliminated-bg);color:var(--status-eliminated);border-color:var(--status-eliminated);">${c.id}</span>
                <div style="flex:1;">
                    <div style="font-size:13px;font-weight:600;color:var(--gray-700);text-decoration:line-through;">${c.nombre}</div>
                    <div style="font-size:11px;color:var(--gray-400);margin-top:2px;">${c.justificacion}</div>
                </div>
                <button class="btn btn-sm btn-ghost" onclick="openRestoreModal('${c.id}')" title="Restaurar">&#x21ba;</button>
            </div>
        `).join('');
        }

        // ─── COMPETENCIAS TABLE ─────────────────────────────────────────────────────
        function renderCompetenciasTable() {
            filterCompetencias();
        }

        function filterCompetencias() {
            const search = (document.getElementById('searchComp').value || '').toLowerCase();
            const fromVal = document.getElementById('rangeFrom').value;
            const toVal = document.getElementById('rangeTo').value;
            const from = fromVal !== '' ? parseFloat(fromVal) : -Infinity;
            const to = toVal !== '' ? parseFloat(toVal) : Infinity;
            const estado = document.getElementById('filterEstado').value;
            const nivel = document.getElementById('filterNivel').value;

            const filtered = state.competencias.filter(c => {
                const numId = parseFloat(c.id.replace(/[ab]$/, ''));
                if (!isNaN(numId) && (numId < from || numId > to)) return false;
                if (search && !c.nombre.toLowerCase().includes(search)) return false;
                if (estado && c.estado !== estado) return false;
                if (nivel && c.nivelNuevo !== nivel) return false;
                return true;
            });

            const tbody = document.getElementById('compTableBody');
            tbody.innerHTML = filtered.map(c => {
                const rowClass = c.estado === 'Eliminada' ? 'row-eliminated' : '';
                const estadoBadge = getBadgeHtml(c.estado);
                const nivelBadge = getNivelBadgeHtml(c.nivelNuevo);
                const displayName = c.nombreNuevo ? `<span style="text-decoration:line-through;opacity:0.5;">${c.nombre}</span><br><span style="color:var(--status-modified);">${c.nombreNuevo}</span>` : c.nombre;

                return `<tr class="${rowClass}">
            <td style="font-weight:700;color:var(--gray-500);text-align:center;">${c.id}</td>
            <td style="font-weight:600;">${displayName}</td>
            <td>${nivelBadge}</td>
            <td>${estadoBadge}</td>
            <td>
                <div style="display:flex;gap:4px;">
                    ${c.estado !== 'Eliminada' ? `
                        <button class="comp-action-btn" onclick="openAssignModal('${c.id}')" title="Asignar nivel">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/></svg>
                        </button>
                        <button class="comp-action-btn" onclick="openModifyModal('${c.id}')" title="Modificar">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                        </button>
                        <button class="comp-action-btn" onclick="openEliminateModal('${c.id}')" title="Eliminar" style="color:var(--status-eliminated);">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    ` : `
                        <button class="comp-action-btn" onclick="openRestoreModal('${c.id}')" title="Restaurar" style="color:var(--status-active);">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
                        </button>
                    `}
                </div>
            </td>
        </tr>`;
            }).join('');

            document.getElementById('compCount').textContent = `Mostrando ${filtered.length} de ${state.competencias.length} competencias`;
        }

        function resetFilters() {
            document.getElementById('searchComp').value = '';
            initializeRangeFilters();
            document.getElementById('filterEstado').value = '';
            document.getElementById('filterNivel').value = '';
            filterCompetencias();
        }

        // ─── CARGOS VIEW ────────────────────────────────────────────────────────────
        function renderCargosView() {
            const unassigned = state.cargos.filter(c => c.nivelNuevo === 'Pendiente');
            const supEstrategico = state.cargos.filter(c => c.nivelNuevo === 'Superior Estratégico');
            const supTactico = state.cargos.filter(c => c.nivelNuevo === 'Superior Táctico');
            const intermedio = state.cargos.filter(c => c.nivelNuevo === 'Intermedio');
            const inicial = state.cargos.filter(c => c.nivelNuevo === 'Inicial');

            document.getElementById('unassignedCargosCount').textContent = unassigned.length;
            document.getElementById('cargosUnassigned').innerHTML = unassigned.map(c => createCargoChip(c, true)).join('') || '<span style="font-size:12px;color:var(--gray-400);padding:8px;">Todos los cargos están asignados</span>';
            document.getElementById('cargosSupEstrategico').innerHTML = supEstrategico.map(c => createCargoChip(c, false)).join('') || '<div class="level-empty">Arrastra cargos aquí</div>';
            document.getElementById('cargosSupTactico').innerHTML = supTactico.map(c => createCargoChip(c, false)).join('') || '<div class="level-empty">Arrastra cargos aquí</div>';
            document.getElementById('cargosIntermedio').innerHTML = intermedio.map(c => createCargoChip(c, false)).join('') || '<div class="level-empty">Arrastra cargos aquí</div>';
            document.getElementById('cargosInicial').innerHTML = inicial.map(c => createCargoChip(c, false)).join('') || '<div class="level-empty">Arrastra cargos aquí</div>';

            document.getElementById('cargosSupEstrategicoCount').textContent = supEstrategico.length;
            document.getElementById('cargosSupTacticoCount').textContent = supTactico.length;
            document.getElementById('cargosIntermedioCount').textContent = intermedio.length;
            document.getElementById('cargosInicialCount').textContent = inicial.length;

            // Setup drag-and-drop on level pools
            setupCargoDragDrop();
        }

        function createCargoChip(cargo, showAssign) {
            let assignBtns = '';
            if (showAssign) {
                assignBtns = `
            <button class="chip-remove" onclick="assignCargoToLevel('${cargo.idCargo}','Superior Estratégico')" title="Superior Estratégico" style="background:var(--level-cardinal-bg);color:var(--level-cardinal);font-size:8px;width:20px;height:20px;font-weight:700;">C</button>
            <button class="chip-remove" onclick="assignCargoToLevel('${cargo.idCargo}','Superior Táctico')" title="Superior Táctico" style="background:var(--salfa-blue-50);color:var(--salfa-blue);font-size:8px;width:20px;height:20px;font-weight:700;">S</button>
            <button class="chip-remove" onclick="assignCargoToLevel('${cargo.idCargo}','Intermedio')" title="Intermedio" style="background:var(--salfa-red-50);color:var(--salfa-red);font-size:8px;width:20px;height:20px;font-weight:700;">M</button>
            <button class="chip-remove" onclick="assignCargoToLevel('${cargo.idCargo}','Inicial')" title="Inicial" style="background:var(--level-inicial-bg);color:var(--level-inicial);font-size:8px;width:20px;height:20px;font-weight:700;">I</button>
        `;
            } else {
                assignBtns = `<button class="chip-remove" onclick="unassignCargo('${cargo.idCargo}')" title="Quitar">&times;</button>`;
            }

            const isSelected = state.selectedCargos && state.selectedCargos.has(cargo.idCargo);
            const selectedStyle = isSelected ? 'border: 2px solid var(--salfa-blue); background: #f0f7fc;' : '';

            return `<div class="cargo-chip" draggable="true" data-cargo-id="${cargo.idCargo}" ondblclick="openEditCargoModal('${cargo.idCargo}')" title="Doble clic para editar" style="${selectedStyle}">
        <input type="checkbox" class="cargo-checkbox" ${isSelected ? 'checked' : ''} onclick="toggleCargoSelection(event, '${cargo.idCargo}')" style="margin-right: 8px; cursor: pointer;">
        <span style="max-width:160px;overflow:hidden;text-overflow:ellipsis;">${cargo.nombre}</span>
        <span style="font-size:10px;color:var(--gray-400);">(${cargo.categoriaAntigua || 'Sin categoría'})</span>
        ${assignBtns}
    </div>`;
        }

        function assignCargoToLevel(cargoId, level) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            if (cargo) {
                cargo.nivelNuevo = level;

                // Clean assignments not belonging to the new level
                state.asignacionCompCargos = state.asignacionCompCargos.filter(a => {
                    if (a.idCargo !== cargoId) return true;
                    const comp = state.competencias.find(comp => comp.id === a.idComp);
                    return comp && comp.nivelNuevo === level;
                });

                renderCargosView();
                showToast(`${cargo.nombre} asignado a nivel ${level}`, 'success');

                // If showing in assignments view, re-render
                if (state.currentAsignacionCargoId === cargoId) {
                    renderCargoCompetencyPanel(cargoId);
                }
            }
        }

        // ─── DRAG & DROP FOR CARGOS ──────────────────────────────────────────────────
        function unassignCargo(cargoId) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            if (cargo) {
                cargo.nivelNuevo = 'Pendiente';
                state.asignacionCompCargos = state.asignacionCompCargos.filter(a => a.idCargo !== cargoId);
                renderCargosView();
                showToast(`${cargo.nombre} desasignado`, 'info');

                if (state.currentAsignacionCargoId === cargoId) {
                    state.currentAsignacionCargoId = null;
                    document.getElementById('asignacionTitle').textContent = 'Selecciona un cargo';
                    document.getElementById('asignacionBadge').style.display = 'none';
                    document.getElementById('asignacionCompPanel').innerHTML = `
                <div class="empty-state">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
                    <h3>Selecciona un cargo</h3>
                    <p>Elige un cargo del panel izquierdo para ver y asignar competencias de su nivel.</p>
                </div>
            `;
                }
            }
        }

        function setupCargoDragDrop() {
            document.querySelectorAll('.cargo-chip[draggable]').forEach(chip => {
                if (chip.dataset.dragBound) return;
                chip.dataset.dragBound = 'true';
                chip.addEventListener('dragstart', e => {
                    e.dataTransfer.setData('text/plain', chip.dataset.cargoId);
                    chip.classList.add('dragging');
                });
                chip.addEventListener('dragend', e => {
                    chip.classList.remove('dragging');
                });
            });

            document.querySelectorAll('.cargo-pool[data-level]').forEach(pool => {
                if (pool.dataset.dropBound) return;
                pool.dataset.dropBound = 'true';
                pool.addEventListener('dragover', e => {
                    e.preventDefault();
                    pool.classList.add('drop-active');
                });
                pool.addEventListener('dragleave', e => {
                    pool.classList.remove('drop-active');
                });
                pool.addEventListener('drop', e => {
                    e.preventDefault();
                    pool.classList.remove('drop-active');
                    const cargoId = e.dataTransfer.getData('text/plain');
                    const level = pool.dataset.level;
                    if (cargoId && level) {
                        assignCargoToLevel(cargoId, level);
                    }
                });
            });
        }

        // ─── NUEVO SISTEMA ──────────────────────────────────────────────────────────
        function renderNuevoSistema() {
            const levels = ['Superior Estratégico', 'Superior Táctico', 'Intermedio', 'Inicial'];
            const levelClasses = { 'Superior Estratégico': 'cardinal', 'Superior Táctico': 'superior', 'Intermedio': 'intermedio', 'Inicial': 'inicial' };
            const levelDescs = {
                'Superior Estratégico': 'Gerencias Corporativas y de Sucursales',
                'Superior Táctico': 'Jefaturas Corporativas y de Sucursal',
                'Intermedio': 'Supervisores, Analistas, Administrativos, Ventas y Producción',
                'Inicial': 'Auxiliares'
            };
            const levelStyles = {
                'Superior Estratégico': 'background: linear-gradient(135deg, #7C3AED, #8B5CF6);',
                'Superior Táctico': '',
                'Intermedio': '',
                'Inicial': ''
            };

            const grid = document.getElementById('nuevoSistemaGrid');
            grid.innerHTML = levels.map(level => {
                const comps = state.competencias.filter(c => c.nivelNuevo === level && c.estado !== 'Eliminada');
                const cardsHtml = comps.length === 0
                    ? '<div class="level-empty">No hay competencias asignadas a este nivel</div>'
                    : comps.map(c => {
                        const connOut = state.conexionesCompetencias.filter(cn => cn.idOrigen === c.id).length;
                        const connIn = state.conexionesCompetencias.filter(cn => cn.idDestino === c.id).length;
                        const isOrphan = connOut === 0 && connIn === 0;
                        const isSource = state.connectionSource === c.id;
                        const sourceClass = isSource ? 'connection-source' : '';
                        const targetClass = state.connectionMode && state.connectionSource && !isSource && state.competencias.find(sc => sc.id === state.connectionSource)?.nivelNuevo !== level ? 'connection-target-available' : '';

                        let indicatorsHtml = '<div class="conn-indicators">';
                        if (connOut > 0) indicatorsHtml += `<span class="conn-indicator conn-out">↗${connOut}</span>`;
                        if (connIn > 0) indicatorsHtml += `<span class="conn-indicator conn-in">↙${connIn}</span>`;
                        if (isOrphan) indicatorsHtml += '<span class="conn-indicator conn-orphan">⚠ Sin conexiones</span>';
                        indicatorsHtml += '</div>';

                        return `
                <div class="comp-card ${sourceClass} ${targetClass}" data-comp-id="${c.id}" data-comp-level="${level}"
                     onclick="handleCompCardClick('${c.id}','${level}')"
                     onmouseenter="handleCompCardHover('${c.id}')"
                     onmouseleave="handleCompCardHoverEnd()">
                    <div class="comp-num">${c.id}</div>
                    <div class="comp-info">
                        <div class="comp-name">${c.nombreNuevo || c.nombre}</div>
                        ${indicatorsHtml}
                    </div>
                    <div class="comp-actions admin-only">
                        <button class="comp-action-btn" onclick="event.stopPropagation();openModifyModal('${c.id}')" title="Editar competencia">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                        </button>
                        <button class="comp-action-btn" onclick="event.stopPropagation();openAssignModal('${c.id}')" title="Cambiar nivel">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/></svg>
                        </button>
                    </div>
                </div>
            `}).join('');

                return `
            <div class="level-column">
                <div class="level-header ${levelClasses[level]}" style="${levelStyles[level] || ''}">
                    <div>
                        <div class="level-title">${level}</div>
                        <div class="level-subtitle">${levelDescs[level]}</div>
                    </div>
                    <span class="level-count">${comps.length}</span>
                </div>
                <div class="level-body">${cardsHtml}</div>
            </div>
        `;
            }).join('');

            // Render connection lines after DOM is ready
            requestAnimationFrame(() => renderConnectionLines());
        }

        // ─── CONNECTION SYSTEM ──────────────────────────────────────────────────────
        function toggleConnectionMode() {
            state.connectionMode = !state.connectionMode;
            state.connectionSource = null;
            const btn = document.getElementById('btnConnectionMode');
            const label = document.getElementById('connectionModeLabel');
            if (state.connectionMode) {
                btn.classList.add('active');
                label.textContent = 'Conexión Activa ●';
                showToast('Modo conexión activado: haz click en una competencia de origen, luego en una de destino', 'info');
            } else {
                btn.classList.remove('active');
                label.textContent = 'Modo Conexión';
            }
            renderNuevoSistema();
        }

        function handleCompCardClick(compId, level) {
            if (!state.connectionMode) return;

            if (!state.connectionSource) {
                // Select source
                state.connectionSource = compId;
                renderNuevoSistema();
            } else if (state.connectionSource === compId) {
                // Deselect source
                state.connectionSource = null;
                renderNuevoSistema();
            } else {
                // Create connection
                const sourceComp = state.competencias.find(c => c.id === state.connectionSource);
                const destComp = state.competencias.find(c => c.id === compId);
                if (!sourceComp || !destComp) return;

                if (sourceComp.nivelNuevo === destComp.nivelNuevo) {
                    showToast('No puedes conectar competencias del mismo nivel', 'error');
                    return;
                }

                // Check if connection already exists
                const exists = state.conexionesCompetencias.some(cn =>
                    (cn.idOrigen === state.connectionSource && cn.idDestino === compId) ||
                    (cn.idOrigen === compId && cn.idDestino === state.connectionSource)
                );
                if (exists) {
                    showToast('Esta conexión ya existe', 'error');
                    state.connectionSource = null;
                    renderNuevoSistema();
                    return;
                }

                // Determine direction: lower level -> higher level
                const levelOrder = { 'Inicial': 1, 'Intermedio': 2, 'Superior Táctico': 3, 'Superior Estratégico': 4 };

                if (Math.abs(levelOrder[sourceComp.nivelNuevo] - levelOrder[destComp.nivelNuevo]) !== 1) {
                    showToast('Solo puedes conectar competencias de niveles jerárquicos adyacentes.', 'error');
                    state.connectionSource = null;
                    renderNuevoSistema();
                    return;
                }
                let origen, destino;
                if (levelOrder[sourceComp.nivelNuevo] < levelOrder[destComp.nivelNuevo]) {
                    origen = sourceComp;
                    destino = destComp;
                } else {
                    origen = destComp;
                    destino = sourceComp;
                }

                state.conexionesCompetencias.push({
                    idOrigen: origen.id,
                    nivelOrigen: origen.nivelNuevo,
                    idDestino: destino.id,
                    nivelDestino: destino.nivelNuevo
                });

                state.connectionSource = null;
                showToast(`Conexión creada: "${origen.nombreNuevo || origen.nombre}" → "${destino.nombreNuevo || destino.nombre}"`, 'success');
                renderNuevoSistema();
            }
        }

        function deleteConnection(idOrigen, idDestino) {
            state.conexionesCompetencias = state.conexionesCompetencias.filter(cn =>
                !(cn.idOrigen === idOrigen && cn.idDestino === idDestino)
            );
            showToast('Conexión eliminada', 'info');
            renderNuevoSistema();
        }

        function handleCompCardHover(compId) {
            if (state.connectionMode) return;

            const hasConnections = state.conexionesCompetencias.some(cn => cn.idOrigen === compId || cn.idDestino === compId);
            if (!hasConnections) return;

            const relatedIds = new Set();
            const queue = [compId];
            relatedIds.add(compId);

            while(queue.length > 0) {
                const current = queue.shift();
                state.conexionesCompetencias.forEach(cn => {
                    if (cn.idOrigen === current && !relatedIds.has(cn.idDestino)) {
                        relatedIds.add(cn.idDestino);
                        queue.push(cn.idDestino);
                    }
                    if (cn.idDestino === current && !relatedIds.has(cn.idOrigen)) {
                        relatedIds.add(cn.idOrigen);
                        queue.push(cn.idOrigen);
                    }
                });
            }

            document.querySelectorAll('.comp-card[data-comp-id]').forEach(card => {
                if (relatedIds.has(card.dataset.compId)) {
                    card.classList.add('comp-highlighted');
                    card.classList.remove('comp-dimmed');
                } else {
                    card.classList.add('comp-dimmed');
                    card.classList.remove('comp-highlighted');
                }
            });

            document.querySelectorAll('.connection-line').forEach(line => {
                if (relatedIds.has(line.dataset.origen) && relatedIds.has(line.dataset.destino)) {
                    line.classList.add('highlighted');
                    line.classList.remove('dimmed');
                } else {
                    line.classList.add('dimmed');
                    line.classList.remove('highlighted');
                }
            });
        }

        function handleCompCardHoverEnd() {
            if (state.connectionMode) return;
            document.querySelectorAll('.comp-card[data-comp-id]').forEach(card => {
                card.classList.remove('comp-highlighted', 'comp-dimmed');
            });
            document.querySelectorAll('.connection-line').forEach(line => {
                line.classList.remove('highlighted', 'dimmed');
            });
        }

        function renderConnectionLines() {
            const svg = document.getElementById('connectionsSvg');
            if (!svg) return;
            const wrapper = document.getElementById('nuevoSistemaWrapper');
            if (!wrapper) return;

            // Set SVG dimensions
            const wrapperRect = wrapper.getBoundingClientRect();
            svg.setAttribute('width', wrapper.offsetWidth);
            svg.setAttribute('height', wrapper.offsetHeight);
            svg.style.width = wrapper.offsetWidth + 'px';
            svg.style.height = wrapper.offsetHeight + 'px';

            const levelColorClass = {
                'Superior Estratégico': 'cardinal-line',
                'Superior Táctico': 'superior-line',
                'Intermedio': 'intermedio-line',
                'Inicial': 'inicial-line'
            };

            let svgContent = '';

            state.conexionesCompetencias.forEach(cn => {
                const sourceCard = wrapper.querySelector(`.comp-card[data-comp-id="${cn.idOrigen}"]`);
                const destCard = wrapper.querySelector(`.comp-card[data-comp-id="${cn.idDestino}"]`);
                if (!sourceCard || !destCard) return;

                const sRect = sourceCard.getBoundingClientRect();
                const dRect = destCard.getBoundingClientRect();
                const wRect = wrapper.getBoundingClientRect();

                const x1 = sRect.right - wRect.left;
                const y1 = sRect.top + sRect.height / 2 - wRect.top;
                const x2 = dRect.left - wRect.left;
                const y2 = dRect.top + dRect.height / 2 - wRect.top;

                let sx, sy, dx, dy;
                if (x1 < x2) {
                    sx = x1; sy = y1; dx = x2; dy = y2;
                } else {
                    sx = sRect.left - wRect.left; sy = y1;
                    dx = dRect.right - wRect.left; dy = y2;
                }

                // Anti-entangling: offset control points per connection index
                const connIndex = state.conexionesCompetencias.indexOf(cn);
                const offsetY = (connIndex % 5) * 12 - 24;
                const cpx1 = sx + (dx - sx) * 0.35;
                const cpx2 = sx + (dx - sx) * 0.65;
                const colorClass = levelColorClass[cn.nivelOrigen] || 'inicial-line';

                svgContent += `<path class="connection-line ${colorClass}" 
            d="M ${sx} ${sy} C ${cpx1} ${sy + offsetY}, ${cpx2} ${dy + offsetY}, ${dx} ${dy}"
            data-origen="${cn.idOrigen}" data-destino="${cn.idDestino}"/>`;

                const midX = (sx + dx) / 2;
                const midY = (sy + dy) / 2;
                svgContent += `<g class="connection-delete-group" onclick="event.stopPropagation();deleteConnection('${cn.idOrigen}','${cn.idDestino}')">
            <circle cx="${midX}" cy="${midY}" r="10" class="connection-delete-btn"/>
            <text x="${midX}" y="${midY}" text-anchor="middle" dominant-baseline="central" 
                  style="fill:var(--status-eliminated);font-size:12px;font-weight:700;pointer-events:none;opacity:0;cursor:pointer;" 
                  class="connection-delete-text">✕</text>
        </g>`;
            });

            svg.innerHTML = svgContent;

            svg.querySelectorAll('.connection-delete-group').forEach(g => {
                const text = g.querySelector('.connection-delete-text');
                g.addEventListener('mouseenter', () => { if (text) text.style.opacity = '1'; });
                g.addEventListener('mouseleave', () => { if (text) text.style.opacity = '0'; });
            });
        }

        window.addEventListener('resize', () => {
            if (document.getElementById('view-nuevo-sistema')?.classList.contains('active')) {
                requestAnimationFrame(() => renderConnectionLines());
            }
        });

        // ─── 3D VISUALIZATION ───────────────────────────────────────────────────────
        let scene3D, camera3D, renderer3D, controls3D, animFrame3D;
        let nodeMeshes3D = [];

        function open3DVisualization() {
            if (!state.excelLoaded && state.competencias.length === 0) {
                showToast('No hay datos cargados', 'error');
                return;
            }
            document.getElementById('modal3D').classList.add('open');
            setTimeout(() => init3DScene(), 100);
        }

        function toggleTheme3D() {
            state.theme3D = state.theme3D === 'light' ? 'dark' : 'light';
            init3DScene(true);
        }

        function toggleFullscreen3D() {
            const elem = document.getElementById('modal3D');
            if (!document.fullscreenElement) {
                elem.requestFullscreen().catch(err => {
                    showToast(`Error de pantalla completa: ${err.message}`, 'error');
                });
            } else {
                document.exitFullscreen();
            }
        }

        function close3DVisualization() {
            document.getElementById('modal3D').classList.remove('open');
            if (animFrame3D) {
                cancelAnimationFrame(animFrame3D);
                animFrame3D = null;
            }
            state.selectedNode3D = null;
        }

        function disposeMaterial(mat) {
            if (!mat) return;
            if (mat.map) mat.map.dispose();
            if (mat.lightMap) mat.lightMap.dispose();
            if (mat.bumpMap) mat.bumpMap.dispose();
            if (mat.normalMap) mat.normalMap.dispose();
            if (mat.specularMap) mat.specularMap.dispose();
            if (mat.envMap) mat.envMap.dispose();
            mat.dispose();
        }

        function dispose3DScene() {
            if (typeof animFrame3D !== 'undefined' && animFrame3D) {
                cancelAnimationFrame(animFrame3D);
                animFrame3D = null;
            }
            if (!scene3D) return;
            scene3D.traverse(object => {
                if (!object.isMesh && !object.isSprite && !object.isLine) return;
                if (object.geometry) object.geometry.dispose();
                if (object.material) {
                    if (Array.isArray(object.material)) {
                        object.material.forEach(mat => disposeMaterial(mat));
                    } else {
                        disposeMaterial(object.material);
                    }
                }
            });
            const canvas = document.querySelector('#canvas3DWrapper canvas');
            if (canvas) canvas.remove();
            nodeMeshes3D = [];
            if (renderer3D) {
                renderer3D.dispose();
                // do NOT force context loss to avoid freezes
            }
        }

        function init3DScene(preserveCamera = false) {
            const wrapper = document.getElementById('canvas3DWrapper');
            const w = wrapper.clientWidth;
            const h = wrapper.clientHeight;

            let oldCamPos = null;
            let oldCamTarget = null;
            if (preserveCamera && camera3D && controls3D) {
                oldCamPos = camera3D.position.clone();
                oldCamTarget = controls3D.target.clone();
            }

            dispose3DScene();

            const isLight = state.theme3D === 'light';

            // Scene
            scene3D = new THREE.Scene();
            scene3D.background = new THREE.Color(isLight ? 0xF8FAFC : 0x0a0a1a);
            scene3D.fog = new THREE.FogExp2(isLight ? 0xF8FAFC : 0x0a0a1a, 0.005);

            // Camera
            camera3D = new THREE.PerspectiveCamera(60, w / h, 0.1, 1000);
            if (oldCamPos) {
                camera3D.position.copy(oldCamPos);
            } else {
                camera3D.position.set(0, 40, 100);
            }

            // Renderer
            renderer3D = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer3D.setSize(w, h);
            renderer3D.setPixelRatio(window.devicePixelRatio);
            wrapper.appendChild(renderer3D.domElement);

            // Controls
            controls3D = new THREE.OrbitControls(camera3D, renderer3D.domElement);
            controls3D.enableDamping = true;
            controls3D.dampingFactor = 0.05;
            if (oldCamTarget) {
                controls3D.target.copy(oldCamTarget);
            } else {
                controls3D.target.set(0, 30, 0);
            }
            controls3D.update();

            // Lights
            const ambientLight = new THREE.AmbientLight(0xffffff, isLight ? 0.7 : 0.4);
            scene3D.add(ambientLight);
            const dirLight = new THREE.DirectionalLight(0xffffff, isLight ? 0.4 : 0.8);
            dirLight.position.set(30, 50, 30);
            scene3D.add(dirLight);

            const levels = ['Inicial', 'Intermedio', 'Superior Táctico', 'Superior Estratégico'];
            const levelColors = {
                'Superior Estratégico': 0x8B5CF6,
                'Superior Táctico': 0x1B3A5C,
                'Intermedio': 0xC72028,
                'Inicial': 0x475569
            };
            // Ampliación del espaciado vertical
            const levelY = { 'Inicial': 0, 'Intermedio': 30, 'Superior Táctico': 60, 'Superior Estratégico': 90 };

            nodeMeshes3D = [];

            // Nodos tipo Tarjeta en Canvas (HDPI + Multilínea)
            function drawRoundRect(ctx, x, y, width, height, radius) {
                ctx.beginPath();
                ctx.moveTo(x + radius, y);
                ctx.lineTo(x + width - radius, y);
                ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
                ctx.lineTo(x + width, y + height - radius);
                ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
                ctx.lineTo(x + radius, y + height);
                ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
                ctx.lineTo(x, y + radius);
                ctx.quadraticCurveTo(x, y, x + radius, y);
                ctx.closePath();
            }

            function createTextSprite(message, colorHex, isSelected, isLabel = false) {
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                canvas.width = 1024;
                canvas.height = 256;
                
                context.fillStyle = isSelected ? (isLight ? '#FEF3C7' : 'rgba(255, 250, 200, 1)') : (isLight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.95)');
                
                if (!isLabel) {
                    // Aprovechar más espacio de la tarjeta reduciendo padding visual
                    drawRoundRect(context, 8, 8, 1008, 240, 48);
                    context.fill();
                    context.lineWidth = isSelected ? 24 : 16;
                    context.strokeStyle = isSelected ? '#F59E0B' : '#' + colorHex.toString(16).padStart(6, '0');
                    context.stroke();
                }

                context.font = isLabel ? "bold 110px Inter, sans-serif" : "bold 64px Inter, sans-serif";
                context.fillStyle = isLabel ? '#' + colorHex.toString(16).padStart(6, '0') : "#1E293B";
                context.textAlign = "center";
                context.textBaseline = "middle";
                
                if (!isLabel && message.length > 20) {
                    const words = message.split(' ');
                    if (words.length > 1) {
                        let mid = Math.floor(words.length / 2);
                        let line1 = words.slice(0, mid).join(' ');
                        let line2 = words.slice(mid).join(' ');
                        if(line1.length > 28) { line1 = line1.substring(0, 25) + '...'; line2 = ''; }
                        if(line2.length > 28) { line2 = line2.substring(0, 25) + '...'; }
                        context.fillText(line1, canvas.width / 2, canvas.height / 2 - 36);
                        context.fillText(line2, canvas.width / 2, canvas.height / 2 + 36);
                    } else {
                        context.fillText(message.substring(0, 37) + '...', canvas.width / 2, canvas.height / 2);
                    }
                } else {
                    let text = message.length > 40 ? message.substring(0, 37) + '...' : message;
                    context.fillText(text, canvas.width / 2, canvas.height / 2);
                }

                const texture = new THREE.CanvasTexture(canvas);
                texture.minFilter = THREE.LinearFilter;
                const spriteMaterial = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: isLabel ? (isLight ? 0.3 : 0.5) : 1 });
                const sprite = new THREE.Sprite(spriteMaterial);
                sprite.scale.set(18, 4.5, 1);
                return sprite;
            }

            // Anillos Guía de Nivel en lugar de Planos
            levels.forEach(level => {
                const ringGeo = new THREE.RingGeometry(50, 50.5, 64);
                const ringMat = new THREE.MeshBasicMaterial({
                    color: levelColors[level],
                    transparent: true,
                    opacity: isLight ? 0.2 : 0.4,
                    side: THREE.DoubleSide
                });
                const ring = new THREE.Mesh(ringGeo, ringMat);
                ring.rotation.x = -Math.PI / 2;
                ring.position.y = levelY[level];
                scene3D.add(ring);

                const lvlSprite = createTextSprite(`Nivel ${level}`, levelColors[level], false, true);
                lvlSprite.position.set(55, levelY[level] + 2, 0);
                lvlSprite.scale.set(30, 7.5, 1);
                scene3D.add(lvlSprite);
            });

            // Jerarquía y Grafo
            const compMap = {};
            state.competencias.forEach(c => {
                if(c.estado !== 'Eliminada') {
                    // Posición inicial aleatoria o persistida
                    if (c._x === undefined || c._z === undefined) {
                        c._x = (Math.random() - 0.5) * 40;
                        c._z = (Math.random() - 0.5) * 40;
                    }
                    compMap[c.id] = { 
                        ...c, 
                        children: [], parents: [], 
                        supEstrategicos: new Set()
                    };
                }
            });

            state.conexionesCompetencias.forEach(cn => {
                if(compMap[cn.idOrigen] && compMap[cn.idDestino]) {
                    const origLvl = levels.indexOf(cn.nivelOrigen);
                    const destLvl = levels.indexOf(cn.nivelDestino);
                    if(origLvl < destLvl) {
                        compMap[cn.idDestino].children.push(cn.idOrigen);
                        compMap[cn.idOrigen].parents.push(cn.idDestino);
                    } else {
                        compMap[cn.idOrigen].children.push(cn.idDestino);
                        compMap[cn.idDestino].parents.push(cn.idOrigen);
                    }
                }
            });

            // DFS para propagar linaje (sup. estratégicos) hacia abajo
            const supEstIds = Object.keys(compMap).filter(id => compMap[id].nivelNuevo === 'Superior Estratégico');
            supEstIds.forEach(cId => {
                compMap[cId].supEstrategicos.add(cId);
                const stack = [cId];
                while(stack.length > 0) {
                    const curr = stack.pop();
                    compMap[curr].children.forEach(childId => {
                        if (compMap[childId] && !compMap[childId].supEstrategicos.has(cId)) {
                            compMap[childId].supEstrategicos.add(cId);
                            stack.push(childId);
                        }
                    });
                }
            });

            // Algoritmo de Grafo Dirigido por Fuerzas (Force-Directed Graph)
            const iterations = 80;
            const k = 1.2; // Constante de Resorte (Atracción)
            const repulsion = 600; // Constante de Repulsión Base
            const centerGravity = 0.05; // Gravedad central

            for (let iter = 0; iter < iterations; iter++) {
                const damping = 1 - (iter / iterations); 
                const forces = {};
                Object.keys(compMap).forEach(id => forces[id] = { x: 0, z: 0 });

                // 1. Repulsión Global por Nivel
                levels.forEach(lvl => {
                    let compsInLevel = Object.values(compMap).filter(c => c.nivelNuevo === lvl);
                    for (let i = 0; i < compsInLevel.length; i++) {
                        for (let j = i + 1; j < compsInLevel.length; j++) {
                            const c1 = compsInLevel[i];
                            const c2 = compsInLevel[j];
                            let dx = c1._x - c2._x;
                            let dz = c1._z - c2._z;
                            let distSq = dx*dx + dz*dz;
                            if(distSq === 0) { dx = Math.random()-0.5; dz = Math.random()-0.5; distSq = dx*dx+dz*dz; }
                            
                            const isConnected = c1.parents.includes(c2.id) || c1.children.includes(c2.id);
                            
                            // Verificar intersección de linajes
                            let shareLineage = false;
                            if (c1.supEstrategicos.size > 0 && c2.supEstrategicos.size > 0) {
                                for (let cardId of c1.supEstrategicos) {
                                    if (c2.supEstrategicos.has(cardId)) {
                                        shareLineage = true;
                                        break;
                                    }
                                }
                            } else {
                                shareLineage = true; // Si no hay linaje aplicable
                            }

                            // Factor multiplicador: x15 de repulsión si no comparten familia (crea cilindros separados)
                            let repulsionMultiplier = shareLineage ? 1 : 15;
                            const currentRepulsion = isConnected ? (repulsion * 0.3) : (repulsion * repulsionMultiplier);
                            
                            const force = currentRepulsion / distSq;
                            const fx = (dx / Math.sqrt(distSq)) * force;
                            const fz = (dz / Math.sqrt(distSq)) * force;
                            
                            forces[c1.id].x += fx;
                            forces[c1.id].z += fz;
                            forces[c2.id].x -= fx;
                            forces[c2.id].z -= fz;
                        }
                    }
                });

                // 2. Atracción de Resortes (Conexiones)
                state.conexionesCompetencias.forEach(cn => {
                    if(compMap[cn.idOrigen] && compMap[cn.idDestino]) {
                        const c1 = compMap[cn.idOrigen];
                        const c2 = compMap[cn.idDestino];
                        let dx = c2._x - c1._x;
                        let dz = c2._z - c1._z;
                        let dist = Math.sqrt(dx*dx + dz*dz);
                        
                        const springForce = k * (dist - 10); 
                        const fx = (dx / (dist || 1)) * springForce;
                        const fz = (dz / (dist || 1)) * springForce;
                        
                        forces[c1.id].x += fx;
                        forces[c1.id].z += fz;
                        forces[c2.id].x -= fx;
                        forces[c2.id].z -= fz;
                    }
                });

                // 3. Aplicar Fuerzas y Gravedad
                Object.values(compMap).forEach(c => {
                    forces[c.id].x += -c._x * centerGravity;
                    forces[c.id].z += -c._z * centerGravity;
                    c._x += forces[c.id].x * damping * 0.1;
                    c._z += forces[c.id].z * damping * 0.1;
                });
            }

            // Guardar posiciones finales en el estado global para persistencia (evitar saltos de redibujo)
            Object.values(compMap).forEach(c => {
                const compInState = state.competencias.find(sc => sc.id === c.id);
                if (compInState) {
                    compInState._x = c._x;
                    compInState._z = c._z;
                }
            });

            let floatingGroups = [];

            Object.values(compMap).forEach(comp => {
                const level = comp.nivelNuevo;
                if (!levels.includes(level)) return;
                
                const group = new THREE.Group();
                group.position.set(comp._x, levelY[level], comp._z);
                
                const isSelected = state.selectedNode3D === comp.id;
                const sprite = createTextSprite(comp.id + '. ' + (comp.nombreNuevo || comp.nombre), levelColors[level], isSelected);
                sprite.position.set(0, 2, 0);
                
                const geo = new THREE.SphereGeometry(0.8, 16, 16);
                const mat = new THREE.MeshPhongMaterial({
                    color: isSelected ? 0xF59E0B : levelColors[level],
                    emissive: isSelected ? 0xF59E0B : levelColors[level],
                    emissiveIntensity: isSelected ? 0.9 : 0.5,
                    shininess: 100
                });
                const sphere = new THREE.Mesh(geo, mat);
                sphere.position.set(0, 0, 0);
                
                if(isSelected) {
                    sprite.scale.set(20, 5, 1);
                    sphere.scale.set(1.5, 1.5, 1.5);
                }

                group.add(sprite);
                group.add(sphere);

                const userDataObj = { id: comp.id, nombre: comp.nombreNuevo || comp.nombre, nivel: level, isSprite: true, baseMesh: sphere, spriteMesh: sprite, isSelected };
                group.userData = userDataObj;
                sprite.userData = userDataObj;
                sphere.userData = userDataObj;
                
                scene3D.add(group);
                nodeMeshes3D.push(sprite);
                nodeMeshes3D.push(sphere);
                floatingGroups.push(group);
            });

            // Connection lines as Tubes
            state.conexionesCompetencias.forEach(cn => {
                const sourceComp = compMap[cn.idOrigen];
                const destComp = compMap[cn.idDestino];
                if (!sourceComp || !destComp) return;

                const isConnectedToSelected = state.selectedNode3D === cn.idOrigen || state.selectedNode3D === cn.idDestino;
                const srcColor = levelColors[cn.nivelOrigen] || 0x475569;
                
                const p1 = new THREE.Vector3(sourceComp._x, levelY[cn.nivelOrigen] + 0.4, sourceComp._z);
                const p2 = new THREE.Vector3(destComp._x, levelY[cn.nivelDestino] + 0.4, destComp._z);

                const midY = (p1.y + p2.y) / 2;
                const curve = new THREE.QuadraticBezierCurve3(
                    p1,
                    new THREE.Vector3(
                        (p1.x + p2.x) / 2,
                        midY + 4,
                        (p1.z + p2.z) / 2
                    ),
                    p2
                );

                const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.4, 8, false);
                const tubeMat = new THREE.MeshPhongMaterial({
                    color: srcColor,
                    emissive: srcColor,
                    emissiveIntensity: 0.8,
                    transparent: true,
                    opacity: 0.9
                });
                const tube = new THREE.Mesh(tubeGeo, tubeMat);
                scene3D.add(tube);
            });

            // Tooltip handling
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            const tooltip = document.getElementById('tooltip3D');
            const tooltipLevel = document.getElementById('tooltip3DLevel');
            const tooltipName = document.getElementById('tooltip3DName');

            renderer3D.domElement.addEventListener('mousemove', (event) => {
                const rect = renderer3D.domElement.getBoundingClientRect();
                mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

                raycaster.setFromCamera(mouse, camera3D);
                const intersects = raycaster.intersectObjects(nodeMeshes3D);

                if (intersects.length > 0) {
                    const obj = intersects[0].object;
                    tooltipLevel.textContent = obj.userData.nivel;
                    tooltipName.textContent = obj.userData.nombre;
                    tooltip.classList.add('visible');
                    tooltip.style.left = (event.clientX - wrapper.getBoundingClientRect().left + 15) + 'px';
                    tooltip.style.top = (event.clientY - wrapper.getBoundingClientRect().top - 10) + 'px';
                    wrapper.style.cursor = 'pointer';

                    if(obj.userData.spriteMesh && !obj.userData.isSelected) {
                        obj.userData.spriteMesh.scale.set(20, 5, 1);
                        obj.userData.baseMesh.material.emissiveIntensity = 0.9;
                        obj.userData.baseMesh.scale.set(1.5, 1.5, 1.5);
                    }
                } else {
                    tooltip.classList.remove('visible');
                    wrapper.style.cursor = 'default';
                    nodeMeshes3D.forEach(n => {
                        if(n.userData && n.userData.spriteMesh && !n.userData.isSelected) {
                            n.userData.spriteMesh.scale.set(18, 4.5, 1);
                            n.userData.baseMesh.material.emissiveIntensity = 0.5;
                            n.userData.baseMesh.scale.set(1, 1, 1);
                        }
                    });
                }
            });

            renderer3D.domElement.addEventListener('click', (event) => {
                const rect = renderer3D.domElement.getBoundingClientRect();
                mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
                raycaster.setFromCamera(mouse, camera3D);
                const intersects = raycaster.intersectObjects(nodeMeshes3D);

                if (intersects.length > 0) {
                    const obj = intersects[0].object;
                    const clickedId = obj.userData.id;

                    if (!state.selectedNode3D) {
                        state.selectedNode3D = clickedId;
                        init3DScene(true);
                    } else if (state.selectedNode3D === clickedId) {
                        state.selectedNode3D = null;
                        init3DScene(true);
                    } else {
                        const sourceNodeId = state.selectedNode3D;
                        const destNodeId = clickedId;
                        
                        const sourceComp = state.competencias.find(c => c.id === sourceNodeId);
                        const destComp = state.competencias.find(c => c.id === destNodeId);
                        
                        if (sourceComp && destComp && sourceComp.nivelNuevo !== destComp.nivelNuevo) {
                            const existingIdx = state.conexionesCompetencias.findIndex(c => 
                                (c.idOrigen === sourceNodeId && c.idDestino === destNodeId) ||
                                (c.idOrigen === destNodeId && c.idDestino === sourceNodeId)
                            );
                            
                            if (existingIdx !== -1) {
                                state.conexionesCompetencias.splice(existingIdx, 1);
                                showToast('Conexión eliminada', 'info');
                            } else {
                                const l1 = levels.indexOf(sourceComp.nivelNuevo);
                                const l2 = levels.indexOf(destComp.nivelNuevo);
                                
                                if (Math.abs(l1 - l2) !== 1) {
                                    showToast('Solo puedes conectar competencias de niveles jerárquicos adyacentes.', 'error');
                                    state.selectedNode3D = null;
                                    init3DScene(true);
                                    return;
                                }

                                if (l1 > l2) {
                                    state.conexionesCompetencias.push({
                                        idOrigen: destComp.id, nivelOrigen: destComp.nivelNuevo,
                                        idDestino: sourceComp.id, nivelDestino: sourceComp.nivelNuevo
                                    });
                                } else {
                                    state.conexionesCompetencias.push({
                                        idOrigen: sourceComp.id, nivelOrigen: sourceComp.nivelNuevo,
                                        idDestino: destComp.id, nivelDestino: destComp.nivelNuevo
                                    });
                                }
                                showToast('Conexión creada', 'success');
                            }
                            state.selectedNode3D = null;
                            renderNuevoSistema();
                            init3DScene(true);
                        } else {
                            showToast('No puedes conectar competencias del mismo nivel.', 'error');
                            state.selectedNode3D = null;
                            init3DScene(true);
                        }
                    }
                } else {
                    if (state.selectedNode3D) {
                        state.selectedNode3D = null;
                        init3DScene(true);
                    }
                }
            });

            // Animation loop
            function animate() {
                animFrame3D = requestAnimationFrame(animate);
                controls3D.update();

                const time = Date.now() * 0.001;
                floatingGroups.forEach((group, i) => {
                    group.position.y = group.userData._baseY + Math.sin(time + i * 0.5) * 0.3;
                });

                renderer3D.render(scene3D, camera3D);
            }

            floatingGroups.forEach(group => {
                group.userData._baseY = group.position.y;
            });

            animate();

            // Handle resize
            const resizeObs = new ResizeObserver(() => {
                if (!renderer3D) return;
                const w2 = wrapper.clientWidth;
                const h2 = wrapper.clientHeight;
                camera3D.aspect = w2 / h2;
                camera3D.updateProjectionMatrix();
                renderer3D.setSize(w2, h2);
            });
            resizeObs.observe(wrapper);
        }

        // ─── COMPETENCIAS TRANSVERSALES (CARDINAL) ───────────────────────────────────
        function renderTransversalesTable() {
            const tbody = document.getElementById('transTableBody');
            let comps = [...(state.competenciasTransversales || [])];
            
            // Ordenar alfanuméricamente por ID (ej. T01, T02...)
            comps.sort((a, b) => a.id.localeCompare(b.id));

            if (comps.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:20px;color:var(--gray-400);">No hay competencias transversales definidas para el Nivel Cardinal.</td></tr>';
                document.getElementById('transCount').textContent = 'Mostrando 0 competencias transversales';
                return;
            }
            tbody.innerHTML = comps.map(c => `
        <tr>
            <td style="font-weight:700;color:var(--gray-500);text-align:center;">${c.id}</td>
            <td style="font-weight:600;">${c.nombre}</td>
            <td style="font-size:12px;color:var(--gray-600);">${c.descripcion}</td>
            <td>
                <div style="display:flex;gap:4px;">
                    <button class="comp-action-btn" onclick="openEditTransversalModal('${c.id}')" title="Editar">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    <button class="comp-action-btn" onclick="deleteTransversal('${c.id}')" title="Eliminar" style="color:var(--status-eliminated);">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
            document.getElementById('transCount').textContent = `Mostrando ${comps.length} competencias transversales`;
        }

        function openAddTransversalModal() {
            document.getElementById('modalTransTitle').textContent = 'Nueva Competencia Transversal';
            document.getElementById('modalTransAction').value = 'add';
            document.getElementById('modalTransId').value = 'T0' + ((state.competenciasTransversales || []).length + 1);
            document.getElementById('modalTransId').readOnly = false;
            document.getElementById('modalTransName').value = '';
            document.getElementById('modalTransDesc').value = '';
            openModal('modalTransversal');
        }

        function openEditTransversalModal(id) {
            const comp = (state.competenciasTransversales || []).find(c => c.id === id);
            if (!comp) return;
            document.getElementById('modalTransTitle').textContent = 'Editar Competencia Transversal';
            document.getElementById('modalTransAction').value = 'edit';
            document.getElementById('modalTransId').value = comp.id;
            document.getElementById('modalTransId').readOnly = true;
            document.getElementById('modalTransName').value = comp.nombre;
            document.getElementById('modalTransDesc').value = comp.descripcion;
            openModal('modalTransversal');
        }

        function confirmTransversal() {
            const action = document.getElementById('modalTransAction').value;
            const id = document.getElementById('modalTransId').value.trim();
            const name = document.getElementById('modalTransName').value.trim();
            const desc = document.getElementById('modalTransDesc').value.trim();

            if (!id || !name || !desc) {
                showToast('Todos los campos con * son obligatorios', 'error');
                return;
            }

            if (action === 'add') {
                if (state.competenciasTransversales.some(c => c.id === id)) {
                    showToast('Ya existe una competencia transversal con ese ID', 'error');
                    return;
                }
                state.competenciasTransversales.push({ id, nombre: name, descripcion: desc });
                showToast('Competencia transversal agregada', 'success');
            } else {
                const comp = state.competenciasTransversales.find(c => c.id === id);
                if (comp) {
                    comp.nombre = name;
                    comp.descripcion = desc;
                    showToast('Competencia transversal actualizada', 'success');
                }
            }
            closeModal('modalTransversal');
            renderTransversalesTable();
            if (state.currentAsignacionCargoId) {
                const cargo = state.cargos.find(c => c.idCargo === state.currentAsignacionCargoId);
                if (cargo && cargo.nivelNuevo === 'Superior Estratégico') {
                    renderCargoCompetencyPanel(cargo.idCargo);
                }
            }
        }

        function deleteTransversal(id) {
            if (confirm('¿Estás seguro de que deseas eliminar esta competencia transversal?')) {
                state.competenciasTransversales = state.competenciasTransversales.filter(c => c.id !== id);
                showToast('Competencia transversal eliminada', 'info');
                renderTransversalesTable();
                if (state.currentAsignacionCargoId) {
                    const cargo = state.cargos.find(c => c.idCargo === state.currentAsignacionCargoId);
                    if (cargo && cargo.nivelNuevo === 'Superior Estratégico') {
                        renderCargoCompetencyPanel(cargo.idCargo);
                    }
                }
            }
        }

        // ─── ASIGNACIÓN VIEW ────────────────────────────────────────────────────────
        let isAsignacionEditMode = false;

        function toggleAsignacionMode() {
            isAsignacionEditMode = document.getElementById('btnToggleAsignacionMode').checked;
            const label = document.getElementById('asignacionModeLabel');
            if (isAsignacionEditMode) {
                document.getElementById('asignacionVisualizer').style.display = 'none';
                document.getElementById('asignacionEditor').style.display = 'block';
                label.textContent = 'Modo Asignación';
                label.style.color = 'var(--salfa-blue)';
            } else {
                document.getElementById('asignacionVisualizer').style.display = 'block';
                document.getElementById('asignacionEditor').style.display = 'none';
                label.textContent = 'Modo Visualizador';
                label.style.color = 'var(--gray-600)';
            }
            renderAsignacionView();
        }

        function renderAsignacionView() {
            const filterNivel = document.getElementById('asignacionFilterNivel').value;
            let cargosToShow = state.cargos.filter(c => c.nivelNuevo !== 'Pendiente');
            if (filterNivel) {
                cargosToShow = cargosToShow.filter(c => c.nivelNuevo === filterNivel);
            }

            if (!isAsignacionEditMode) {
                // Render Visualizer
                const visualizerEl = document.getElementById('visualizerContent');
                if (cargosToShow.length === 0) {
                    visualizerEl.innerHTML = '<div style="text-align:center;padding:40px;color:var(--gray-400);font-size:13px;grid-column:1/-1;">No hay cargos para mostrar.</div>';
                    return;
                }

                visualizerEl.innerHTML = cargosToShow.map(c => {
                    const nivelBadge = getNivelBadgeHtml(c.nivelNuevo);

                    // Get specific comps
                    const assignedIds = state.asignacionCompCargos.filter(a => a.idCargo === c.idCargo).map(a => a.idComp);
                    const specificComps = state.competencias.filter(comp => assignedIds.includes(comp.id));

                    const transComps = state.competenciasTransversales || [];

                    let specificHtml = specificComps.length > 0
                        ? `<ul style="margin:10px 0 0 20px;padding:0;font-size:12.5px;color:var(--gray-700);">
                    ${specificComps.map(comp => `<li style="margin-bottom:4px;">${comp.id}. ${comp.nombreNuevo || comp.nombre}</li>`).join('')}
                   </ul>`
                        : `<div style="font-size:12px;color:var(--gray-400);margin-top:10px;font-style:italic;">Sin competencias específicas asignadas.</div>`;

                    let transHtml = (transComps.length > 0)
                        ? `<div style="font-size:12px;">
                    <div style="font-weight:600;font-size:13px;color:var(--gray-600);margin-bottom:6px;">Competencias Transversales (${transComps.length})</div>
                    <div style="color:var(--gray-500);font-style:italic;">Se aplican automáticamente a todos los cargos.</div>
                   </div>`
                        : '';

                    return `
            <div class="card" style="display:flex;flex-direction:column;">
                <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <div style="font-weight:700;font-size:15px;color:var(--gray-800);">${c.nombre}</div>
                        <div style="font-size:12px;color:var(--gray-500);margin-top:2px;">${c.categoriaAntigua || 'Sin categoría'}</div>
                    </div>
                    ${nivelBadge}
                </div>
                <div class="card-body" style="flex:1;">
                    ${transHtml}
                    <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--gray-200);font-weight:600;font-size:13px;color:var(--gray-600);">
                        Competencias Específicas (${specificComps.length})
                    </div>
                    ${specificHtml}
                </div>
                <div style="padding:12px 20px;background:#f9fafb;border-top:1px solid var(--gray-200);display:flex;justify-content:flex-end;gap:8px;">
                    <button class="btn btn-outline btn-sm" onclick="exportCargoProfilePDF('${c.idCargo}')" style="border-color:var(--gray-300);color:var(--gray-700);">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                        Perfil PDF
                    </button>
                    <button class="btn btn-ghost btn-sm admin-only" onclick="toggleAsignacionMode(); selectCargoForAssignment('${c.idCargo}');">Editar Asignación</button>
                </div>
            </div>`;
                }).join('');
            } else {
                // Render Editor (Sidebar list)
                const listEl = document.getElementById('asignacionCargoList');
                if (cargosToShow.length === 0) {
                    listEl.innerHTML = '<div style="text-align:center;padding:40px;color:var(--gray-400);font-size:13px;">No hay cargos para mostrar.</div>';
                    return;
                }

                listEl.innerHTML = cargosToShow.map(c => {
                    const assignedCount = state.asignacionCompCargos.filter(a => a.idCargo === c.idCargo).length;
                    const nivelBadge = getNivelBadgeHtml(c.nivelNuevo);
                    const isActive = c.idCargo === state.currentAsignacionCargoId ? 'active' : '';
                    return `<div class="cargo-list-item ${isActive}" onclick="selectCargoForAssignment('${c.idCargo}')">
                <div>
                    <div class="cargo-list-name">${c.nombre}</div>
                    <div class="cargo-list-cat">${c.categoriaAntigua || 'Sin categoría'} · ${assignedCount} específicas</div>
                </div>
                ${nivelBadge}
            </div>`;
                }).join('');

                if (state.currentAsignacionCargoId) {
                    renderCargoCompetencyPanel(state.currentAsignacionCargoId);
                } else {
                    document.getElementById('asignacionCompPanel').innerHTML = `
                <div class="empty-state">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
                    <h3>Selecciona un cargo</h3>
                    <p>Elige un cargo del panel izquierdo para asignar o quitar competencias.</p>
                </div>
            `;
                    document.getElementById('asignacionBadge').style.display = 'none';
                    document.getElementById('asignacionTitle').textContent = 'Selecciona un cargo';
                }
            }
        }

        function selectCargoForAssignment(cargoId) {
            state.currentAsignacionCargoId = cargoId;
            renderAsignacionView();
        }

        function renderCargoCompetencyPanel(cargoId) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            if (!cargo) return;

            document.getElementById('asignacionTitle').textContent = cargo.nombre;
            const badge = document.getElementById('asignacionBadge');
            badge.style.display = 'inline-flex';
            const _nivelCssMap = {'Superior Estratégico':'cardinal','Superior Táctico':'superior','Intermedio':'intermedio','Inicial':'inicial','Pendiente':'pending','Eliminada':'eliminated'};
            badge.className = `badge badge-${_nivelCssMap[cargo.nivelNuevo] || cargo.nivelNuevo.toLowerCase()}`;
            badge.textContent = cargo.nivelNuevo;

            const panel = document.getElementById('asignacionCompPanel');

            const transComps = state.competenciasTransversales || [];
            let transHtml = '';
            if (transComps.length > 0) {
                transHtml = `
            <div style="margin-top:24px;padding-top:20px;border-top:2px solid var(--gray-200);">
                <div style="margin-bottom:16px;font-size:13.5px;color:var(--gray-600);background:var(--gray-100);padding:14px;border-radius:var(--radius-md);border:1px solid var(--gray-200);">
                    <strong>Competencias Transversales — Nivel Cardinal (automáticas):</strong> Las siguientes competencias del nivel Cardinal se aplican automáticamente a todos los cargos de la organización.
                </div>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    ${transComps.map(t => `
                        <div style="display:flex;gap:12px;padding:12px 14px;border:1px solid var(--gray-200);border-radius:var(--radius-md);background:white;box-shadow:var(--shadow-sm);">
                            <span class="comp-num" style="background:var(--gray-200);color:var(--gray-700);border-color:var(--gray-300);">${t.id}</span>
                            <div>
                                <div style="font-weight:700;font-size:13.5px;color:var(--gray-800);">${t.nombre}</div>
                                <div style="font-size:12px;color:var(--gray-500);margin-top:2px;">${t.descripcion}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
            }

            // Nivel Superior Estratégico: competencias específicas
            if (cargo.nivelNuevo === 'Superior Estratégico') {
                const supEstComps = state.competencias.filter(c => c.nivelNuevo === 'Superior Estratégico' && c.estado !== 'Eliminada');
                const assignedIds = state.asignacionCompCargos
                    .filter(a => a.idCargo === cargoId)
                    .map(a => a.idComp)
                    .filter(idComp => state.competencias.some(c => c.id === idComp));

                let specificHtml = '';
                if (supEstComps.length > 0) {
                    specificHtml = `
                <div style="margin-bottom:16px;font-size:13px;color:var(--gray-500);">
                    Competencias específicas del nivel <strong>Superior Estratégico</strong>. Marca las que correspondan a este cargo.
                </div>
                <div class="checkbox-grid">
                    ${supEstComps.map(c => {
                        const checked = assignedIds.includes(c.id);
                        return `<div class="checkbox-item ${checked ? 'checked' : ''}" onclick="toggleCompAssignment('${cargoId}','${c.id}', this)">
                            <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation();toggleCompAssignment('${cargoId}','${c.id}', this.parentElement)">
                            <div>
                                <div class="checkbox-label">${c.id}. ${c.nombreNuevo || c.nombre}</div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
                <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--gray-200);">
                    <div style="font-size:12px;font-weight:600;color:var(--gray-500);margin-bottom:8px;">
                        Competencias específicas asignadas: ${assignedIds.length} de ${supEstComps.length}
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width:${supEstComps.length ? (assignedIds.length / supEstComps.length * 100) : 0}%"></div>
                    </div>
                </div>
            `;
                } else {
                    specificHtml = `
                <div style="text-align:center;padding:20px;color:var(--gray-400);font-size:13px;border:1px dashed var(--gray-200);border-radius:var(--radius-md);margin-bottom:16px;">
                    No hay competencias específicas asignadas al nivel Superior Estratégico aún. Agrega competencias desde la vista de "Competencias Actuales" o "Nuevo Sistema".
                </div>
            `;
                }

                panel.innerHTML = specificHtml + transHtml;
                return;
            }

            // Get competencies for this level
            const levelComps = state.competencias.filter(c =>
                c.nivelNuevo === cargo.nivelNuevo && c.estado !== 'Eliminada'
            );

            // Get currently assigned competencies
            const assignedIds = state.asignacionCompCargos
                .filter(a => a.idCargo === cargoId)
                .map(a => a.idComp)
                .filter(idComp => state.competencias.some(c => c.id === idComp));

            if (levelComps.length === 0) {
                panel.innerHTML = '<div class="empty-state"><h3>Sin competencias disponibles</h3><p>No hay competencias asignadas al nivel ' + cargo.nivelNuevo + '. Primero asigna competencias a este nivel desde la vista de Competencias Actuales.</p></div>' + transHtml;
                return;
            }

            panel.innerHTML = `
        <div style="margin-bottom:16px;font-size:13px;color:var(--gray-500);">
            Competencias disponibles del nivel <strong>${cargo.nivelNuevo}</strong>. Marca las que correspondan a este cargo.
        </div>
        <div class="checkbox-grid">
            ${levelComps.map(c => {
                const checked = assignedIds.includes(c.id);
                return `<div class="checkbox-item ${checked ? 'checked' : ''}" onclick="toggleCompAssignment('${cargoId}','${c.id}', this)">
                    <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation();toggleCompAssignment('${cargoId}','${c.id}', this.parentElement)">
                    <div>
                        <div class="checkbox-label">${c.id}. ${c.nombreNuevo || c.nombre}</div>
                    </div>
                </div>`;
            }).join('')}
        </div>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--gray-200);">
            <div style="font-size:12px;font-weight:600;color:var(--gray-500);margin-bottom:8px;">
                Competencias asignadas: ${assignedIds.length} de ${levelComps.length}
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width:${(assignedIds.length / levelComps.length * 100)}%"></div>
            </div>
        </div>
        ${transHtml}
    `;
        }

        function toggleCompAssignment(cargoId, compId, element) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            const comp = state.competencias.find(c => c.id === compId);
            if (!cargo || !comp) return;

            const idx = state.asignacionCompCargos.findIndex(a => a.idCargo === cargoId && a.idComp === compId);
            if (idx >= 0) {
                state.asignacionCompCargos.splice(idx, 1);
                if (element) element.classList.remove('checked');
                const cb = element.querySelector('input[type="checkbox"]');
                if (cb) cb.checked = false;
            } else {
                state.asignacionCompCargos.push({
                    idCargo: cargoId,
                    nombreCargo: cargo.nombre,
                    idComp: compId,
                    nombreComp: comp.nombreNuevo || comp.nombre,
                    nivel: cargo.nivelNuevo
                });
                if (element) element.classList.add('checked');
                const cb = element.querySelector('input[type="checkbox"]');
                if (cb) cb.checked = true;
            }

            renderCargoCompetencyPanel(cargoId);
            renderAsignacionView();
        }

        // ─── MODAL HANDLERS ─────────────────────────────────────────────────────────
        function openModal(id) { document.getElementById(id).classList.add('open'); }
        function closeModal(id) { document.getElementById(id).classList.remove('open'); }

        // --- AUTHENTICATION LOGIC ---
        function openLoginModal() {
            if (document.body.classList.contains('is-admin')) {
                if (confirm('¿Desea cerrar la sesión de administrador?')) {
                    window.supabaseClient.auth.signOut().then(() => {
                        document.body.classList.remove('is-admin');
                        showToast('Sesión cerrada', 'info');
                        window.location.reload();
                    });
                }
                return;
            }
            document.getElementById('loginError').textContent = '';
            document.getElementById('loginEmail').value = '';
            document.getElementById('loginPassword').value = '';
            openModal('modalLogin');
        }

        async function handleLogin() {
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            if (!email || !password) {
                document.getElementById('loginError').textContent = 'Ingrese correo y contraseña.';
                return;
            }
            document.getElementById('loginError').textContent = 'Verificando...';
            const { data, error } = await window.supabaseClient.auth.signInWithPassword({ email, password });
            if (error) {
                document.getElementById('loginError').textContent = 'Credenciales inválidas o cuenta no autorizada.';
            } else {
                document.body.classList.add('is-admin');
                closeModal('modalLogin');
                showToast('Sesión de administrador iniciada', 'success');
                window.location.reload();
            }
        }

        // --- CLOUD SYNC LOGIC ---
        async function syncToSupabase() {
            if (!window.supabaseClient) {
                showToast('Error: Cliente no disponible.', 'error');
                return;
            }
            if (!confirm('¿Guardar los cambios actuales en la base de datos?')) return;
            showToast('Sincronizando...', 'info');
            try {
                const compData = state.competencias.map(c => ({
                    id: c.id,
                    nombre_competencia: c.nombre,
                    categorias_cargo_antiguo: c.categorias || '',
                    nivel_nuevo: c.nivelNuevo || 'Pendiente',
                    estado: c.estado || 'Activa',
                    justificacion: c.justificacion || '',
                    nombre_nuevo: c.nombreNuevo || ''
                }));
                const { error: err1 } = await window.supabaseClient.from('competencias_actuales').upsert(compData);
                if (err1) throw err1;

                // Delete cargos not in state.cargos
                const { data: dbCargos, error: errDbCargos } = await window.supabaseClient.from('cargos').select('id');
                if (!errDbCargos && dbCargos) {
                    const localIds = state.cargos.map(c => c.idCargo);
                    const idsToDelete = dbCargos.map(d => d.id).filter(id => !localIds.includes(id));
                    if (idsToDelete.length > 0) {
                        await window.supabaseClient.from('cargos').delete().in('id', idsToDelete);
                    }
                }

                const cargoData = state.cargos.map(c => ({
                    id: c.idCargo,
                    nombre_completo_cargo: c.nombre,
                    categoria_antigua: c.categoriaAntigua || '',
                    nivel_nuevo: c.nivelNuevo || 'Pendiente',
                    metadata: c.metadata || {}
                }));
                const { error: err2 } = await window.supabaseClient.from('cargos').upsert(cargoData);
                if (err2) throw err2;

                // Sync Transversales
                const transData = state.competenciasTransversales.map(t => ({
                    id: t.id,
                    nombre_competencia: t.nombre,
                    descripcion: t.descripcion
                }));
                if (transData.length > 0) {
                    await window.supabaseClient.from('comp_transversales_cardinal').upsert(transData);
                }

                // Sync Asignaciones (Delete all and insert to handle removals)
                await window.supabaseClient.from('asignacion_comp_cargos').delete().neq('id_cargo', '000');
                const asignData = state.asignacionCompCargos.map(a => ({
                    id_cargo: a.idCargo,
                    nombre_cargo: a.nombreCargo,
                    id_competencia: a.idComp,
                    nombre_competencia: a.nombreComp,
                    nivel: a.nivel
                }));
                if (asignData.length > 0) {
                    await window.supabaseClient.from('asignacion_comp_cargos').insert(asignData);
                }

                // Sync Conexiones (Delete all and insert)
                await window.supabaseClient.from('conexiones_competencias').delete().neq('id_origen', '000');
                const connData = state.conexionesCompetencias.map(c => ({
                    id_origen: c.idOrigen,
                    nivel_origen: c.nivelOrigen,
                    id_destino: c.idDestino,
                    nivel_destino: c.nivelDestino
                }));
                if (connData.length > 0) {
                    await window.supabaseClient.from('conexiones_competencias').insert(connData);
                }

                // Sync Perfiles de Cargo
                const perfilesData = state.perfilesCargo.map(p => ({
                    id: p.id,
                    ciudad: p.ciudad || '',
                    gerencia: p.gerencia || '',
                    area: p.area || '',
                    unidad: p.unidad || '',
                    reporta_a: p.reportaA || '',
                    areas_a_cargo: p.areasACargo || '',
                    num_reportes_directos: p.numReportesDirectos || '',
                    proposito_principal: p.propositoPrincipal || '',
                    contribuciones: p.contribuciones || [],
                    riesgos_criticos: p.riesgosCriticos || [],
                    resultados_clave: p.resultadosClave || [],
                    kpis: p.kpis || [],
                    relaciones_internas: p.relacionesInternas || [],
                    relaciones_externas: p.relacionesExternas || [],
                    formacion: p.formacion || '',
                    experiencia: p.experiencia || '',
                    otros_conocimientos: p.otrosConocimientos || [],
                    condiciones_fisicas: p.condicionesFisicas || [],
                    otros_requisitos: p.otrosRequisitos || [],
                    realizado_por: p.realizadoPor || '',
                    aprobado_por: p.aprobadoPor || '',
                    fecha_aprobacion: p.fechaAprobacion || '',
                    ocupante_actual: p.ocupanteActual || '',
                    estado_perfil: p.estadoPerfil || 'Borrador',
                    version: p.version || 'V1',
                    notas_internas: p.notasInternas || '',
                    fecha_actualizacion: new Date().toISOString()
                }));
                if (perfilesData.length > 0) {
                    const { error: errPerf } = await window.supabaseClient.from('perfiles_cargo').upsert(perfilesData);
                    if (errPerf) throw errPerf;
                }

                // Sync Historial Aprobaciones
                // Filter only new entries (id is a timestamp Date.now() which is > 1 trillion)
                const newHistorial = state.historialAprobaciones.filter(h => h.id > 1000000000000).map(h => ({
                    perfil_id: h.perfilId,
                    accion: h.accion,
                    comentario: h.comentario || '',
                    usuario: h.usuario || '',
                    fecha: h.fecha || new Date().toISOString()
                }));
                
                if (newHistorial.length > 0) {
                    const { error: errHist } = await window.supabaseClient.from('historial_aprobaciones').insert(newHistorial);
                    if (errHist) throw errHist;
                    // Note: We don't update local state IDs immediately here since a reload will fetch them properly,
                    // but we could just do a fetch right after.
                }

                showToast('¡Todos los datos guardados en la nube!', 'success');
            } catch (err) {
                console.error('Sync error:', err);
                showToast('Error al sincronizar. Revise la consola.', 'error');
            }
        }

        function openAssignModal(compId) {
            const comp = state.competencias.find(c => c.id === compId);
            if (!comp) return;
            state.currentModalCompId = compId;
            document.getElementById('modalCompName').textContent = `${comp.id}. ${comp.nombre}`;
            document.getElementById('modalLevelSelect').value = comp.nivelNuevo || 'Pendiente';
            openModal('modalAssignLevel');
        }

        function confirmAssignLevel() {
            const comp = state.competencias.find(c => c.id === state.currentModalCompId);
            if (!comp) return;
            const newLevel = document.getElementById('modalLevelSelect').value;
            comp.nivelNuevo = newLevel;
            closeModal('modalAssignLevel');
            showToast(`"${comp.nombre}" asignada al nivel ${newLevel}`, 'success');
            renderAll();
        }

        // ─── GENERAL COMP ACTIONS ────────────────────────────────────────────────────
        function openEliminateModal(compId) {
            const comp = state.competencias.find(c => c.id === compId);
            if (!comp) return;
            state.currentModalCompId = compId;
            document.getElementById('modalElimCompName').textContent = `${comp.id}. ${comp.nombre}`;
            document.getElementById('modalElimJustification').value = '';
            openModal('modalEliminate');
        }

        function confirmEliminate() {
            const comp = state.competencias.find(c => c.id === state.currentModalCompId);
            if (!comp) return;
            const justification = document.getElementById('modalElimJustification').value.trim();
            if (!justification) {
                showToast('Debes proporcionar una justificación', 'error');
                return;
            }
            comp.estado = 'Eliminada';
            comp.nivelNuevo = 'Eliminada';
            comp.justificacion = justification;
            state.asignacionCompCargos = state.asignacionCompCargos.filter(a => a.idComp !== comp.id);
            closeModal('modalEliminate');
            showToast(`"${comp.nombre}" ha sido eliminada`, 'info');
            renderAll();
        }

        function openModifyModal(compId) {
            const comp = state.competencias.find(c => c.id === compId);
            if (!comp) return;
            state.currentModalCompId = compId;
            document.getElementById('modalModOrigName').textContent = `${comp.id}. ${comp.nombre}`;
            document.getElementById('modalModNewName').value = comp.nombreNuevo || '';
            document.getElementById('modalModJustification').value = comp.justificacion || '';
            openModal('modalModify');
        }

        function confirmModify() {
            const comp = state.competencias.find(c => c.id === state.currentModalCompId);
            if (!comp) return;
            const newName = document.getElementById('modalModNewName').value.trim();
            const justification = document.getElementById('modalModJustification').value.trim();
            if (!newName) {
                showToast('Debes proporcionar un nuevo nombre', 'error');
                return;
            }
            comp.estado = 'Modificada';
            comp.nombreNuevo = newName;
            comp.justificacion = justification;
            state.asignacionCompCargos.forEach(a => {
                if (a.idComp === comp.id) a.nombreComp = newName;
            });
            closeModal('modalModify');
            showToast(`"${comp.nombre}" modificada a "${newName}"`, 'success');
            renderAll();
        }

        function openRestoreModal(compId) {
            const comp = state.competencias.find(c => c.id === compId);
            if (!comp) return;
            state.currentModalCompId = compId;
            document.getElementById('modalRestoreName').textContent = `${comp.id}. ${comp.nombre}`;
            openModal('modalRestore');
        }

        function confirmRestore() {
            const comp = state.competencias.find(c => c.id === state.currentModalCompId);
            if (!comp) return;
            comp.estado = 'Activa';
            comp.nivelNuevo = 'Pendiente';
            comp.justificacion = '';
            comp.nombreNuevo = '';
            closeModal('modalRestore');
            showToast(`"${comp.nombre}" ha sido restaurada`, 'success');
            renderAll();
        }

        // ─── ADD / EDIT CARGO MODAL ──────────────────────────────────────────────────
        function openAddCargoModal() {
            state.currentEditingCargoId = null;
            document.querySelector('#modalAddCargo .modal-title').textContent = 'Nuevo Cargo';
            document.querySelector('#modalAddCargo .btn-primary').textContent = 'Agregar Cargo';
            document.getElementById('modalAddCargoName').value = '';
            document.getElementById('modalAddCargoCat').value = '';
            document.getElementById('modalAddCargoLevel').value = 'Pendiente';
            openModal('modalAddCargo');
        }

        function openEditCargoModal(cargoId) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            if (!cargo) return;

            state.currentEditingCargoId = cargoId;
            document.querySelector('#modalAddCargo .modal-title').textContent = 'Editar Cargo';
            document.querySelector('#modalAddCargo .btn-primary').textContent = 'Guardar Cambios';
            document.getElementById('modalAddCargoName').value = cargo.nombre;
            document.getElementById('modalAddCargoCat').value = cargo.categoriaAntigua || '';
            document.getElementById('modalAddCargoLevel').value = cargo.nivelNuevo;
            openModal('modalAddCargo');
        }

        function confirmAddCargo() {
            const nombre = document.getElementById('modalAddCargoName').value.trim();
            const categoria = document.getElementById('modalAddCargoCat').value;
            const nivel = document.getElementById('modalAddCargoLevel').value;

            if (!nombre) {
                showToast('El nombre del cargo es obligatorio', 'error');
                return;
            }

            if (state.currentEditingCargoId) {
                // Edit mode
                const cargo = state.cargos.find(c => c.idCargo === state.currentEditingCargoId);
                if (cargo) {
                    // Check duplicate name only if name changed
                    if (cargo.nombre.toLowerCase() !== nombre.toLowerCase() && state.cargos.some(c => c.nombre.toLowerCase() === nombre.toLowerCase())) {
                        showToast('Ya existe un cargo con ese nombre', 'error');
                        return;
                    }
                    cargo.nombre = nombre;
                    cargo.categoriaAntigua = categoria;
                    cargo.nivelNuevo = nivel;

                    // Clean assignments if level changed
                    state.asignacionCompCargos = state.asignacionCompCargos.filter(a => {
                        if (a.idCargo !== cargo.idCargo) return true;
                        const comp = state.competencias.find(comp => comp.id === a.idComp);
                        return comp && comp.nivelNuevo === nivel;
                    });

                    closeModal('modalAddCargo');
                    showToast(`Cargo "${nombre}" actualizado`, 'success');
                    renderAll();
                }
            } else {
                // Check duplicate name
                if (state.cargos.some(c => c.nombre.toLowerCase() === nombre.toLowerCase())) {
                    showToast('Ya existe un cargo con ese nombre', 'error');
                    return;
                }

                // Generate auto-incremental ID
                const maxId = state.cargos.reduce((max, c) => {
                    const num = parseInt(c.idCargo);
                    return !isNaN(num) && num > max ? num : max;
                }, 0);
                const newId = String(maxId + 1);

                state.cargos.push({
                    idCargo: newId,
                    codigo: '',
                    nombre: nombre,
                    categoriaAntigua: categoria,
                    nivelNuevo: nivel
                });

                closeModal('modalAddCargo');
                showToast(`Cargo "${nombre}" agregado exitosamente${nivel !== 'Pendiente' ? ' al nivel ' + nivel : ''}`, 'success');
                renderAll();
            }
        }

        // ─── ADD COMPETENCIA MODAL ──────────────────────────────────────────────────
        function openAddCompModal() {
            document.getElementById('modalAddCompName').value = '';
            document.getElementById('modalAddCompLevel').value = 'Pendiente';
            openModal('modalAddComp');
        }

        function confirmAddComp() {
            const nombre = document.getElementById('modalAddCompName').value.trim();
            const nivel = document.getElementById('modalAddCompLevel').value;
            const estado = 'Activa';

            if (!nombre) {
                showToast('El nombre de la competencia es obligatorio', 'error');
                return;
            }

            // Check duplicate name
            if (state.competencias.some(c => c.nombre.toLowerCase() === nombre.toLowerCase())) {
                showToast('Ya existe una competencia con ese nombre', 'error');
                return;
            }

            // Generate auto-incremental ID
            const maxId = state.competencias.reduce((max, c) => {
                const num = parseFloat(c.id.replace(/[ab]$/, ''));
                return !isNaN(num) && num > max ? num : max;
            }, 0);
            const newId = String(Math.floor(maxId) + 1);

            state.competencias.push({
                id: newId,
                nombre: nombre,
                categorias: '',
                nivelNuevo: nivel,
                estado: estado,
                justificacion: 'Competencia nueva creada manualmente.',
                nombreNuevo: ''
            });

            closeModal('modalAddComp');
            showToast(`Competencia "${nombre}" agregada al nivel ${nivel}`, 'success');
            renderAll();
        }

        // ═══════════════════════════════════════════════════════════════════════════
        // PERFILES DE CARGO — FUNCTIONS
        // ═══════════════════════════════════════════════════════════════════════════

        function getPerfilForCargo(cargoId) {
            return state.perfilesCargo.find(p => p.id === cargoId) || null;
        }

        function getEstadoPerfil(cargoId) {
            const p = getPerfilForCargo(cargoId);
            return p ? p.estadoPerfil : 'Sin Perfil';
        }

        function calcularCompletitud(cargoId) {
            const p = getPerfilForCargo(cargoId);
            if (!p) return 0;
            let score = 0;
            if (p.propositoPrincipal && p.propositoPrincipal.trim()) score += 15;
            if (p.contribuciones && p.contribuciones.length > 0) score += 15;
            if (p.riesgosCriticos && p.riesgosCriticos.length > 0) score += 10;
            if (p.resultadosClave && p.resultadosClave.length > 0) score += 10;
            if (p.kpis && p.kpis.length > 0) score += 10;
            if (p.relacionesInternas && p.relacionesInternas.length > 0) score += 5;
            if (p.relacionesExternas && p.relacionesExternas.length > 0) score += 5;
            if (p.formacion && p.formacion.trim()) score += 10;
            if (p.experiencia && p.experiencia.trim()) score += 10;
            const assignedComps = state.asignacionCompCargos.filter(a => a.idCargo === cargoId);
            if (assignedComps.length > 0) score += 10;
            return score;
        }

        function getPerfilBadgeHtml(estado) {
            const map = {
                'Sin Perfil': '<span class="badge badge-perfil-sinperfil">⚪ Sin Perfil</span>',
                'Borrador': '<span class="badge badge-perfil-borrador">📝 Borrador</span>',
                'En Revisión': '<span class="badge badge-perfil-revision">🟡 En Revisión</span>',
                'Aprobado': '<span class="badge badge-perfil-aprobado">✅ Aprobado</span>',
                'Rechazado': '<span class="badge badge-perfil-rechazado">🔴 Rechazado</span>',
                'Obsoleto': '<span class="badge badge-perfil-obsoleto">⚠️ Obsoleto</span>',
            };
            return map[estado] || `<span class="badge">${estado}</span>`;
        }

        function renderPerfiles() {
            const searchVal = (document.getElementById('perfilesSearchInput')?.value || '').toLowerCase();
            const filterEstado = document.getElementById('perfilesFilterEstado')?.value || '';
            const filterNivel = document.getElementById('perfilesFilterNivel')?.value || '';

            const levelOrder = { 'Superior Estratégico': 1, 'Superior Táctico': 2, 'Intermedio': 3, 'Inicial': 4, 'Pendiente': 5 };
            const sortedCargos = [...state.cargos].sort((a, b) => {
                const la = levelOrder[a.nivelNuevo] || 99;
                const lb = levelOrder[b.nivelNuevo] || 99;
                if (la !== lb) return la - lb;
                return a.nombre.localeCompare(b.nombre);
            });

            // Stats
            const stats = { sinPerfil: 0, borrador: 0, revision: 0, aprobado: 0, rechazado: 0, obsoleto: 0 };
            state.cargos.forEach(c => {
                const est = getEstadoPerfil(c.idCargo);
                if (est === 'Sin Perfil') stats.sinPerfil++;
                else if (est === 'Borrador') stats.borrador++;
                else if (est === 'En Revisión') stats.revision++;
                else if (est === 'Aprobado') stats.aprobado++;
                else if (est === 'Rechazado') stats.rechazado++;
                else if (est === 'Obsoleto') stats.obsoleto++;
            });

            const statsEl = document.getElementById('perfilesStatsContainer');
            if (statsEl) {
                statsEl.innerHTML = `
                    <div class="perfiles-stat-card"><div class="stat-number" style="color:var(--gray-500);">${stats.sinPerfil}</div><div class="stat-label">Sin Perfil</div></div>
                    <div class="perfiles-stat-card"><div class="stat-number" style="color:#92400E;">${stats.borrador}</div><div class="stat-label">Borrador</div></div>
                    <div class="perfiles-stat-card"><div class="stat-number" style="color:#1E40AF;">${stats.revision}</div><div class="stat-label">En Revisión</div></div>
                    <div class="perfiles-stat-card"><div class="stat-number" style="color:#065F46;">${stats.aprobado}</div><div class="stat-label">Aprobado</div></div>
                    <div class="perfiles-stat-card"><div class="stat-number" style="color:#991B1B;">${stats.rechazado}</div><div class="stat-label">Rechazado</div></div>
                    <div class="perfiles-stat-card"><div class="stat-number" style="color:#78350F;">${stats.obsoleto}</div><div class="stat-label">Obsoleto</div></div>
                `;
            }

            // Filter and render table
            let rows = '';
            sortedCargos.forEach(c => {
                const estado = getEstadoPerfil(c.idCargo);
                const comp = calcularCompletitud(c.idCargo);

                if (searchVal && !c.nombre.toLowerCase().includes(searchVal)) return;
                if (filterEstado && estado !== filterEstado) return;
                if (filterNivel && c.nivelNuevo !== filterNivel) return;

                const compClass = comp <= 25 ? 'low' : comp <= 60 ? 'medium' : 'high';

                let actions = '';
                if (estado === 'Sin Perfil') {
                    actions = `<button class="perfiles-action-btn btn-crear admin-only" onclick="crearPerfilVacio('${c.idCargo}')">➕ Crear Perfil</button>`;
                } else {
                    actions = `
                        <button class="perfiles-action-btn" onclick="openVerPerfilModal('${c.idCargo}')" title="Ver">👁️</button>
                        <button class="perfiles-action-btn admin-only" onclick="openEditarPerfilModal('${c.idCargo}')" title="Editar">✏️</button>
                        <button class="perfiles-action-btn" onclick="exportCargoProfilePDF('${c.idCargo}')" title="PDF">📄</button>
                        <button class="perfiles-action-btn" onclick="openHistorialModal('${c.idCargo}')" title="Historial">🕐</button>
                    `;
                }

                rows += `<tr>
                    <td><strong>${c.nombre}</strong></td>
                    <td>${getNivelBadgeHtml(c.nivelNuevo)}</td>
                    <td>${getPerfilBadgeHtml(estado)}</td>
                    <td>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <div class="completitud-bar"><div class="completitud-fill ${compClass}" style="width:${comp}%"></div></div>
                            <span style="font-size:12px;font-weight:600;color:var(--gray-600);min-width:30px;">${comp}%</span>
                        </div>
                    </td>
                    <td style="display:flex;gap:4px;flex-wrap:wrap;">${actions}</td>
                </tr>`;
            });

            const tbody = document.getElementById('perfilesTableBody');
            if (tbody) tbody.innerHTML = rows || '<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--gray-400);">No se encontraron cargos con los filtros seleccionados.</td></tr>';
        }

        function crearPerfilVacio(cargoId) {
            if (getPerfilForCargo(cargoId)) return;
            state.perfilesCargo.push({
                id: cargoId, ciudad: '', gerencia: '', area: '', unidad: '',
                reportaA: '', areasACargo: '', numReportesDirectos: '', propositoPrincipal: '',
                contribuciones: [], riesgosCriticos: [], resultadosClave: [], kpis: [],
                relacionesInternas: [], relacionesExternas: [], formacion: '', experiencia: '',
                otrosConocimientos: [], condicionesFisicas: [], otrosRequisitos: [],
                realizadoPor: '', aprobadoPor: '', fechaAprobacion: '', ocupanteActual: '',
                estadoPerfil: 'Borrador', version: 'V1', notasInternas: ''
            });
            state.historialAprobaciones.unshift({
                id: Date.now(), perfilId: cargoId, accion: 'Creado',
                comentario: 'Perfil creado', usuario: 'Admin', fecha: new Date().toISOString()
            });
            showToast('Perfil creado en estado Borrador', 'success');
            renderPerfiles();
        }

        // ─── ACCORDION FORM BUILDER ──────────────────────────────────────────────
        function chevronSvg() {
            return '<svg class="accordion-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>';
        }

        function buildEditableList(items, fieldId) {
            let html = '<div class="editable-list" id="list-' + fieldId + '">';
            (items || []).forEach((item, i) => {
                html += `<div class="editable-list-item">
                    <input type="text" value="${(item || '').replace(/"/g, '&quot;')}" data-field="${fieldId}" data-index="${i}">
                    <button class="btn-remove-item" onclick="this.parentElement.remove()">×</button>
                </div>`;
            });
            html += `</div><button class="btn-add-item" onclick="addListItem('${fieldId}')">+ Agregar</button>`;
            return html;
        }

        function addListItem(fieldId) {
            const list = document.getElementById('list-' + fieldId);
            if (!list) return;
            const idx = list.children.length;
            const div = document.createElement('div');
            div.className = 'editable-list-item';
            div.innerHTML = `<input type="text" value="" data-field="${fieldId}" data-index="${idx}"><button class="btn-remove-item" onclick="this.parentElement.remove()">×</button>`;
            list.appendChild(div);
            div.querySelector('input').focus();
        }

        function buildContribTable(contribs) {
            let html = '<table class="contrib-table"><thead><tr><th style="width:30px">N°</th><th>Acción (Qué hace)</th><th>Logro Esperado (Para qué lo hace)</th><th style="width:40px"></th></tr></thead><tbody id="contribTableBody">';
            (contribs || []).forEach((c, i) => {
                html += `<tr>
                    <td style="text-align:center;font-weight:600;color:var(--gray-500);">${i + 1}</td>
                    <td><textarea data-contrib="accion" data-idx="${i}">${(c.accion || '').replace(/</g, '&lt;')}</textarea></td>
                    <td><textarea data-contrib="logro" data-idx="${i}">${(c.logro_esperado || c.logro || '').replace(/</g, '&lt;')}</textarea></td>
                    <td><button class="btn-remove-item" onclick="this.closest('tr').remove()">×</button></td>
                </tr>`;
            });
            html += '</tbody></table><button class="btn-add-item" onclick="addContribRow()" style="margin-top:8px;">+ Agregar Contribución</button>';
            return html;
        }

        function addContribRow() {
            const tbody = document.getElementById('contribTableBody');
            if (!tbody) return;
            const idx = tbody.children.length;
            const tr = document.createElement('tr');
            tr.innerHTML = `<td style="text-align:center;font-weight:600;color:var(--gray-500);">${idx + 1}</td>
                <td><textarea data-contrib="accion" data-idx="${idx}"></textarea></td>
                <td><textarea data-contrib="logro" data-idx="${idx}"></textarea></td>
                <td><button class="btn-remove-item" onclick="this.closest('tr').remove()">×</button></td>`;
            tbody.appendChild(tr);
        }

        function buildAccordionSection(title, content, open = false) {
            return `<div class="accordion-section${open ? ' open' : ''}">
                <div class="accordion-header" onclick="this.parentElement.classList.toggle('open')">
                    <span>${title}</span>${chevronSvg()}
                </div>
                <div class="accordion-body"><div class="accordion-content">${content}</div></div>
            </div>`;
        }

        function openEditarPerfilModal(cargoId) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            if (!cargo) return;
            let perfil = getPerfilForCargo(cargoId);
            if (!perfil) { crearPerfilVacio(cargoId); perfil = getPerfilForCargo(cargoId); }

            state.currentPerfilEditId = cargoId;
            document.getElementById('modalPerfilTitle').textContent = 'Editar Perfil de Cargo';
            document.getElementById('modalPerfilSubtitle').textContent = `${cargo.nombre} — ${cargo.nivelNuevo}`;

            let html = '';
            // 1. Identificación
            html += buildAccordionSection('1. Identificación del Cargo', `
                <div class="form-row"><div><label>Nombre del Cargo</label><input type="text" value="${cargo.nombre.replace(/"/g, '&quot;')}" disabled style="background:var(--gray-100);"></div>
                <div><label>Nivel Jerárquico</label><input type="text" value="${cargo.nivelNuevo}" disabled style="background:var(--gray-100);"></div></div>
                <div class="form-row"><div><label>Ciudad</label><input type="text" id="pf-ciudad" value="${(perfil.ciudad || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Gerencia</label><input type="text" id="pf-gerencia" value="${(perfil.gerencia || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row"><div><label>Área</label><input type="text" id="pf-area" value="${(perfil.area || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Unidad</label><input type="text" id="pf-unidad" value="${(perfil.unidad || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row"><div><label>Puesto al que Reporta</label><input type="text" id="pf-reportaA" value="${(perfil.reportaA || '').replace(/"/g, '&quot;')}"></div>
                <div><label>N° Reportes Directos</label><input type="text" id="pf-numReportes" value="${(perfil.numReportesDirectos || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row full"><div><label>Áreas a su Cargo</label><input type="text" id="pf-areasACargo" value="${(perfil.areasACargo || '').replace(/"/g, '&quot;')}"></div></div>
            `, true);

            // 2. Propósito
            html += buildAccordionSection('2. Propósito Principal del Cargo', `
                <div class="form-row full"><div><label>Propósito</label><textarea id="pf-proposito" rows="4">${(perfil.propositoPrincipal || '').replace(/</g, '&lt;')}</textarea></div></div>
            `);

            // 3. Contribuciones
            html += buildAccordionSection('3. Principales Contribuciones', buildContribTable(perfil.contribuciones));

            // 4. Riesgos
            html += buildAccordionSection('4. Riesgos Críticos de Gestión', buildEditableList(perfil.riesgosCriticos, 'riesgos'));

            // 5. Resultados Clave
            html += buildAccordionSection('5. Resultados Clave', buildEditableList(perfil.resultadosClave, 'resultados'));

            // 6. KPIs
            html += buildAccordionSection('6. Indicadores Clave de Desempeño (KPIs)', buildEditableList(perfil.kpis, 'kpis'));

            // 7-8. Relaciones
            html += buildAccordionSection('7. Relaciones Clave Internas', buildEditableList(perfil.relacionesInternas, 'relInternas'));
            html += buildAccordionSection('8. Relaciones Clave Externas', buildEditableList(perfil.relacionesExternas, 'relExternas'));

            // 9. Formación
            html += buildAccordionSection('9. Formación y Experiencia', `
                <div class="form-row full"><div><label>Formación (Título / Estudios)</label><input type="text" id="pf-formacion" value="${(perfil.formacion || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row full"><div><label>Experiencia</label><input type="text" id="pf-experiencia" value="${(perfil.experiencia || '').replace(/"/g, '&quot;')}"></div></div>
                <label>Otros Conocimientos</label>${buildEditableList(perfil.otrosConocimientos, 'conocimientos')}
            `);

            // 10. Condiciones y Requisitos
            html += buildAccordionSection('10. Condiciones Físicas y Requisitos', `
                <label>Condiciones Físicas de Trabajo</label>${buildEditableList(perfil.condicionesFisicas, 'condiciones')}
                <div style="margin-top:14px;"><label>Otros Requisitos Específicos</label>${buildEditableList(perfil.otrosRequisitos, 'requisitos')}</div>
            `);

            // 11. Competencias (read-only)
            const transComps = state.competenciasTransversales || [];
            const assignedIds = state.asignacionCompCargos.filter(a => a.idCargo === cargoId).map(a => a.idComp);
            const specificComps = state.competencias.filter(comp => assignedIds.includes(comp.id));
            html += buildAccordionSection('11. Competencias (solo lectura)', `
                <p style="font-size:12px;color:var(--gray-500);margin-bottom:10px;">Las competencias se gestionan desde el módulo "Asignar a Cargos".</p>
                <label>Competencias Transversales (Organizacionales)</label>
                <ul class="profile-view-list">${transComps.map(c => `<li>${c.nombre}</li>`).join('')}</ul>
                <label style="margin-top:12px;">Competencias Específicas</label>
                <ul class="profile-view-list">${specificComps.length > 0 ? specificComps.map(c => `<li>${c.nombreNuevo || c.nombre}</li>`).join('') : '<li style="color:var(--gray-400);">Sin competencias asignadas</li>'}</ul>
            `);

            // 12. Aprobaciones
            html += buildAccordionSection('12. Aprobaciones', `
                <div class="form-row"><div><label>Realizado por</label><input type="text" id="pf-realizadoPor" value="${(perfil.realizadoPor || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Aprobado por</label><input type="text" id="pf-aprobadoPor" value="${(perfil.aprobadoPor || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row"><div><label>Fecha</label><input type="text" id="pf-fechaAprobacion" value="${(perfil.fechaAprobacion || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Ocupante Actual</label><input type="text" id="pf-ocupanteActual" value="${(perfil.ocupanteActual || '').replace(/"/g, '&quot;')}"></div></div>
            `);

            document.getElementById('perfilFormAccordion').innerHTML = html;

            // Workflow buttons
            const estado = perfil.estadoPerfil;
            let btns = '<button class="btn-workflow guardar" onclick="guardarPerfilFromForm()">💾 Guardar Borrador</button>';
            if (estado === 'Borrador' || estado === 'Rechazado') {
                btns += '<button class="btn-workflow enviar" onclick="enviarARevision()">📤 Enviar a Revisión</button>';
            }
            if (estado === 'En Revisión') {
                btns += '<button class="btn-workflow aprobar admin-only" onclick="aprobarPerfil()">✅ Aprobar</button>';
                btns += '<button class="btn-workflow rechazar admin-only" onclick="openRechazarPerfilModal()">🔴 Rechazar</button>';
            }
            if (estado === 'Aprobado') {
                btns += '<button class="btn-workflow rechazar" onclick="marcarObsoleto()" style="background:#D97706;">⚠️ Marcar como Obsoleto</button>';
            }
            document.getElementById('perfilWorkflowActions').innerHTML = btns;
            openModal('modalEditarPerfil');
        }

        function readListFromForm(fieldId) {
            const items = [];
            document.querySelectorAll(`#list-${fieldId} .editable-list-item input`).forEach(inp => {
                if (inp.value.trim()) items.push(inp.value.trim());
            });
            return items;
        }

        function readContribsFromForm() {
            const contribs = [];
            document.querySelectorAll('#contribTableBody tr').forEach(tr => {
                const accion = tr.querySelector('[data-contrib="accion"]')?.value?.trim() || '';
                const logro = tr.querySelector('[data-contrib="logro"]')?.value?.trim() || '';
                if (accion || logro) contribs.push({ accion, logro_esperado: logro });
            });
            return contribs;
        }

        function guardarPerfilFromForm() {
            const cargoId = state.currentPerfilEditId;
            const perfil = getPerfilForCargo(cargoId);
            if (!perfil) return;

            perfil.ciudad = document.getElementById('pf-ciudad')?.value || '';
            perfil.gerencia = document.getElementById('pf-gerencia')?.value || '';
            perfil.area = document.getElementById('pf-area')?.value || '';
            perfil.unidad = document.getElementById('pf-unidad')?.value || '';
            perfil.reportaA = document.getElementById('pf-reportaA')?.value || '';
            perfil.numReportesDirectos = document.getElementById('pf-numReportes')?.value || '';
            perfil.areasACargo = document.getElementById('pf-areasACargo')?.value || '';
            perfil.propositoPrincipal = document.getElementById('pf-proposito')?.value || '';
            perfil.contribuciones = readContribsFromForm();
            perfil.riesgosCriticos = readListFromForm('riesgos');
            perfil.resultadosClave = readListFromForm('resultados');
            perfil.kpis = readListFromForm('kpis');
            perfil.relacionesInternas = readListFromForm('relInternas');
            perfil.relacionesExternas = readListFromForm('relExternas');
            perfil.formacion = document.getElementById('pf-formacion')?.value || '';
            perfil.experiencia = document.getElementById('pf-experiencia')?.value || '';
            perfil.otrosConocimientos = readListFromForm('conocimientos');
            perfil.condicionesFisicas = readListFromForm('condiciones');
            perfil.otrosRequisitos = readListFromForm('requisitos');
            perfil.realizadoPor = document.getElementById('pf-realizadoPor')?.value || '';
            perfil.aprobadoPor = document.getElementById('pf-aprobadoPor')?.value || '';
            perfil.fechaAprobacion = document.getElementById('pf-fechaAprobacion')?.value || '';
            perfil.ocupanteActual = document.getElementById('pf-ocupanteActual')?.value || '';

            showToast('Perfil guardado localmente. Recuerde sincronizar.', 'success');
            renderPerfiles();
        }

        function enviarARevision() {
            guardarPerfilFromForm();
            const perfil = getPerfilForCargo(state.currentPerfilEditId);
            if (!perfil) return;
            perfil.estadoPerfil = 'En Revisión';
            state.historialAprobaciones.unshift({
                id: Date.now(), perfilId: state.currentPerfilEditId, accion: 'Enviado a Revisión',
                comentario: '', usuario: 'Admin', fecha: new Date().toISOString()
            });
            showToast('Perfil enviado a revisión', 'info');
            closeModal('modalEditarPerfil');
            renderPerfiles();
        }

        function aprobarPerfil() {
            guardarPerfilFromForm();
            document.getElementById('aprobacionComentario').value = '';
            document.getElementById('aprobacionAreaSelect').value = 'Jefatura Directa';
            openModal('modalAprobacionArea');
        }

        function confirmAprobarPerfil() {
            const perfil = getPerfilForCargo(state.currentPerfilEditId);
            if (!perfil) return;
            
            const area = document.getElementById('aprobacionAreaSelect').value;
            const comentario = document.getElementById('aprobacionComentario').value.trim();
            
            perfil.estadoPerfil = 'Aprobado';
            perfil.aprobadoPor = area;
            
            state.historialAprobaciones.unshift({
                id: Date.now(), perfilId: state.currentPerfilEditId, accion: 'Aprobado',
                comentario: comentario, usuario: area, fecha: new Date().toISOString()
            });
            
            showToast(`Perfil aprobado por ${area}`, 'success');
            closeModal('modalAprobacionArea');
            closeModal('modalEditarPerfil');
            renderPerfiles();
        }

        function openRechazarPerfilModal() {
            guardarPerfilFromForm();
            document.getElementById('rechazoComentario').value = '';
            openModal('modalRechazo');
        }

        function confirmRechazarPerfil() {
            const comentario = document.getElementById('rechazoComentario').value.trim();
            if (!comentario) { showToast('Debe indicar el motivo del rechazo', 'error'); return; }
            const perfil = getPerfilForCargo(state.currentPerfilEditId);
            if (!perfil) return;
            perfil.estadoPerfil = 'Borrador';
            state.historialAprobaciones.unshift({
                id: Date.now(), perfilId: state.currentPerfilEditId, accion: 'Rechazado',
                comentario, usuario: 'Admin', fecha: new Date().toISOString()
            });
            closeModal('modalRechazo');
            closeModal('modalEditarPerfil');
            showToast('Perfil rechazado y devuelto a Borrador', 'info');
            renderPerfiles();
        }

        function marcarObsoleto() {
            const perfil = getPerfilForCargo(state.currentPerfilEditId);
            if (!perfil) return;
            if (!confirm('¿Marcar este perfil como obsoleto?')) return;
            perfil.estadoPerfil = 'Obsoleto';
            state.historialAprobaciones.unshift({
                id: Date.now(), perfilId: state.currentPerfilEditId, accion: 'Marcado Obsoleto',
                comentario: '', usuario: 'Admin', fecha: new Date().toISOString()
            });
            closeModal('modalEditarPerfil');
            showToast('Perfil marcado como obsoleto', 'info');
            renderPerfiles();
        }

        // ─── VER PERFIL (Solo Lectura) ────────────────────────────────────────────
        function openVerPerfilModal(cargoId) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            const perfil = getPerfilForCargo(cargoId);
            if (!cargo) return;
            state.currentPerfilViewId = cargoId;

            document.getElementById('modalVerPerfilTitle').textContent = cargo.nombre;
            document.getElementById('modalVerPerfilSubtitle').textContent = `${cargo.nivelNuevo} — ${getEstadoPerfil(cargoId)}`;

            let html = '';
            if (!perfil) {
                html = '<p style="color:var(--gray-400);text-align:center;padding:40px;">Este cargo no tiene perfil creado aún.</p>';
            } else {
                html += '<div class="profile-view-section"><h4>Identificación</h4><div class="profile-view-grid">';
                html += `<span class="label">Cargo:</span><span class="value">${cargo.nombre}</span>`;
                html += `<span class="label">Nivel:</span><span class="value">${cargo.nivelNuevo}</span>`;
                html += `<span class="label">Ciudad:</span><span class="value">${perfil.ciudad || '—'}</span>`;
                html += `<span class="label">Gerencia:</span><span class="value">${perfil.gerencia || '—'}</span>`;
                html += `<span class="label">Área:</span><span class="value">${perfil.area || '—'}</span>`;
                html += `<span class="label">Unidad:</span><span class="value">${perfil.unidad || '—'}</span>`;
                html += `<span class="label">Reporta a:</span><span class="value">${perfil.reportaA || '—'}</span>`;
                html += `<span class="label">Áreas a cargo:</span><span class="value">${perfil.areasACargo || '—'}</span>`;
                html += `<span class="label">N° Reportes:</span><span class="value">${perfil.numReportesDirectos || '—'}</span>`;
                html += '</div></div>';

                html += `<div class="profile-view-section"><h4>Propósito Principal</h4><p style="font-size:13px;color:var(--gray-700);line-height:1.6;">${perfil.propositoPrincipal || '<em style="color:var(--gray-400);">Sin definir</em>'}</p></div>`;

                if (perfil.contribuciones?.length > 0) {
                    html += '<div class="profile-view-section"><h4>Principales Contribuciones</h4><table class="contrib-table"><thead><tr><th>N°</th><th>Acción</th><th>Logro Esperado</th></tr></thead><tbody>';
                    perfil.contribuciones.forEach((c, i) => { html += `<tr><td style="text-align:center">${i+1}</td><td>${c.accion || ''}</td><td>${c.logro_esperado || c.logro || ''}</td></tr>`; });
                    html += '</tbody></table></div>';
                }

                const listSection = (title, items) => {
                    if (!items || items.length === 0) return '';
                    return `<div class="profile-view-section"><h4>${title}</h4><ul class="profile-view-list">${items.map(i => `<li>${i}</li>`).join('')}</ul></div>`;
                };

                html += listSection('Riesgos Críticos de Gestión', perfil.riesgosCriticos);
                html += listSection('Resultados Clave', perfil.resultadosClave);
                html += listSection('KPIs', perfil.kpis);
                html += listSection('Relaciones Internas', perfil.relacionesInternas);
                html += listSection('Relaciones Externas', perfil.relacionesExternas);

                html += `<div class="profile-view-section"><h4>Formación y Experiencia</h4><div class="profile-view-grid">
                    <span class="label">Formación:</span><span class="value">${perfil.formacion || '—'}</span>
                    <span class="label">Experiencia:</span><span class="value">${perfil.experiencia || '—'}</span>
                </div></div>`;
                html += listSection('Otros Conocimientos', perfil.otrosConocimientos);
                html += listSection('Condiciones Físicas', perfil.condicionesFisicas);
                html += listSection('Otros Requisitos', perfil.otrosRequisitos);

                html += `<div class="profile-view-section"><h4>Aprobaciones</h4><div class="profile-view-grid">
                    <span class="label">Realizado por:</span><span class="value">${perfil.realizadoPor || '—'}</span>
                    <span class="label">Aprobado por:</span><span class="value">${perfil.aprobadoPor || '—'}</span>
                    <span class="label">Fecha:</span><span class="value">${perfil.fechaAprobacion || '—'}</span>
                    <span class="label">Ocupante:</span><span class="value">${perfil.ocupanteActual || '—'}</span>
                </div></div>`;
            }

            document.getElementById('modalVerPerfilBody').innerHTML = html;
            openModal('modalVerPerfil');
        }

        function parseWordHtml(htmlString) {
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlString, 'text/html');
            const textContent = doc.body.textContent || '';
            const allTextLines = textContent.split('\n').map(l => l.trim()).filter(l => l);

            const data = {
                nombreCargo: '', ciudad: '', gerencia: '', area: '', unidad: '', reportaA: '', areasACargo: '',
                numReportesDirectos: '', propositoPrincipal: '', contribuciones: [],
                riesgosCriticos: [], resultadosClave: [], kpis: [], relacionesInternas: [],
                relacionesExternas: [], formacion: '', experiencia: '', otrosConocimientos: [],
                condicionesFisicas: [], otrosRequisitos: [], realizadoPor: '', aprobadoPor: '',
                fechaAprobacion: '', ocupanteActual: ''
            };

            // Heuristic 1: Table parsing for Contribuciones
            const tables = doc.querySelectorAll('table');
            tables.forEach(table => {
                const text = table.textContent.toLowerCase();
                if (text.includes('acciones') && text.includes('logro esperado')) {
                    const rows = table.querySelectorAll('tr');
                    rows.forEach(tr => {
                        const cells = tr.querySelectorAll('td, th');
                        if (cells.length >= 2) {
                            const num = cells[0].textContent.trim();
                            const accion = cells[1].textContent.trim();
                            const logro = cells[2] ? cells[2].textContent.trim() : '';
                            if (num && !isNaN(parseInt(num)) && accion && accion.toLowerCase() !== 'acciones') {
                                data.contribuciones.push({ numero: num, accion: accion, logro_esperado: logro });
                            }
                        }
                    });
                }
            });

            // Heuristic 2: Line by line sequential parsing
            let section = '';
            for (let i = 0; i < allTextLines.length; i++) {
                const line = allTextLines[i];
                const lower = line.toLowerCase();

                if (lower.includes('ciudad:') && lower.includes('gerencia:')) {
                    const parts = line.split(/gerencia:/i);
                    data.ciudad = parts[0].replace(/ciudad:/i, '').trim();
                    data.gerencia = parts[1] ? parts[1].trim() : '';
                } else if (lower.startsWith('área:') || lower.startsWith('area:')) {
                    const parts = line.split(/unidad:/i);
                    data.area = parts[0].replace(/área:|area:/i, '').trim();
                    if (parts.length > 1) data.unidad = parts[1].trim();
                } else if (lower.startsWith('puesto al que reporta:')) {
                    data.reportaA = line.replace(/puesto al que reporta:/i, '').trim();
                } else if (lower.startsWith('áreas a su cargo:') || lower.startsWith('areas a su cargo:')) {
                    const parts = line.split(/nº de reportes directos:|n° de reportes directos:/i);
                    data.areasACargo = parts[0].replace(/áreas a su cargo:|areas a su cargo:/i, '').trim();
                    if (parts.length > 1) data.numReportesDirectos = parts[1].trim();
                } else if (lower.startsWith('propósito principal del cargo:')) {
                    section = 'proposito';
                } else if (lower.includes('principales contribuciones')) {
                    section = 'contribuciones_skip'; // Already parsed via tables
                } else if (lower.includes('riesgos críticos de gestión')) {
                    section = 'riesgos';
                } else if (lower.includes('resultados claves:')) {
                    section = 'resultados';
                } else if (lower.includes('indicadores clave de desempeño')) {
                    section = 'kpis';
                } else if (lower.includes('relaciones claves internas') || lower.includes('relaciones clave internas')) {
                    section = 'relaciones_int';
                } else if (lower.includes('relaciones clave externas') || lower.includes('relaciones claves externas')) {
                    section = 'relaciones_ext';
                } else if (lower.startsWith('formación (estudios')) {
                    data.formacion = line.split(':')[1]?.trim() || '';
                    section = '';
                } else if (lower.startsWith('experiencia:')) {
                    data.experiencia = line.split(':')[1]?.trim() || '';
                    section = '';
                } else if (lower.startsWith('otros conocimientos')) {
                    section = 'conocimientos';
                } else if (lower.includes('condiciones físicas de trabajo')) {
                    section = 'condiciones';
                } else if (lower.includes('otros requisitos específico')) {
                    section = 'requisitos';
                } else if (lower.startsWith('realizado por:')) {
                    const parts = line.split(/aprobado por:/i);
                    data.realizadoPor = parts[0].replace(/realizado por:/i, '').trim();
                    if (parts.length > 1) data.aprobadoPor = parts[1].trim();
                    section = '';
                } else if (lower.startsWith('fecha ') && (lower.includes('ocupante:') || allTextLines[i+1]?.toLowerCase().includes('ocupante:'))) {
                    const parts = line.split(/ocupante:/i);
                    data.fechaAprobacion = parts[0].replace(/fecha /i, '').trim();
                    if (parts.length > 1) data.ocupanteActual = parts[1].trim();
                    section = '';
                } else {
                    // Collect line into current section
                    const cleanLine = line.replace(/^[\-•o\d]+[\.\)]?\s*/, '').trim();
                    if (cleanLine && cleanLine.length > 2 && section && section !== 'contribuciones_skip') {
                        if (section === 'proposito') {
                            // Don't append if it's the instruction hint text
                            if (!lower.includes('identifique brevemente el nivel')) {
                                data.propositoPrincipal += (data.propositoPrincipal ? ' ' : '') + line;
                            }
                        }
                        else if (section === 'riesgos' && !lower.includes('aspectos que pudieran afectar') && !lower.includes('puntos críticos de gestión')) data.riesgosCriticos.push(cleanLine);
                        else if (section === 'resultados' && !lower.includes('indica los principales')) data.resultadosClave.push(cleanLine);
                        else if (section === 'kpis') data.kpis.push(cleanLine);
                        else if (section === 'relaciones_int') data.relacionesInternas.push(cleanLine);
                        else if (section === 'relaciones_ext') data.relacionesExternas.push(cleanLine);
                        else if (section === 'conocimientos') data.otrosConocimientos.push(cleanLine);
                        else if (section === 'condiciones' && !lower.includes('condiciones físicas de trabajo')) data.condicionesFisicas.push(cleanLine);
                        else if (section === 'requisitos' && !lower.includes('otros requisitos específico')) data.otrosRequisitos.push(cleanLine);
                    }
                }
                
                // Extract possible Cargo name from first few lines
                if (i > 0 && i < 6 && !data.nombreCargo && !lower.includes('fecha') && !lower.includes('descripción de cargo')) {
                    // Usually the cargo name is right after the header
                    if (line.length > 5 && !line.includes(':')) {
                        data.nombreCargo = line.replace(/\.$/, '').trim(); 
                    }
                }
            }

            return data;
        }

        // ─── HISTORIAL ──────────────────────────────────────────────────────────────
        function openHistorialModal(cargoId) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            const hist = state.historialAprobaciones.filter(h => h.perfilId === cargoId);

            const colorMap = { 'Creado': '#10B981', 'Enviado a Revisión': '#3B82F6', 'Aprobado': '#10B981', 'Rechazado': '#EF4444', 'Editado': '#F59E0B', 'Marcado Obsoleto': '#D97706' };

            let html = `<h3 style="font-size:15px;margin-bottom:16px;">${cargo?.nombre || cargoId}</h3>`;
            if (hist.length === 0) {
                html += '<p style="color:var(--gray-400);text-align:center;">Sin historial de acciones.</p>';
            } else {
                html += '<div class="historial-timeline">';
                hist.forEach(h => {
                    const fecha = h.fecha ? new Date(h.fecha).toLocaleString('es-CL') : '';
                    html += `<div class="historial-item">
                        <div class="historial-dot" style="background:${colorMap[h.accion] || '#94A3B8'}"></div>
                        <div style="flex:1;"><strong>${h.accion}</strong>${h.comentario ? `<br><span style="color:var(--gray-500);font-size:12px;">${h.comentario}</span>` : ''}<br><span class="historial-fecha">${fecha} — ${h.usuario}</span></div>
                    </div>`;
                });
                html += '</div>';
            }
            document.getElementById('modalHistorialBody').innerHTML = html;
            openModal('modalHistorial');
        }

        // ─── WORD IMPORT (BULK & HTML PARSING) ──────────────────────────────────────
        function handleWordDrop(event) {
            event.preventDefault();
            document.getElementById('wordDropzone').classList.remove('dragover');
            const files = event.dataTransfer.files;
            if (files.length > 0) processWordFiles(files);
        }

        function handleWordFileSelect(event) {
            const files = event.target.files;
            if (files.length > 0) processWordFiles(files);
        }

        async function processWordFiles(files) {
            showToast(`Procesando ${files.length} archivo(s)...`, 'info');
            document.getElementById('wordDropzone').style.display = 'none';
            document.getElementById('importInbox').style.display = 'block';
            
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                if (!file.name.endsWith('.docx')) {
                    showToast(`Archivo omitido: ${file.name} (Solo .docx)`, 'error');
                    continue;
                }
                
                try {
                    const arrayBuffer = await file.arrayBuffer();
                    // Use convertToHtml to keep table structures for better parsing
                    const result = await mammoth.convertToHtml({ arrayBuffer });
                    const html = result.value;
                    const parsed = parseWordHtml(html);
                    
                    // Push to inbox state
                    state.importInbox = state.importInbox || [];
                    
                    // Attempt auto-match cargo name
                    let matchedCargoId = '';
                    if (parsed.nombreCargo) {
                        const match = state.cargos.find(c => c.nombre.toLowerCase() === parsed.nombreCargo.toLowerCase());
                        if (match) matchedCargoId = match.idCargo;
                    }

                    const inboxItem = {
                        id: 'inb_' + Date.now() + '_' + i,
                        fileName: file.name,
                        data: parsed,
                        matchedCargoId: matchedCargoId,
                        status: 'Por revisar'
                    };
                    state.importInbox.push(inboxItem);

                } catch (err) {
                    console.error('Error processing Word:', err);
                    showToast(`Error al procesar ${file.name}`, 'error');
                }
            }
            renderInboxTable();
            showToast('Archivos procesados correctamente', 'success');
        }

        function renderInboxTable() {
            const tbody = document.querySelector('#importInboxTable tbody');
            tbody.innerHTML = '';
            (state.importInbox || []).forEach(item => {
                const tr = document.createElement('tr');
                let cargoStr = 'No asignado / Nuevo';
                if (item.matchedCargoId) {
                    const c = state.cargos.find(c => c.idCargo === item.matchedCargoId);
                    if (c) cargoStr = c.nombre;
                }

                tr.innerHTML = `
                    <td><strong>${item.fileName}</strong><br><small style="color:var(--gray-500);">${item.data.nombreCargo || 'Nombre no detectado'}</small></td>
                    <td>${cargoStr}</td>
                    <td><span class="badge ${item.status === 'Importado' ? 'badge-active' : 'badge-pending'}">${item.status}</span></td>
                    <td style="text-align:center;">
                        ${item.status === 'Por revisar' ? `<button class="btn-workflow enviar" style="padding:4px 8px;font-size:12px;" onclick="reviewInboxItem('${item.id}')">Revisar</button>` : ''}
                    </td>
                `;
                tbody.appendChild(tr);
            });
        }

        function reviewInboxItem(itemId) {
            const item = state.importInbox.find(i => i.id === itemId);
            if (!item) return;

            state.currentInboxReviewId = itemId;
            state.importTempData = item.data;
            document.getElementById('importFileName').textContent = item.fileName;

            // Populate cargo dropdown
            const select = document.getElementById('importTargetCargo');
            select.innerHTML = '<option value="">— Seleccione cargo destino —</option>' +
                '<option value="__NEW__">+ Crear nuevo cargo</option>' +
                state.cargos.map(c => `<option value="${c.idCargo}" ${c.idCargo === item.matchedCargoId ? 'selected' : ''}>${c.nombre} (${c.nivelNuevo})</option>`).join('');

            // Build import preview form
            buildImportPreviewForm(item.data);
            
            document.getElementById('importPreview').style.display = 'block';
            document.getElementById('importPreview').scrollIntoView({ behavior: 'smooth' });
        }

        function cancelImport() {
            document.getElementById('importPreview').style.display = 'none';
            state.currentInboxReviewId = null;
        }

        function parseWordContent(text) {
            const lines = text.split('\n').map(l => l.trim()).filter(l => l);
            const data = {
                ciudad: '', gerencia: '', area: '', unidad: '', reportaA: '', areasACargo: '',
                numReportesDirectos: '', propositoPrincipal: '', contribuciones: [],
                riesgosCriticos: [], resultadosClave: [], kpis: [], relacionesInternas: [],
                relacionesExternas: [], formacion: '', experiencia: '', otrosConocimientos: [],
                condicionesFisicas: [], otrosRequisitos: [], realizadoPor: '', aprobadoPor: '',
                fechaAprobacion: '', ocupanteActual: ''
            };

            // Heuristic keyword-based parsing
            let section = '';
            let contribBuffer = [];

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                const lower = line.toLowerCase();

                // Detect sections
                if (lower.includes('ciudad:')) { data.ciudad = line.split(':').slice(1).join(':').trim(); continue; }
                if (lower.includes('gerencia') && !lower.includes('gerencias') && line.includes(':')) { data.gerencia = line.split(':').slice(1).join(':').trim(); section = ''; continue; }
                if (lower.startsWith('área:') || lower.startsWith('area:')) { data.area = line.split(':').slice(1).join(':').trim(); continue; }
                if (lower.startsWith('unidad:')) { data.unidad = line.split(':').slice(1).join(':').trim(); continue; }
                if (lower.includes('puesto al que reporta') || lower.includes('reporta a')) { data.reportaA = line.split(':').slice(1).join(':').trim(); continue; }
                if (lower.includes('áreas a su cargo') || lower.includes('areas a su cargo')) { data.areasACargo = line.split(':').slice(1).join(':').trim(); continue; }
                if (lower.includes('reportes directos')) { data.numReportesDirectos = line.split(':').slice(1).join(':').trim(); continue; }

                if (lower.includes('propósito principal') || lower.includes('proposito principal')) { section = 'proposito'; continue; }
                if (lower.includes('principales contribuciones')) { section = 'contribuciones'; continue; }
                if (lower.includes('acciones') && lower.includes('logro')) { continue; }
                if (lower.includes('riesgos críticos') || lower.includes('riesgos criticos')) { section = 'riesgos'; continue; }
                if (lower.includes('resultados clave') || lower.includes('resultados claves')) { section = 'resultados'; continue; }
                if (lower.includes('indicadores clave') || lower.includes('kpi')) { section = 'kpis'; continue; }
                if (lower.includes('relaciones clave') && lower.includes('interna')) { section = 'relInternas'; continue; }
                if (lower.includes('relaciones clave') && lower.includes('externa')) { section = 'relExternas'; continue; }
                if (lower.includes('formación') || lower.includes('formacion')) {
                    if (line.includes(':')) data.formacion = line.split(':').slice(1).join(':').trim();
                    section = 'formacion'; continue;
                }
                if (lower.includes('experiencia:') || lower === 'experiencia') {
                    if (line.includes(':')) data.experiencia = line.split(':').slice(1).join(':').trim();
                    section = 'experiencia'; continue;
                }
                if (lower.includes('otros conocimientos')) { section = 'conocimientos'; continue; }
                if (lower.includes('competencias corporativas') || lower.includes('competencias del cargo')) { section = 'skip'; continue; }
                if (lower.includes('condiciones') && lower.includes('físicas')) { section = 'condiciones'; continue; }
                if (lower.includes('otros requisitos')) { section = 'requisitos'; continue; }
                if (lower.includes('realizado por')) { data.realizadoPor = line.split(':').slice(1).join(':').trim(); section = ''; continue; }
                if (lower.includes('aprobado por')) { data.aprobadoPor = line.split(':').slice(1).join(':').trim(); section = ''; continue; }
                if (lower.includes('fecha') && !lower.includes('fecha de')) { data.fechaAprobacion = line.split(':').slice(1).join(':').trim() || line.replace(/fecha/i, '').trim(); section = ''; continue; }
                if (lower.includes('ocupante')) { data.ocupanteActual = line.split(':').slice(1).join(':').trim(); section = ''; continue; }

                // Accumulate based on current section
                if (section === 'proposito') { data.propositoPrincipal += (data.propositoPrincipal ? ' ' : '') + line; }
                else if (section === 'contribuciones') {
                    const numMatch = line.match(/^(\d+)\s+(.*)/);
                    if (numMatch) {
                        // Might be action, next line might be logro
                        contribBuffer.push({ accion: numMatch[2], logro_esperado: '' });
                    } else if (contribBuffer.length > 0 && !contribBuffer[contribBuffer.length - 1].logro_esperado) {
                        contribBuffer[contribBuffer.length - 1].logro_esperado = line;
                    }
                }
                else if (section === 'riesgos') { data.riesgosCriticos.push(line); }
                else if (section === 'resultados') { data.resultadosClave.push(line); }
                else if (section === 'kpis') { data.kpis.push(line); }
                else if (section === 'relInternas') { data.relacionesInternas.push(line); }
                else if (section === 'relExternas') { data.relacionesExternas.push(line); }
                else if (section === 'conocimientos') { data.otrosConocimientos.push(line); }
                else if (section === 'condiciones') { data.condicionesFisicas.push(line); }
                else if (section === 'requisitos') { data.otrosRequisitos.push(line); }
            }

            if (contribBuffer.length > 0) data.contribuciones = contribBuffer;
            return data;
        }

        function buildImportPreviewForm(data) {
            let html = '';
            html += buildAccordionSection('Identificación', `
                <div class="form-row"><div><label>Ciudad</label><input type="text" id="imp-ciudad" value="${(data.ciudad || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Gerencia</label><input type="text" id="imp-gerencia" value="${(data.gerencia || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row"><div><label>Área</label><input type="text" id="imp-area" value="${(data.area || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Reporta a</label><input type="text" id="imp-reportaA" value="${(data.reportaA || '').replace(/"/g, '&quot;')}"></div></div>
            `, true);
            html += buildAccordionSection('Propósito', `<div class="form-row full"><div><textarea id="imp-proposito" rows="4">${(data.propositoPrincipal || '').replace(/</g, '&lt;')}</textarea></div></div>`);
            html += buildAccordionSection('Contribuciones (' + (data.contribuciones?.length || 0) + ' detectadas)', `<p style="font-size:12px;color:var(--gray-500);">Se importarán ${data.contribuciones?.length || 0} contribuciones encontradas en el documento.</p>`);
            html += buildAccordionSection('Formación', `
                <div class="form-row full"><div><label>Formación</label><input type="text" id="imp-formacion" value="${(data.formacion || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row full"><div><label>Experiencia</label><input type="text" id="imp-experiencia" value="${(data.experiencia || '').replace(/"/g, '&quot;')}"></div></div>
            `);
            html += buildAccordionSection('Datos de Aprobación', `
                <div class="form-row"><div><label>Realizado por</label><input type="text" id="imp-realizadoPor" value="${(data.realizadoPor || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Aprobado por</label><input type="text" id="imp-aprobadoPor" value="${(data.aprobadoPor || '').replace(/"/g, '&quot;')}"></div></div>
                <div class="form-row"><div><label>Fecha</label><input type="text" id="imp-fecha" value="${(data.fechaAprobacion || '').replace(/"/g, '&quot;')}"></div>
                <div><label>Ocupante</label><input type="text" id="imp-ocupante" value="${(data.ocupanteActual || '').replace(/"/g, '&quot;')}"></div></div>
            `);
            document.getElementById('importFormContainer').innerHTML = html;
        }

        function cancelImport() {
            state.importTempData = null;
            document.getElementById('importPreview').classList.remove('visible');
            document.getElementById('wordDropzone').style.display = '';
            document.getElementById('wordFileInput').value = '';
        }

        function confirmImport() {
            const targetCargoId = document.getElementById('importTargetCargo').value;
            if (!targetCargoId) { showToast('Seleccione un cargo destino', 'error'); return; }

            const data = state.importTempData;
            if (!data) return;

            // Read editable values from import form
            data.ciudad = document.getElementById('imp-ciudad')?.value || data.ciudad;
            data.gerencia = document.getElementById('imp-gerencia')?.value || data.gerencia;
            data.area = document.getElementById('imp-area')?.value || data.area;
            data.reportaA = document.getElementById('imp-reportaA')?.value || data.reportaA;
            data.propositoPrincipal = document.getElementById('imp-proposito')?.value || data.propositoPrincipal;
            data.formacion = document.getElementById('imp-formacion')?.value || data.formacion;
            data.experiencia = document.getElementById('imp-experiencia')?.value || data.experiencia;
            data.realizadoPor = document.getElementById('imp-realizadoPor')?.value || data.realizadoPor;
            data.aprobadoPor = document.getElementById('imp-aprobadoPor')?.value || data.aprobadoPor;
            data.fechaAprobacion = document.getElementById('imp-fecha')?.value || data.fechaAprobacion;
            data.ocupanteActual = document.getElementById('imp-ocupante')?.value || data.ocupanteActual;

            // Create or update perfil
            let perfil = getPerfilForCargo(targetCargoId);
            if (!perfil) {
                perfil = { id: targetCargoId, estadoPerfil: 'Borrador', version: 'V1', notasInternas: '' };
                state.perfilesCargo.push(perfil);
            }

            Object.assign(perfil, {
                ciudad: data.ciudad, gerencia: data.gerencia, area: data.area, unidad: data.unidad || '',
                reportaA: data.reportaA, areasACargo: data.areasACargo || '', numReportesDirectos: data.numReportesDirectos || '',
                propositoPrincipal: data.propositoPrincipal, contribuciones: data.contribuciones || [],
                riesgosCriticos: data.riesgosCriticos || [], resultadosClave: data.resultadosClave || [],
                kpis: data.kpis || [], relacionesInternas: data.relacionesInternas || [],
                relacionesExternas: data.relacionesExternas || [], formacion: data.formacion,
                experiencia: data.experiencia, otrosConocimientos: data.otrosConocimientos || [],
                condicionesFisicas: data.condicionesFisicas || [], otrosRequisitos: data.otrosRequisitos || [],
                realizadoPor: data.realizadoPor, aprobadoPor: data.aprobadoPor,
                fechaAprobacion: data.fechaAprobacion, ocupanteActual: data.ocupanteActual,
                estadoPerfil: 'Borrador'
            });

            state.historialAprobaciones.unshift({
                id: Date.now(), perfilId: targetCargoId, accion: 'Creado',
                comentario: 'Importado desde archivo Word', usuario: 'Admin', fecha: new Date().toISOString()
            });

            cancelImport();
            showToast('Perfil importado exitosamente como Borrador', 'success');
            switchView('perfiles');
        }

        // ─── EXPORT PROFILE PDF (REWRITTEN — Complete, No Colors) ────────────────
        async function getBase64ImageFromUrl(imageUrl) {
            return new Promise((resolve, reject) => {
                let img = new Image();
                img.crossOrigin = 'Anonymous';
                img.onload = () => {
                    let canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    let ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    resolve(canvas.toDataURL('image/png'));
                };
                img.onerror = error => reject(error);
                img.src = imageUrl;
            });
        }

        async function exportCargoProfilePDF(cargoId) {
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            if (!cargo) { showToast('Cargo no encontrado', 'error'); return; }
            const perfil = getPerfilForCargo(cargoId);

            showToast('Generando PDF estructurado...', 'info');
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

            const primaryColor = [27, 58, 92]; // #1B3A5C Salfa Blue
            const secondaryColor = [199, 32, 40]; // #C72028 Salfa Red
            const lightGray = [240, 240, 240];

            let startY = 15;

            // 1. HEADER LOGO
            try {
                const logoBase64 = await getBase64ImageFromUrl('SALFASUR_Logo3.png');
                doc.addImage(logoBase64, 'PNG', 14, 8, 35, 13);
            } catch (e) { console.warn('Logo not loaded', e); }

            doc.setFont('helvetica', 'bold');
            doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
            doc.setLineWidth(0.5);
            doc.line(14, 28, 196, 28);

            let startY = 35;

            // 2. IDENTIFICACIÓN DEL CARGO
            doc.autoTable({
                startY: startY,
                head: [['IDENTIFICACIÓN DEL CARGO', '']],
                body: [
                    ['Nombre del Cargo:', cargo.nombre],
                    ['Nivel en Jerarquía:', cargo.nivelNuevo],
                    ['Ciudad / Sucursal:', perfil?.ciudad || 'No especificado'],
                    ['Gerencia:', perfil?.gerencia || 'No especificado'],
                    ['Área / Departamento:', perfil?.area || 'No especificado'],
                    ['Unidad:', perfil?.unidad || 'No especificado'],
                    ['Reporta a:', perfil?.reportaA || 'No especificado'],
                    ['Áreas a Cargo:', perfil?.areasACargo || 'No aplica'],
                    ['Reportes Directos:', perfil?.numReportesDirectos || 'No aplica'],
                    ['Ocupante Actual:', perfil?.ocupanteActual || 'No especificado']
                ],
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                columnStyles: {
                    0: { fontStyle: 'bold', cellWidth: 50, fillColor: [240, 245, 250] },
                    1: { cellWidth: 128 }
                },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 3. PROPÓSITO Y CONTRIBUCIONES
            const proposito = perfil?.propositoPrincipal || 'Sin definir';
            let contribucionesTexto = '';
            if (perfil?.contribuciones && perfil.contribuciones.length > 0) {
                contribucionesTexto = '\n\nTareas y Funciones Principales:\n' + perfil.contribuciones.map(c => `• ${c.accion} (Esperado: ${c.logro_esperado || c.logroEsperado || 'N/A'})`).join('\n');
            }
            
            doc.autoTable({
                startY: startY,
                head: [['PROPÓSITO Y FUNCIONES PRINCIPALES']],
                body: [
                    ['Propósito del Cargo:\n' + proposito + contribucionesTexto]
                ],
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { cellPadding: 4, fontSize: 10, valign: 'top' },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 4. RESULTADOS CLAVE Y KPIs
            const resultadosBody = [];
            if (perfil?.resultadosClave && perfil.resultadosClave.length > 0) {
                perfil.resultadosClave.forEach(r => resultadosBody.push([r, 'Resultado Clave']));
            }
            if (perfil?.kpis && perfil.kpis.length > 0) {
                perfil.kpis.forEach(k => resultadosBody.push([k, 'KPI']));
            }
            if (resultadosBody.length === 0) {
                resultadosBody.push(['Sin definir', '-']);
            }

            doc.autoTable({
                startY: startY,
                head: [['Puntos Críticos / Indicadores', 'Tipo']],
                body: resultadosBody,
                theme: 'grid',
                headStyles: { fillColor: secondaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 5. PERFIL DE COMPETENCIAS
            // Transversales
            const transComps = [...(state.competenciasTransversales || [])].sort((a,b)=>a.id.localeCompare(b.id));
            const transBody = transComps.map(c => [c.id, c.nombre, c.descripcion]);
            
            doc.autoTable({
                startY: startY,
                head: [['ID', 'Competencias Transversales (Organizacionales)', 'Descripción']],
                body: transBody,
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                columnStyles: {
                    0: { fontStyle: 'bold', cellWidth: 15, halign: 'center' },
                    1: { fontStyle: 'bold', cellWidth: 50 },
                    2: { cellWidth: 113 }
                },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // Específicas
            const assignedIds = state.asignacionCompCargos.filter(a => a.idCargo === cargoId).map(a => a.idComp);
            let specificComps = state.competencias.filter(comp => assignedIds.includes(comp.id));
            
            specificComps.sort((a, b) => {
                let na = parseFloat(a.id.replace(/[^0-9.]/g, ''));
                let nb = parseFloat(b.id.replace(/[^0-9.]/g, ''));
                if (!isNaN(na) && !isNaN(nb)) return na - nb;
                return a.id.localeCompare(b.id);
            });

            let specBody = specificComps.length > 0 
                ? specificComps.map(c => [c.id, c.nombreNuevo || c.nombre, c.justificacion || 'Competencia técnica asignada según el perfil requerido.'])
                : [['-', 'Sin competencias específicas asignadas', '-']];

            doc.autoTable({
                startY: startY,
                head: [['ID', 'Competencias Específicas (Técnicas / Funcionales)', 'Detalle']],
                body: specBody,
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                columnStyles: {
                    0: { fontStyle: 'bold', cellWidth: 15, halign: 'center' },
                    1: { fontStyle: 'bold', cellWidth: 50 },
                    2: { cellWidth: 113 }
                },
                margin: { left: 14, right: 14 }
            });

            // Footer / Firma
            startY = doc.lastAutoTable.finalY + 30;
            if (startY > 270) { doc.addPage(); startY = 40; }
            
            doc.setDrawColor(0,0,0);
            doc.setLineWidth(0.5);
            doc.line(40, startY, 90, startY);
            doc.line(120, startY, 170, startY);
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.text('Firma Jefatura Directa', 65, startY + 5, { align: 'center' });
            doc.text('Firma Colaborador', 145, startY + 5, { align: 'center' });

            const safeName = cargo.nombre.replace(/[^a-z0-9]/gi, '_').toLowerCase();
            doc.save(`Perfil_Cargo_${safeName}.pdf`);
            showToast('PDF exportado exitosamente', 'success');
        }

        // ─── HELPERS ────────────────────────────────────────────────────────────────
        function getBadgeHtml(estado) {
            const map = {
                'Activa': '<span class="badge badge-active"><span class="badge-dot" style="background:var(--status-active);"></span>Activa</span>',
                'Pendiente': '<span class="badge badge-pending"><span class="badge-dot" style="background:var(--status-pending);"></span>Pendiente</span>',
                'Eliminada': '<span class="badge badge-eliminated"><span class="badge-dot" style="background:var(--status-eliminated);"></span>Eliminada</span>',
                'Modificada': '<span class="badge badge-modified"><span class="badge-dot" style="background:var(--status-modified);"></span>Modificada</span>',
            };
            return map[estado] || `<span class="badge">${estado}</span>`;
        }

        function getNivelBadgeHtml(nivel) {
            const map = {
                'Superior Estratégico': '<span class="badge badge-cardinal">Superior Estratégico</span>',
                'Superior Táctico': '<span class="badge badge-superior">Superior Táctico</span>',
                'Intermedio': '<span class="badge badge-intermedio">Intermedio</span>',
                'Inicial': '<span class="badge badge-inicial">Inicial</span>',
                'Pendiente': '<span class="badge badge-pending">Pendiente</span>',
                'Eliminada': '<span class="badge badge-eliminated">Eliminada</span>',
            };
            return map[nivel] || `<span class="badge">${nivel}</span>`;
        }

        function showToast(message, type = 'info') {
            const container = document.getElementById('toastContainer');
            const toast = document.createElement('div');
            toast.className = `toast ${type}`;
            const icons = {
                success: '&#10003;',
                error: '&#10007;',
                info: '&#8505;'
            };
            toast.innerHTML = `<span style="font-size:16px;">${icons[type] || icons.info}</span> ${message}`;
            container.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(100%)';
                toast.style.transition = 'all 0.3s ease';
                setTimeout(() => toast.remove(), 300);
            }, 3500);
        }

        // ─── PROPUESTA TAXONÓMICA Y ELIMINACIONES ────────────────────────────────────
        function updateProposalButtonsVisibility() {
            const isVisibleDiag = state.excelLoaded && state.fallasModelo && state.fallasModelo.length > 0;
            const btnNuevo = document.getElementById('btn-propuesta-nuevo-sistema');
            if (btnNuevo) btnNuevo.style.display = isVisibleDiag ? 'inline-flex' : 'none';
        }

        // ─── IMPORTACIÓN DE EXCEL (CARGOS) ──────────────────────────────────────────
        let importCargosHeaders = [];
        let importCargosData = [];
        let importCargosPreview = [];

        async function handleCargosFileUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            document.getElementById('uploadLoader').style.display = 'block';
            document.getElementById('dragDropArea').style.display = 'none';

            try {
                const data = await file.arrayBuffer();
                const workbook = new ExcelJS.Workbook();
                await workbook.xlsx.load(data);
                
                const worksheet = workbook.worksheets[0]; // Tomar la primera hoja
                importCargosData = [];
                importCargosHeaders = [];

                // Asumimos que la fila 1 son encabezados
                const headerRow = worksheet.getRow(1);
                headerRow.eachCell((cell, colNumber) => {
                    importCargosHeaders.push({
                        text: cell.value ? cell.value.toString().trim() : `Col ${colNumber}`,
                        colIndex: colNumber
                    });
                });

                worksheet.eachRow((row, rowNumber) => {
                    if (rowNumber > 1) { // Ignorar cabecera
                        const rowData = {};
                        importCargosHeaders.forEach(h => {
                            const cellValue = row.getCell(h.colIndex).value;
                            rowData[h.text] = cellValue !== null && cellValue !== undefined ? cellValue.toString().trim() : '';
                        });
                        // Solo agregar si tiene algún dato
                        if (Object.values(rowData).some(v => v !== '')) {
                            importCargosData.push(rowData);
                        }
                    }
                });

                populateCargosMappingSelects();
                
                document.getElementById('uploadLoader').style.display = 'none';
                document.getElementById('dragDropArea').style.display = 'block';
                event.target.value = ''; // reset
                
                closeModal('modalImportCargos');
                openModal('modalMapCargos');

            } catch (err) {
                console.error("Error leyendo Excel:", err);
                document.getElementById('uploadLoader').style.display = 'none';
                document.getElementById('dragDropArea').style.display = 'block';
                showToast("Error al procesar el archivo Excel. Asegúrese de que sea un archivo válido.", "error");
            }
        }

        function populateCargosMappingSelects() {
            const selects = [
                { id: 'mapCargoName', keywords: ['cargo real', 'cargo', 'nombre'] },
                { id: 'mapCargoCategory', keywords: ['clasificacion', 'categoria'] },
                { id: 'mapCargoBuk', keywords: ['buk'] },
                { id: 'mapCargoArea', keywords: ['area', 'área'] },
                { id: 'mapCargoSucursal', keywords: ['sucursal'] }
            ];

            selects.forEach(s => {
                const selectEl = document.getElementById(s.id);
                // Keep first option (empty/placeholder)
                const firstOpt = selectEl.options[0];
                selectEl.innerHTML = '';
                selectEl.appendChild(firstOpt);

                let bestMatch = '';

                // Add all options to the select
                importCargosHeaders.forEach(h => {
                    const opt = document.createElement('option');
                    opt.value = h.text;
                    opt.textContent = h.text;
                    selectEl.appendChild(opt);
                });

                // 1. Exact match attempt
                const exactMatch = importCargosHeaders.find(h => s.keywords.some(kw => h.text.toLowerCase() === kw));
                if (exactMatch) bestMatch = exactMatch.text;
                
                // 2. Contains match attempt
                if (!bestMatch) {
                    const partialMatch = importCargosHeaders.find(h => s.keywords.some(kw => h.text.toLowerCase().includes(kw)));
                    if (partialMatch) bestMatch = partialMatch.text;
                }

                if (bestMatch) {
                    selectEl.value = bestMatch;
                }
            });
        }

        function recommendLevelByCargoCategory(category, name) {
            const lowerCat = category ? category.toLowerCase() : '';
            const lowerName = name.toLowerCase();
            
            const rules = [
                {
                    level: 'Superior Estratégico',
                    keywords: ['gerente', 'subgerente', 'director']
                },
                {
                    level: 'Superior Táctico',
                    keywords: ['jefe', 'subjefe', 'coordinador', 'supervisor']
                },
                {
                    level: 'Intermedio',
                    keywords: ['analista', 'encargado', 'encargada', 'asesor', 'ejecutivo', 'especialista', 'administrativo', 'vendedor', 'junior', 'senior', 'sr']
                },
                {
                    level: 'Inicial',
                    keywords: ['auxiliar', 'operario', 'anfitrion', 'anfitrión', 'ayudante', 'práctica', 'practicante', 'bodeguero', 'chofer', 'alineador', 'mecanico', 'mecánico', 'productivo']
                }
            ];

            if (lowerCat) {
                for (const rule of rules) {
                    if (rule.keywords.some(kw => lowerCat.includes(kw))) return rule.level;
                }
            }
            
            for (const rule of rules) {
                if (rule.keywords.some(kw => lowerName.includes(kw))) return rule.level;
            }
            return 'Pendiente';
        }

        function processCargosMapping() {
            const colName = document.getElementById('mapCargoName').value;
            const colCategory = document.getElementById('mapCargoCategory').value;
            const colBuk = document.getElementById('mapCargoBuk').value;
            const colArea = document.getElementById('mapCargoArea').value;
            const colSucursal = document.getElementById('mapCargoSucursal').value;

            if (!colName) {
                showToast("El Nombre del Cargo es obligatorio.", "error");
                return;
            }

            importCargosPreview = [];
            const processedNames = new Set();

            importCargosData.forEach(row => {
                const name = row[colName];
                if (!name || name === '') return;

                // Capitalize first letter of each word
                const cleanName = name.trim().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

                if (processedNames.has(cleanName.toLowerCase())) return; // Avoid duplicates in the same file
                processedNames.add(cleanName.toLowerCase());

                const categoriaAnt = colCategory && row[colCategory] ? row[colCategory].trim() : 'N/A';
                const recommendedLvl = recommendLevelByCargoCategory(categoriaAnt, cleanName);

                importCargosPreview.push({
                    selected: true,
                    nombre: cleanName,
                    categoriaAntigua: categoriaAnt,
                    nivelNuevo: recommendedLvl,
                    metadata: {
                        buk: colBuk && row[colBuk] ? row[colBuk].trim() : '',
                        area: colArea && row[colArea] ? row[colArea].trim() : '',
                        sucursal: colSucursal && row[colSucursal] ? row[colSucursal].trim() : ''
                    }
                });
            });

            renderPreviewTable();

            closeModal('modalMapCargos');
            openModal('modalPreviewCargos');
        }

        function renderPreviewTable() {
            document.getElementById('previewCargosCount').textContent = importCargosPreview.length;
            const tbody = document.getElementById('previewCargosBody');
            tbody.innerHTML = '';

            const levels = ['Superior Estratégico', 'Superior Táctico', 'Intermedio', 'Inicial', 'Pendiente'];

            importCargosPreview.forEach((c, index) => {
                const tr = document.createElement('tr');
                
                let selectHtml = `<select class="select-input" style="padding: 4px; font-size: 12px; height: auto;" onchange="updatePreviewLevel(${index}, this.value)">`;
                levels.forEach(l => {
                    selectHtml += `<option value="${l}" ${c.nivelNuevo === l ? 'selected' : ''}>${l}</option>`;
                });
                selectHtml += `</select>`;

                tr.innerHTML = `
                    <td style="text-align: center;"><input type="checkbox" class="preview-cargo-chk" ${c.selected ? 'checked' : ''} onchange="updatePreviewSelected(${index}, this.checked)"></td>
                    <td style="font-size:12px; font-weight:500;">${c.nombre}</td>
                    <td style="font-size:12px; color:var(--gray-500);">${c.categoriaAntigua}</td>
                    <td>${selectHtml}</td>
                `;
                tbody.appendChild(tr);
            });
        }

        function updatePreviewLevel(index, newLevel) {
            if (importCargosPreview[index]) {
                importCargosPreview[index].nivelNuevo = newLevel;
            }
        }

        function updatePreviewSelected(index, isChecked) {
            if (importCargosPreview[index]) {
                importCargosPreview[index].selected = isChecked;
            }
            updatePreviewCount();
        }

        function toggleAllPreviewCargos(isChecked) {
            importCargosPreview.forEach(c => c.selected = isChecked);
            document.querySelectorAll('.preview-cargo-chk').forEach(chk => chk.checked = isChecked);
            updatePreviewCount();
        }

        function updatePreviewCount() {
            const count = importCargosPreview.filter(c => c.selected).length;
            document.getElementById('previewCargosCount').textContent = count;
        }

        function confirmImportCargos() {
            let addedCount = 0;
            let updatedCount = 0;

            const selectedToImport = importCargosPreview.filter(c => c.selected);
            if (selectedToImport.length === 0) {
                showToast("No hay cargos seleccionados para importar.", "warning");
                return;
            }

            selectedToImport.forEach(newCargo => {
                const existingIndex = state.cargos.findIndex(c => c.nombre.toLowerCase() === newCargo.nombre.toLowerCase());
                
                if (existingIndex >= 0) {
                    // Update existing
                    state.cargos[existingIndex].categoriaAntigua = newCargo.categoriaAntigua !== 'N/A' ? newCargo.categoriaAntigua : state.cargos[existingIndex].categoriaAntigua;
                    
                    state.cargos[existingIndex].nivelNuevo = newCargo.nivelNuevo;
                    
                    // Merge metadata
                    state.cargos[existingIndex].metadata = {
                        ...(state.cargos[existingIndex].metadata || {}),
                        ...newCargo.metadata
                    };
                    updatedCount++;
                } else {
                    // Add new
                    const newId = 'C' + Math.random().toString(36).substr(2, 6).toUpperCase();
                    state.cargos.push({
                        idCargo: newId,
                        codigo: '',
                        nombre: newCargo.nombre,
                        categoriaAntigua: newCargo.categoriaAntigua !== 'N/A' ? newCargo.categoriaAntigua : '',
                        nivelNuevo: newCargo.nivelNuevo,
                        metadata: newCargo.metadata
                    });
                    addedCount++;
                }
            });

            closeModal('modalPreviewCargos');
            renderAll();
            showToast(`Importación exitosa: ${addedCount} nuevos, ${updatedCount} actualizados.`, 'success');
        }

        // Close modals with ESC
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
                // Also close 3D modal
                if (document.getElementById('modal3D').classList.contains('open')) {
                    close3DVisualization();
                }
                // Cancel connection mode
                if (state.connectionMode) {
                    state.connectionMode = false;
                    state.connectionSource = null;
                    document.getElementById('btnConnectionMode').classList.remove('active');
                    document.getElementById('connectionModeLabel').textContent = 'Modo Conexión';
                    renderNuevoSistema();
                }
            }
        });

        // Close modals clicking overlay
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', e => {
                if (e.target === overlay) overlay.classList.remove('open');
            });
        });

        // ─── BULK ACTIONS LOGIC ─────────────────────────────────────────────────────
        function toggleCargoSelection(event, cargoId) {
            event.stopPropagation(); // Evitar abrir modal de edición
            if (state.selectedCargos.has(cargoId)) {
                state.selectedCargos.delete(cargoId);
            } else {
                state.selectedCargos.add(cargoId);
            }
            renderCargosView();
            updateBulkActionsBar();
        }

        function clearCargoSelection() {
            state.selectedCargos.clear();
            renderCargosView();
            updateBulkActionsBar();
        }

        function updateBulkActionsBar() {
            const bar = document.getElementById('bulkActionsBar');
            const countSpan = document.getElementById('bulkSelectedCount');
            if (!bar || !countSpan) return;

            if (state.selectedCargos.size > 0) {
                countSpan.textContent = state.selectedCargos.size;
                bar.classList.add('visible');
            } else {
                bar.classList.remove('visible');
            }
        }

        function bulkAssignCargos(newLevel) {
            if (state.selectedCargos.size === 0) return;

            state.cargos.forEach(c => {
                if (state.selectedCargos.has(c.idCargo)) {
                    c.nivelNuevo = newLevel;
                    // Limpiar asignaciones que no coincidan con el nuevo nivel
                    state.asignacionCompCargos = state.asignacionCompCargos.filter(a => {
                        if (a.idCargo !== c.idCargo) return true;
                        const comp = state.competencias.find(comp => comp.id === a.idComp);
                        return comp && comp.nivelNuevo === newLevel;
                    });
                }
            });

            const count = state.selectedCargos.size;
            clearCargoSelection();
            showToast(`${count} cargos movidos a ${newLevel}`, 'success');
        }

        function bulkDeleteCargos() {
            if (state.selectedCargos.size === 0) return;
            if (!confirm(`¿Está seguro que desea eliminar ${state.selectedCargos.size} cargos permanentemente? Esto también borrará sus asignaciones.`)) return;

            // Mantener un log de borrados para la sincronización con Supabase (opcional, si Supabase no purga)
            // Aquí lo borramos del estado
            const idsToDelete = Array.from(state.selectedCargos);

            state.cargos = state.cargos.filter(c => !idsToDelete.includes(c.idCargo));
            state.asignacionCompCargos = state.asignacionCompCargos.filter(a => !idsToDelete.includes(a.idCargo));

            const count = idsToDelete.length;
            clearCargoSelection();
            renderAll();
            showToast(`${count} cargos eliminados localmente. Recuerde Sincronizar para guardar en la nube.`, 'info');
        }

    
