const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// 1. Replace calcularCompletitud
const oldCompletitud = `        function calcularCompletitud(cargoId) {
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
            
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            const directAssigned = state.asignacionCompCargos.filter(a => a.idCargo === cargoId);
            const oldAssigned = cargo ? state.compCargosAntiguo.filter(a => {
                const aCat = (a.categoriaCargo || '').trim().toLowerCase();
                const cCat = (cargo.categoriaAntigua || '').trim().toLowerCase();
                return aCat !== '' && aCat === cCat;
            }) : [];
            
            if (directAssigned.length > 0 || oldAssigned.length > 0) score += 10;
            return score;
        }`;

const newCompletitud = `        function cleanCargoStr(str) {
            return (str || '').replace(/\\s+/g, ' ').trim().toLowerCase().replace(/\\.$/, '');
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
            
            const cargo = state.cargos.find(c => c.idCargo === cargoId);
            const directAssigned = state.asignacionCompCargos.filter(a => a.idCargo === cargoId);
            const oldAssigned = cargo ? state.compCargosAntiguo.filter(a => {
                const aCat = cleanCargoStr(a.categoriaCargo);
                const cCat = cleanCargoStr(cargo.categoriaAntigua);
                return aCat !== '' && aCat === cCat;
            }) : [];
            
            if (directAssigned.length > 0 || oldAssigned.length > 0) score += 10;
            return score;
        }`;

html = html.replace(oldCompletitud, newCompletitud);

// 2. Replace match logic
const oldMatch = `                    // Attempt auto-match cargo name
                    let matchedCargoId = '';
                    if (parsed.nombreCargo) {
                        const match = state.cargos.find(c => c.nombre.toLowerCase() === parsed.nombreCargo.toLowerCase());
                        if (match) matchedCargoId = match.idCargo;
                    }`;
const newMatch = `                    // Attempt auto-match cargo name
                    let matchedCargoId = '';
                    if (parsed.nombreCargo) {
                        const parsedName = cleanCargoStr(parsed.nombreCargo);
                        const match = state.cargos.find(c => cleanCargoStr(c.nombre) === parsedName);
                        if (match) matchedCargoId = match.idCargo;
                    }`;
html = html.replace(oldMatch, newMatch);

