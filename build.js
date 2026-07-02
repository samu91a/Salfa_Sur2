const fs = require('fs');
const path = require('path');

// Vercel inyecta las variables en process.env.
// Buscamos las variables con cualquier prefijo que el usuario haya podido usar.
const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';

if (!url || !key) {
    console.warn("ADVERTENCIA: No se encontraron las credenciales de Supabase en las variables de entorno durante el build. La aplicación podría fallar.");
}

// Creamos un archivo JavaScript que define un objeto global window.ENV
const fileContent = `window.ENV = { SUPABASE_URL: '${url}', SUPABASE_ANON_KEY: '${key}' };\n`;
const filePath = path.join(__dirname, 'env.js');

try {
    fs.writeFileSync(filePath, fileContent, 'utf8');
    console.log('Archivo env.js generado exitosamente con las variables de entorno de Vercel.');
} catch (error) {
    console.error('Error al generar el archivo env.js:', error);
    process.exit(1);
}
