function test() {
    const textContent = "Ciudad:\tPuerto Montt\tGerencia:\tPersonas\nrea:\tPersonas\tUnidad:\t\nPuesto al que reporta:\tGerencia General.\nreas a su cargo:\tRelaciones Laborales\tN de reportes directos:\t04";
    const allTextLines = textContent.split('\n').map(l => l.trim()).filter(l => l);
    const data = {};
    for (let i = 0; i < allTextLines.length; i++) {
        const line = allTextLines[i];
        const lower = line.toLowerCase();
        
        if (lower.includes('ciudad:') && lower.includes('gerencia:')) {
            const parts = line.split(/gerencia:/i);
            data.ciudad = parts[0].replace(/ciudad:/i, '').trim();
            data.gerencia = parts[1] ? parts[1].trim() : '';
        } else if (lower.startsWith('rea:') || lower.startsWith('area:')) {
            const parts = line.split(/unidad:/i);
            data.area = parts[0].replace(/rea:|area:/i, '').trim();
            if (parts.length > 1) data.unidad = parts[1].trim();
        } else if (lower.startsWith('puesto al que reporta:')) {
            data.reportaA = line.replace(/puesto al que reporta:/i, '').trim();
        } else if (lower.startsWith('reas a su cargo:') || lower.startsWith('areas a su cargo:')) {
            const parts = line.split(/n de reportes directos:|n de reportes directos:/i);
            data.areasACargo = parts[0].replace(/reas a su cargo:|areas a su cargo:/i, '').trim();
            if (parts.length > 1) data.numReportesDirectos = parts[1].trim();
        }
    }
    console.log(data);
}
test();
