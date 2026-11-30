// Crea backend/remitos-core-service/.env a partir de .env.example si todavía no existe.
const fs = require('fs');
const dir = 'backend/remitos-core-service';
if (fs.existsSync(`${dir}/.env`)) {
  console.log('.env ya existe, no se modifica.');
} else {
  fs.copyFileSync(`${dir}/.env.example`, `${dir}/.env`);
  console.log('.env creado desde .env.example');
}
