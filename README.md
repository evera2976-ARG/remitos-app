# Remitos — gestión de remitos de farmacia (full-stack)

[![CI](https://github.com/evera2976-ARG/remitos-app/actions/workflows/ci.yml/badge.svg)](https://github.com/evera2976-ARG/remitos-app/actions/workflows/ci.yml)

## Español

Sistema para registrar, actualizar y consultar remitos de entrega, con indicadores
de demora y duración del proceso en días hábiles. Nació como un sistema en
Google Sheets + Apps Script y se migra a un stack web moderno.
**Todos los datos de ejemplo son ficticios.**

### Capturas

<p align="center">
  <img src="docs/screenshots/01-login.png" alt="Pantalla de ingreso" width="700">
</p>

<p align="center">
  <img src="docs/screenshots/02-inicio.png" alt="Pantalla de inicio" width="700">
</p>

<p align="center">
  <img src="docs/screenshots/03-buscar.png" alt="Búsqueda de un remito con su avance e historial" width="700">
</p>

<p align="center">
  <img src="docs/screenshots/04-consultas.png" alt="Consultas con indicadores de demora y duración" width="700">
</p>

### Arquitectura

Usuario → Angular → NestJS (`remitos-core-service`) → PostgreSQL

- `backend/remitos-core-service`: API REST. Capas **controller → service → repository**;
  las reglas de negocio viven en `src/domain` como funciones puras con tests.
  Cada módulo separa: `dto/` (lo que entra, validado), `model/` (contrato de lo que sale hacia el front)
  y `*.enum.ts` (valores fijos).
- `frontend/remitos-web`: Angular 18 (standalone). `cd frontend/remitos-web && npm install && npm start` → http://localhost:5301
- `remitos-docker`: PostgreSQL y, con el perfil `full`, el backend.
- `apps-script`: el sistema original en Google Sheets.

### Tecnologías

TypeScript · NestJS · Prisma · PostgreSQL · Docker Compose · Swagger · Jest · Angular

### Puertos

| Servicio | Desarrollo local | Docker |
|---|---|---|
| Frontend | 5301 | 4301 |
| Backend | 5002 | 4013 |
| PostgreSQL | 5432 | 5432 |

Swagger: `http://localhost:5002/remitos-back/api`

### Rol de cada tecnología

- **Docker** corre PostgreSQL en un contenedor: no hace falta instalar la base en la PC,
  y cualquiera que clone el repositorio obtiene exactamente el mismo entorno con un comando.
  Los datos viven en un volumen, así que sobreviven a apagar la PC.
- **Prisma** es la capa entre el código y la base: define el esquema (`prisma/schema.prisma`),
  genera las migraciones que crean las tablas, ofrece un cliente tipado para consultar
  (`prisma.remito.findMany(...)`) y carga los datos de ejemplo (`prisma/seed.ts`).
  Solo se usa dentro de los repositorios; el resto del código no conoce la base.

### Puesta en marcha

**Primera vez** (una sola vez por PC). Requiere Node 20+ y Docker Desktop abierto.

```bash
npm install            # en la raíz: instala el lanzador (concurrently)
npm run setup          # crea el .env e instala backend y frontend
npm run db:setup       # levanta PostgreSQL, crea tablas, restricciones y datos de ejemplo
```

**Uso diario**

```bash
npm run dev            # levanta la base, la API (5002) y el frontend (5301)
```

Abrir `http://localhost:5301`. Swagger: `http://localhost:5002/remitos-back/api`.

**Stack completo con Docker** (base + backend + frontend) — en cualquier máquina

Solo hace falta **Docker** (Docker Desktop en Windows/Mac; Docker Engine con Compose en Linux) y git.
No se necesita instalar Node ni PostgreSQL.

```bash
git clone https://github.com/evera2976-ARG/remitos-app.git
cd remitos-app

# Construir y levantar todo (la primera vez tarda por la construcción de las imágenes)
docker compose -f remitos-docker/docker-compose.yml --profile full up -d --build

# Cargar los datos de demo (solo la primera vez)
docker compose -f remitos-docker/docker-compose.yml --profile full run --rm backend npx ts-node prisma/seed.ts
```

Si además tenés Node instalado, los atajos equivalentes son `npm run docker:up`, `npm run docker:seed` y `npm run docker:down`.

- Aplicación: `http://localhost:4301` · Swagger: `http://localhost:4013/remitos-back/api`
- Apagar: `docker compose -f remitos-docker/docker-compose.yml --profile full down`
- nginx sirve el frontend y redirige `/remitos-back` al backend (mismo origen, sin CORS).

Para tener en cuenta:

- **Los datos no viajan entre máquinas**: la base vive en un volumen de Docker local. En otra PC se empieza con la base vacía más los datos de demo del seed (todos ficticios).
- **Puertos libres necesarios**: 4301 (frontend), 4013 (API) y 5432 (PostgreSQL).
- Las imágenes base (`node`, `nginx`, `postgres`) son multi-arquitectura: funciona en x86 y en Macs con chip Apple.
- Correrlo en otra máquina no lo publica en internet. Desde otro dispositivo de la misma red se accede con `http://IP-DE-LA-PC:4301`.
- **Antes de publicarlo en internet**: definir `JWT_SECRET` y cambiar las claves de los usuarios de demo.

**Comandos sueltos** (en `backend/remitos-core-service`)

| Comando | Para qué |
|---|---|
| `npm run start:dev` | Solo la API, con recarga automática |
| `npx prisma migrate dev` | Aplicar cambios hechos en `schema.prisma` |
| `npm run db:checks` | Reaplicar las restricciones de `prisma/checks.sql` |
| `npm run prisma:seed` | Volver a cargar datos de ejemplo |
| `npx prisma studio` | Explorar la base en el navegador |
| `npm test` | Tests de las reglas de negocio |
| `npm run test:e2e` | Tests de la API de punta a punta (login, roles, remitos, auditoría, consultas) |

Conexión desde DBeaver: PostgreSQL · localhost:5432 · base `remitos_core` · usuario `remitos` · clave `remitos_dev`.

### Tests

- `npm test` — reglas de negocio (estados, días hábiles, KPIs, diff): funciones puras, no necesitan base.
- `npm run test:e2e` — peticiones HTTP reales contra la API y PostgreSQL: login, permisos por rol
  (ADMIN / LECTURA), alta y modificación de remitos, validaciones, historial de auditoría y consultas.
  Requiere la base levantada y con datos de demo (`npm run db:up` y `npm run prisma:seed`).
  Los remitos de prueba usan números `R120999xxxxxx` y se borran al terminar, sin tocar los datos de demo.
  Un test simula una falla de auditoría y comprueba que el cambio no queda guardado (transacción).

### Demo en internet (Render + Neon)

Pensada para plan gratuito: la API y el front en **Render** y la base en **Neon**.

| Pieza | Servicio | Configuración clave |
|---|---|---|
| Base de datos | Neon (PostgreSQL) | Cadena de conexión **directa** (sin `-pooler`) |
| API | Render · Web Service (Docker) | Carpeta `backend/remitos-core-service`; variables `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` |
| Front | Render · Static Site | Carpeta `frontend/remitos-web`; build `npm install && npx ng build --configuration demo`; publicar `dist/remitos-web/browser`; regla de reescritura `/*` → `/index.html` |

- La configuración `demo` del front (`src/environments/environment.demo.ts`) apunta a la dirección pública de la API.
- Datos de demo con claves propias: `DEMO_ADMIN_PASSWORD` y `DEMO_LECTURA_PASSWORD` al correr el seed.
- El plan gratuito de Render duerme la API tras 15 minutos sin uso; la primera visita tarda cerca de un minuto en despertarla.

### Autenticación y roles

Login con **JWT** (`POST /auth/login`). Toda la API exige token salvo el login.

| Rol | Puede |
|---|---|
| `ADMIN` | Consultar, cargar y modificar remitos y catálogos |
| `LECTURA` | Solo consultar |

Usuarios de demostración (ficticios, los crea el seed): `admin@demo.com` y `lectura@demo.com`, clave `Demo1234!`.
**Si se publica en internet: cambiar `JWT_SECRET` y las claves de demo.**
En Swagger: ejecutar `POST /auth/login`, copiar el `token` y usar el botón **Authorize**.
Cada alta o modificación queda en la auditoría con el usuario que la hizo.

### Modelo de datos

```mermaid
erDiagram
  PROVINCIAS ||--o{ LOCALIDADES : tiene
  LOCALIDADES ||--o{ FARMACIAS : ubica
  OBRAS_SOCIALES ||--o{ AFILIADOS : cubre
  AFILIADOS ||--o{ REMITOS : recibe
  FARMACIAS ||--o{ REMITOS : dispensa
  ESTADOS_MANUALES |o--o{ REMITOS : "pisa el estado calculado"
  REMITOS ||--|{ REMITO_ITEMS : contiene
  MEDICAMENTOS ||--o{ REMITO_ITEMS : "se entrega en"
  REMITOS ||--o{ AUDITORIA : registra
```

Cada ítem del remito lleva su cantidad y su **serie de trazabilidad**; el medicamento se identifica por SKU.
La obra social del remito se obtiene a través del afiliado (no se duplica).

### Endpoints principales (prefijo `/remitos-back`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/remitos/:numero` | Buscar un remito |
| POST | `/remitos` | Cargar remito nuevo |
| PATCH | `/remitos/:numero` | Actualizar campos |
| GET | `/remitos/:numero/historial` | Historial de cambios |
| GET | `/consultas` | Listado filtrable con KPIs |
| GET | `/farmacias`, `/obras-sociales`, `/medicamentos` | Catálogos |
| GET / POST | `/afiliados` | Listar / crear afiliados |
| POST | `/medicamentos` | Crear medicamento (SKU único) |

### Mantenimiento: cargar un feriado

Los feriados viven solo en la base (tabla `feriados`), sin endpoint. No hace falta reiniciar nada:
la duración en días hábiles se recalcula sola en cada consulta.

```sql
INSERT INTO feriados (fecha, descripcion)
VALUES ('2026-12-31', 'Feriado puente')
ON CONFLICT (fecha) DO NOTHING;
```

O agregarlo al arreglo `FERIADOS` de `backend/remitos-core-service/prisma/seed.ts` y correr `npm run prisma:seed`.

### Auditoría: ver los cambios de un remito

- **En la app:** al buscar un remito, el final de la pantalla muestra su "Historial de cambios".
- **API:** `GET /remitos/:numero/historial` (probable desde Swagger).
- **Base de datos (DBeaver):**
  ```sql
  SELECT a.fecha, r.numero, a.accion, a.detalle
  FROM auditoria a JOIN remitos r ON r.id = a."remitoId"
  ORDER BY a.fecha DESC;
  ```

### Decisiones de diseño

- El número de remito se valida con `R1209` + 8 dígitos en la app y con un CHECK en SQL.
- `estado`, `estadoGeneral`, tipo de conformidad, demora y duración se **calculan** (traducción fiel de las fórmulas de las columnas H, C y D de la planilla, en `src/domain/estados.ts`); no se guardan. Los estados que la hoja cargaba a mano se guardan en `estadoManual` y tienen prioridad.
- Los cambios quedan en la tabla `auditoria` (equivale a la hoja LOG).
- Hoja de ruta: autenticación JWT, pantallas Angular, migración de datos desde la planilla.

## English

Full-stack system to register, update and query delivery notes ("remitos") with
KPIs for delay and total duration in business days. Originally built on Google
Sheets + Apps Script, now being migrated to NestJS + PostgreSQL + Angular.
See the Spanish section for setup; Swagger is served at
`http://localhost:5002/remitos-back/api`. All sample data is fictitious.

**Run it anywhere with Docker only** (no Node or PostgreSQL needed):

```bash
git clone https://github.com/evera2976-ARG/remitos-app.git && cd remitos-app
docker compose -f remitos-docker/docker-compose.yml --profile full up -d --build
docker compose -f remitos-docker/docker-compose.yml --profile full run --rm backend npx ts-node prisma/seed.ts
```

Then open `http://localhost:4301` (demo users: `admin@demo.com` / `lectura@demo.com`, password `Demo1234!`).
Data lives in a local Docker volume, so each machine starts with the fictitious seed data.