// 3. Replace parseWordHtml entirely
const oldParseRegex = /function parseWordHtml\\(htmlString\\)\\s*\\{[\\s\\S]*?return data;\\s*\\}/;
const newParse = `function parseWordHtml(htmlString) {
            let processedHtml = htmlString
                .replace(/<\\/p>/gi, '</p>\\n')
                .replace(/<br\\s*\\/?>/gi, '<br>\\n')
                .replace(/<\\/tr>/gi, '</tr>\\n')
                .replace(/<\\/td>/gi, '</td>\\t')
                .replace(/<\\/th>/gi, '</th>\\t')
                .replace(/<\\/h[1-6]>/gi, match => match + '\\n')
                .replace(/<\\/div>/gi, '</div>\\n')
                .replace(/<\\/li>/gi, '</li>\\n');

            const parser = new DOMParser();
            const doc = parser.parseFromString(processedHtml, 'text/html');
            const textContent = doc.body.textContent || '';
            const allTextLines = textContent.split('\\n').map(l => l.trim()).filter(l => l);

            const data = {
                nombreCargo: '', ciudad: '', gerencia: '', area: '', unidad: '', reportaA: '', areasACargo: '',
                numReportesDirectos: '', propositoPrincipal: '', contribuciones: [],
                riesgosCriticos: [], resultadosClave: [], kpis: [], relacionesInternas: [],
                relacionesExternas: [], formacion: '', experiencia: '', otrosConocimientos: [],
                condicionesFisicas: [], otrosRequisitos: [], realizadoPor: '', aprobadoPor: '',
                fechaAprobacion: '', ocupanteActual: ''
            };

            // Heuristic 1: Find Cargo Name
            for (let i = 0; i < Math.min(10, allTextLines.length); i++) {
                const line = allTextLines[i].replace(/\\t/g, ' ').trim();
                const lower = line.toLowerCase();
                if (line.length > 5 && !lower.includes('fecha') && !lower.includes('descripción de cargo') && !lower.includes('salfa sur')) {
                    data.nombreCargo = line.replace(/\\.$/, '').trim();
                    break;
                }
            }

            // Heuristic 2: Tables
            const tables = doc.querySelectorAll('table');
            tables.forEach(table => {
                const text = table.textContent.toLowerCase();
                const rows = table.querySelectorAll('tr');

                if (text.includes('ciudad:') || text.includes('gerencia:')) {
                    rows.forEach(tr => {
                        const cells = Array.from(tr.querySelectorAll('td, th')).map(c => c.textContent.trim());
                        cells.forEach(cellText => {
                            const lowerCell = cellText.toLowerCase();
                            if (lowerCell.includes('ciudad:')) data.ciudad = cellText.replace(/ciudad:/i, '').trim();
                            if (lowerCell.includes('gerencia:')) data.gerencia = cellText.replace(/gerencia:/i, '').trim();
                            if (lowerCell.includes('área:') || lowerCell.includes('area:')) data.area = cellText.replace(/área:|area:/i, '').trim();
                            if (lowerCell.includes('unidad:')) data.unidad = cellText.replace(/unidad:/i, '').trim();
                            if (lowerCell.includes('puesto al que reporta:')) data.reportaA = cellText.replace(/puesto al que reporta:/i, '').trim();
                            if (lowerCell.includes('áreas a su cargo:') || lowerCell.includes('areas a su cargo:')) {
                                const parts = cellText.split(/nº de reportes directos:|n° de reportes directos:|reportes directos:/i);
                                data.areasACargo = parts[0].replace(/áreas a su cargo:|areas a su cargo:/i, '').trim();
                                if(parts[1]) data.numReportesDirectos = parts[1].trim();
                            }
                        });
                    });
                }

                if (text.includes('propósito principal del cargo:')) {
                    rows.forEach(tr => {
                        const cellText = tr.textContent.trim();
                        if (!cellText.toLowerCase().includes('propósito principal del cargo:') && cellText.length > 10) {
                            data.propositoPrincipal += (data.propositoPrincipal ? ' ' : '') + cellText;
                        } else if (cellText.toLowerCase().includes('propósito principal del cargo:')) {
                            const parts = cellText.split('\\n');
                            const val = parts.slice(1).join(' ').replace(/identifique brevemente el nivel más alto de contribución al negocio\\/ función/i, '').trim();
                            if (val) data.propositoPrincipal = val;
                        }
                    });
                }

                if (text.includes('principales contribuciones')) {
                    let insideContribuciones = false;
                    rows.forEach(tr => {
                        const cells = tr.querySelectorAll('td, th');
                        if (cells.length >= 2) {
                            const col1 = cells[0].textContent.trim();
                            const col2 = cells[1].textContent.trim();
                            const col3 = cells[2] ? cells[2].textContent.trim() : '';
                            if (col2.toLowerCase().includes('acciones') || col2.toLowerCase().includes('qué hace')) {
                                insideContribuciones = true;
                                return;
                            }
                            if (insideContribuciones && parseInt(col1)) {
                                data.contribuciones.push({ numero: col1, accion: col2, logro_esperado: col3 });
                            }
                        }
                    });
                }

                if (text.includes('riesgos críticos de gestión')) {
                    rows.forEach(tr => {
                        const cellText = tr.textContent.trim();
                        if (!cellText.toLowerCase().includes('riesgos críticos de gestión') && !cellText.toLowerCase().includes('aspectos que pudieran afectar')) {
                            const lines = cellText.split('\\n').map(l => l.replace(/^[\\-•o\\d]+[\\.\\)]?\\s*/, '').trim()).filter(l => l && l.length > 3);
                            lines.forEach(l => {
                                if (l.toLowerCase() !== 'puntos críticos de gestión a considerar.') {
                                    data.riesgosCriticos.push(l);
                                }
                            });
                        }
                    });
                }

                if (text.includes('resultados claves:') && text.includes('indicadores clave de desempeño')) {
                    rows.forEach(tr => {
                        const cells = tr.querySelectorAll('td, th');
                        if (cells.length >= 2) {
                            const rLines = cells[0].textContent.split('\\n').map(l => l.replace(/^[\\-•o\\d]+[\\.\\)]?\\s*/, '').trim()).filter(l => l.length > 3);
                            const kLines = cells[1].textContent.split('\\n').map(l => l.replace(/^[\\-•o\\d]+[\\.\\)]?\\s*/, '').trim()).filter(l => l.length > 3);
                            rLines.forEach(l => {
                                if (!l.toLowerCase().includes('resultados claves:')) data.resultadosClave.push(l);
                            });
                            kLines.forEach(l => {
                                if (!l.toLowerCase().includes('indicadores clave de desempeño')) data.kpis.push(l);
                            });
                        }
                    });
                }
                
                if (text.includes('relaciones clave internas') || text.includes('relaciones claves internas')) {
                    rows.forEach(tr => {
                        const cells = tr.querySelectorAll('td, th');
                        if (cells.length >= 2) {
                            const intLines = cells[0].textContent.split('\\n').map(l => l.replace(/^[\\-•o\\d]+[\\.\\)]?\\s*/, '').trim()).filter(l => l.length > 3);
                            const extLines = cells[1].textContent.split('\\n').map(l => l.replace(/^[\\-•o\\d]+[\\.\\)]?\\s*/, '').trim()).filter(l => l.length > 3);
                            intLines.forEach(l => {
                                if (!l.toLowerCase().includes('relaciones clave') && !l.toLowerCase().includes('salfa sur')) data.relacionesInternas.push(l);
                            });
                            extLines.forEach(l => {
                                if (!l.toLowerCase().includes('relaciones clave') && !l.toLowerCase().includes('salfa sur')) data.relacionesExternas.push(l);
                            });
                        }
                    });
                }

                if (text.includes('formación (estudios') || text.includes('experiencia:') || text.includes('otros conocimientos')) {
                    rows.forEach(tr => {
                        const rowText = tr.textContent.trim();
                        const lower = rowText.toLowerCase();
                        if (lower.startsWith('formación')) {
                            data.formacion = rowText.replace(/formación \\(estudios, título\\):|formación:/i, '').trim();
                        } else if (lower.startsWith('experiencia:')) {
                            data.experiencia = rowText.replace(/experiencia:/i, '').trim();
                        } else if (lower.includes('otros conocimientos')) {
                            const lines = rowText.split('\\n').map(l => l.replace(/^[\\-•o\\d]+[\\.\\)]?\\s*/, '').trim()).filter(l => l.length > 3);
                            lines.forEach(l => {
                                if (!l.toLowerCase().includes('otros conocimientos')) data.otrosConocimientos.push(l);
                            });
                        }
                    });
                }
            });

            data.riesgosCriticos = [...new Set(data.riesgosCriticos)];
            data.resultadosClave = [...new Set(data.resultadosClave)];
            data.kpis = [...new Set(data.kpis)];
            data.relacionesInternas = [...new Set(data.relacionesInternas)];
            data.relacionesExternas = [...new Set(data.relacionesExternas)];
            data.otrosConocimientos = [...new Set(data.otrosConocimientos)];

            return data;
        }`;

html = html.replace(/function parseWordHtml\(htmlString\) \{[\s\S]*?return data;\s*\}/, newParse);

// 4. Replace exportCargoProfilePDF using replacement_pdf.js content
const replacementPdfContent = fs.readFileSync('replacement_pdf.js', 'utf8');
const oldExportRegex = /async function exportCargoProfilePDF\(cargoId\) \{[\s\S]*?\/\/ ─── FIN PERFILES ─────────────────────────────────────────────────────────────/;

html = html.replace(oldExportRegex, replacementPdfContent + '\n\n        // ─── FIN PERFILES ─────────────────────────────────────────────────────────────');

fs.writeFileSync('index.html', html);
console.log('Successfully updated index.html');
