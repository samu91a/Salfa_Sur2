const fs = require('fs');
const path = require('path');

// Vercel inyecta las variables en process.env.
const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';

if (!url || !key) {
    console.warn("ADVERTENCIA: No se encontraron las credenciales de Supabase en las variables de entorno durante el build. La aplicación podría fallar.");
}

// Creamos un archivo JavaScript que define un objeto global window.ENV
const fileContent = `window.ENV = { SUPABASE_URL: '${url}', SUPABASE_ANON_KEY: '${key}' };\n`;
fs.writeFileSync('env.js', fileContent, 'utf8');
console.log('Archivo env.js generado exitosamente con las variables de entorno de Vercel.');

// --- VERCEL FIX: CREAR CARPETA PUBLIC ---
// Vercel requiere que el output de un proyecto estático esté en la carpeta "public/"
// Para no romper la estructura local del usuario, la creamos y copiamos los archivos aquí dinámicamente.
const publicDir = path.join(__dirname, 'public');
if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir);
}

// Archivos a copiar a la carpeta de distribución
const filesToServe = [
    'index.html',
    'env.js',
    'SALFASUR_Logo.png',
    'SALFASUR_Logo2.png'
];

for (const file of filesToServe) {
    const src = path.join(__dirname, file);
    const dest = path.join(publicDir, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest);
        console.log(`Copiado: ${file} -> public/${file}`);
    } else {
        console.warn(`No se encontró el archivo: ${file}`);
    }
}

console.log('Build completado con éxito. Los archivos están listos en la carpeta "public".');
