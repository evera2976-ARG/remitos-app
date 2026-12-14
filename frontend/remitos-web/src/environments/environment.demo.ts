// Demo en internet (Render): el front y la API viven en direcciones distintas.
// IMPORTANTE: reemplazar apiBase por la dirección real del backend en Render
// (https://NOMBRE-DE-TU-API.onrender.com/remitos-back) y volver a subir a Git.
export const environment = {
  apiBase: 'https://remitos-api.onrender.com/remitos-back',
  lineasDemo: [
    'Usuario de solo lectura: lectura@demo.com · Clave: Demo1234!',
    'Para probar la carga y edición de remitos, pedí un acceso de administrador.',
    'La primera carga puede tardar hasta un minuto: el servidor gratuito se duerme cuando no se usa.',
  ],
};
