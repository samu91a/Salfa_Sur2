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
            doc.setFontSize(16);
            doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
            doc.text('DESCRIPCIÓN DEL CARGO', 196, 17, { align: 'right' });
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.text('Versión: ' + (perfil?.version || 'V1'), 196, 22, { align: 'right' });

            doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
            doc.setLineWidth(0.5);
            doc.line(14, 28, 196, 28);

            startY = 35;

            // Helper to check page break
            const checkPageBreak = (neededHeight) => {
                if (startY + neededHeight > 280) {
                    doc.addPage();
                    startY = 20;
                }
            };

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
                    ['Áreas a su cargo:', perfil?.areasACargo || 'No aplica'],
                    ['Nº de reportes directos:', perfil?.numReportesDirectos || '0']
                ],
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                columnStyles: {
                    0: { fontStyle: 'bold', cellWidth: 50, fillColor: [245, 248, 252] },
                    1: { cellWidth: 128 }
                },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 3. PROPÓSITO PRINCIPAL DEL CARGO
            const proposito = perfil?.propositoPrincipal || 'Sin definir';
            doc.autoTable({
                startY: startY,
                head: [['PROPÓSITO PRINCIPAL DEL CARGO']],
                body: [[proposito]],
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { cellPadding: 4, fontSize: 10, valign: 'top' },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 4. PRINCIPALES CONTRIBUCIONES
            const contribBody = (perfil?.contribuciones && perfil.contribuciones.length > 0)
                ? perfil.contribuciones.map((c, i) => [i + 1, c.accion, c.logro_esperado || c.logroEsperado || '-'])
                : [['-', 'Sin definir', '-']];

            doc.autoTable({
                startY: startY,
                head: [['Nº', 'ACCIONES (Qué hace)', 'LOGRO ESPERADO (Para qué lo hace)']],
                body: contribBody,
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                columnStyles: {
                    0: { fontStyle: 'bold', cellWidth: 10, halign: 'center' },
                    1: { cellWidth: 84 },
                    2: { cellWidth: 84 }
                },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 5. RIESGOS CRÍTICOS DE GESTIÓN
            const riesgos = (perfil?.riesgosCriticos && perfil.riesgosCriticos.length > 0) 
                ? perfil.riesgosCriticos.map(r => ['• ' + r])
                : [['Sin definir']];
            
            doc.autoTable({
                startY: startY,
                head: [['RIESGOS CRÍTICOS DE GESTIÓN (Aspectos que pudieran afectar el logro de la misión)']],
                body: riesgos,
                theme: 'grid',
                headStyles: { fillColor: secondaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { cellPadding: 3, fontSize: 10 },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 6. RESULTADOS CLAVES Y KPIs
            const rkpisBody = [];
            if (perfil?.resultadosClave && perfil.resultadosClave.length > 0) {
                perfil.resultadosClave.forEach(r => rkpisBody.push([r, 'Resultado Clave']));
            }
            if (perfil?.kpis && perfil.kpis.length > 0) {
                perfil.kpis.forEach(k => rkpisBody.push([k, 'KPI']));
            }
            if (rkpisBody.length === 0) rkpisBody.push(['Sin definir', '-']);

            doc.autoTable({
                startY: startY,
                head: [['Resultados Claves / Indicadores Clave de Desempeño (KPI)', 'Tipo']],
                body: rkpisBody,
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                columnStyles: { 0: { cellWidth: 140 }, 1: { cellWidth: 38 } },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 7. RELACIONES CLAVES
            const relInternas = (perfil?.relacionesInternas && perfil.relacionesInternas.length > 0) ? perfil.relacionesInternas.join(', ') : 'Sin definir';
            const relExternas = (perfil?.relacionesExternas && perfil.relacionesExternas.length > 0) ? perfil.relacionesExternas.join(', ') : 'Sin definir';

            doc.autoTable({
                startY: startY,
                head: [['Relaciones Claves Internas', 'Relaciones Claves Externas']],
                body: [[relInternas, relExternas]],
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 8. REQUISITOS DEL CARGO
            doc.autoTable({
                startY: startY,
                head: [['REQUISITOS DEL CARGO', '']],
                body: [
                    ['Formación (Estudios, Título):', perfil?.formacion || 'Sin definir'],
                    ['Experiencia:', perfil?.experiencia || 'Sin definir'],
                    ['Otros Conocimientos:', (perfil?.otrosConocimientos || []).join(', ') || 'Sin definir'],
                    ['Condiciones Físicas de Trabajo:', (perfil?.condicionesFisicas || []).join(', ') || 'Sin definir'],
                    ['Otros Requisitos Específicos:', (perfil?.otrosRequisitos || []).join(', ') || 'Sin definir']
                ],
                theme: 'grid',
                headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontStyle: 'bold' },
                columnStyles: {
                    0: { fontStyle: 'bold', cellWidth: 60, fillColor: [245, 248, 252] },
                    1: { cellWidth: 118 }
                },
                margin: { left: 14, right: 14 }
            });
            startY = doc.lastAutoTable.finalY + 10;

            // 9. COMPETENCIAS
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

            const directAssigned = state.asignacionCompCargos.filter(a => a.idCargo === cargoId).map(a => a.idComp);
            const oldAssigned = state.compCargosAntiguo.filter(a => a.categoriaCargo === cargo.categoriaAntigua).map(a => a.idComp);
            const assignedIds = [...new Set([...directAssigned, ...oldAssigned])];
            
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

            // 10. FIRMAS Y APROBACIONES
            startY = doc.lastAutoTable.finalY + 20;
            checkPageBreak(50);
            
            doc.autoTable({
                startY: startY,
                body: [
                    ['Realizado por:', perfil?.realizadoPor || '____________________', 'Aprobado por:', perfil?.aprobadoPor || '____________________'],
                    ['Fecha:', perfil?.fechaAprobacion || '____________________', 'Ocupante:', perfil?.ocupanteActual || '____________________']
                ],
                theme: 'plain',
                styles: { fontSize: 10, cellPadding: 4 },
                margin: { left: 14, right: 14 }
            });
            
            startY = doc.lastAutoTable.finalY + 20;
            checkPageBreak(30);

            doc.setDrawColor(0,0,0);
            doc.setLineWidth(0.5);
            doc.line(40, startY + 15, 90, startY + 15);
            doc.line(120, startY + 15, 170, startY + 15);
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.text('Firma Jefatura Directa', 65, startY + 20, { align: 'center' });
            doc.text('Firma Colaborador', 145, startY + 20, { align: 'center' });

            const safeName = cargo.nombre.replace(/[^a-z0-9]/gi, '_').toLowerCase();
            doc.save(Perfil_Cargo_.pdf);
            showToast('PDF exportado exitosamente', 'success');
        }
