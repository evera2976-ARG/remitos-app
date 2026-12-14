// Producción / Docker: nginx redirige /remitos-back hacia el backend (mismo origen, sin CORS).
export const environment = {
  apiBase: '/remitos-back',
  lineasDemo: [
    'admin@demo.com puede editar · lectura@demo.com solo consulta',
    'Clave: Demo1234!',
  ],
};
