# Remitos — gestión de remitos de farmacia (full-stack)

[![CI](https://github.com/evera2976-ARG/remitos-app/actions/workflows/ci.yml/badge.svg)](https://github.com/evera2976-ARG/remitos-app/actions/workflows/ci.yml)

## Español

Sistema para registrar, actualizar y consultar remitos de entrega (doble remito:
intercompany `R1209` y proveedor `R1213`), con indicadores de demora y duración
del proceso en días hábiles, rankings de farmacias y exportación CSV. Nació como
un sistema en Google Sheets + Apps Script y se migró a un stack web moderno con
**desarrollo asistido por IA agéntica** (arquitectura por capas, reglas de dominio
puras, pruebas automatizadas y migración de negocio).
**Todos los datos de ejemplo son ficticios.**

- **Demo web en vivo (Render + Neon):** https://remitos-web.onrender.com
- **API / Swagger en vivo:** https://remitos-app.onrender.com/remitos-back/api

### Capturas

<p align="center">
  <img src="docs/screenshots/Login.png" alt="Pantalla de ingreso" width="700">
</p>

<p align="center">
  <img src="docs/screenshots/inicio.png" alt="Pantalla de inicio" width="700">
</p>

<p align="center">
  <img src="docs/screenshots/busqueda1.png" alt="Búsqueda de un remito con su avance e historial" width="700">
</p>
<p align="center">
  <img src="docs/screenshots/busqueda2.png" alt="Búsqueda de un remito con su avance e historial" width="700">
</p>


<p align="center">
  <img src="docs/screenshots/consultas1.png" alt="Consultas con indicadores de demora y duración" width="700">
</p>
<p align="center">
  <img src="docs/screenshots/consultas2.png" alt="Consultas con indicadores de demora y duración" width="700">
</p>

<p align="center">
  <img src="docs/screenshots/carga1.png" alt="Carga de un nuevo remito" width="700">
</p>
<p align="center">
  <img src="docs/screenshots/carga2.png" alt="Carga de un nuevo remito" width="700">
</p>


### Arquitectura

Usuario → Angular → NestJS (`remitos-core-service`) → PostgreSQL

- `backend/remitos-core-service`: API REST. Capas **controller → service → repository**
  (Prisma vive únicamente en los `*.repository.ts` de cada módulo);
  las reglas de negocio viven en `src/domain` como funciones puras con tests, y la
  configuración de negocio se centraliza en `src/config/remitos-config.ts`.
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

- `npm test` — reglas de negocio (estados, doble remito `R1209`/`R1213`, teléfono, días hábiles, demora/duración, KPIs y rankings Top 3, diff): funciones puras, no necesitan base.
- `npm run test:e2e` — peticiones HTTP reales contra la API y PostgreSQL: login, permisos por rol
  (ADMIN / LECTURA), alta y modificación de remitos (`R1209` y `R1213`), validaciones de fechas/teléfono, búsqueda por últimos dígitos, historial de auditoría y consultas.
  Requiere la base levantada y con datos de demo (`npm run db:up` y `npm run prisma:seed`).
  Los remitos de prueba usan números `R1209199xxxxx` y se borran al terminar, sin tocar los datos de demo.
  Un test simula una falla de auditoría y comprueba que el cambio no queda guardado (transacción).

### Demo en internet (Render + Neon)

- **Web en vivo:** https://remitos-web.onrender.com
- **API / Swagger:** https://remitos-app.onrender.com/remitos-back/api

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
Cada remito almacena además el **remito del proveedor (`R1213`)** con su fecha (`fechaRemitoProveedor`) y el **teléfono** de contacto; los feriados incluyen el flag `esNoHabil` para distinguir feriados efectivos de días no laborables turísticos.

### Endpoints principales (prefijo `/remitos-back`)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/remitos?q=...` | Sugerir/buscar por `R1209`, `R1213`, últimos dígitos o prefijo + cortos (`R1213-25`) |
| GET | `/remitos/:numero` | Buscar un remito por `R1209` o `R1213` (tolera guiones y espacios) |
| POST | `/remitos` | Cargar remito nuevo (intercompany `R1209` + opcional `R1213` y teléfono) |
| PATCH | `/remitos/:numero` | Actualizar campos (busca por `R1209` o `R1213`) |
| GET | `/remitos/:numero/historial` | Historial de cambios |
| GET | `/consultas` | Listado filtrable (estado, obra social, `medidoDesde`, `R1209`, `R1213`, serie, texto) con KPIs y Top 3 |
| GET | `/farmacias`, `/obras-sociales`, `/medicamentos` | Catálogos |
| GET / POST | `/afiliados` | Listar / crear afiliados |
| POST | `/medicamentos` | Crear medicamento (SKU único) |

### Mantenimiento: cargar un feriado

Los feriados viven solo en la base (tabla `feriados`), sin endpoint. No hace falta reiniciar nada:
la demora y la duración en días hábiles se recalculan solas en cada consulta.
El campo `"esNoHabil"` indica si el día se descuenta (`true`, por defecto) o si es un día no laborable turístico que cuenta como hábil (`false`).

```sql
INSERT INTO feriados (fecha, descripcion, "esNoHabil")
VALUES ('2026-12-31', 'Feriado puente', true)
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

- **Doble remito (`R1209` y `R1213`)**: el remito intercompany se valida con `R1209` + `1` + 7 dígitos (`^R12091\d{7}$`) y el del proveedor con `R1213` + 8 dígitos (`^R1213\d{8}$`), ambos con expansión automática de últimos dígitos y restricciones CHECK en SQL (unicidad, formato, `fechaRemitoProveedor` requiere `remitoProveedor`, y `fechaRemitoProveedor >= fechaRemito`). Al buscar por dígitos sin prefijo, el sistema prioriza siempre el remito del proveedor (`R1213`) y usa `R1209` como respaldo.
- **Base de medición, demora y duración en días hábiles**: `medidoDesde` prioriza la fecha del remito del proveedor (`R1213`) y usa `R1209` como respaldo si falta (`USAR_FECHA_INTERCOMPANY_SI_FALTA_PROVEEDOR=true`). Tanto la demora como la duración total se calculan en **días hábiles** descontando fines de semana y feriados con `esNoHabil = true`.
- **Presentación y teléfono**: `EXIGIR_REMITO_PROVEEDOR_PARA_PRESENTAR` permite exigir `R1213` al cargar `fechaPresentacion` (desactivado por defecto para compatibilidad con pedidos históricos). El teléfono acepta formato libre con entre 8 y 15 dígitos.
- **Estados calculados**: `estado`, `estadoGeneral`, tipo de conformidad, `medidoDesde`, demora y duración se **calculan** (traducción fiel de las fórmulas de las columnas H, C y D de la planilla, en `src/domain/estados.ts` y `src/domain/remito.rules.ts`); no se guardan. Los estados que la hoja cargaba a mano se guardan en `estadoManual` y tienen prioridad.
- **KPIs, rankings y CSV**: `/consultas` calcula el Top 3 de farmacias con mayor duración promedio (mínimo `MIN_REMITOS_TOP_FARMACIAS=3` remitos medidos) y el Top 3 con más inconvenientes; el frontend incluye accesos rápidos desde Inicio, filtros completos y descarga CSV UTF-8 con protección contra inyección de fórmulas (`=`, `+`, `-`, `@`).
- **Auditoría**: los cambios quedan en la tabla `auditoria` dentro de la misma transacción (equivale a la hoja LOG).

## English

Full-stack system to register, update and query delivery notes ("remitos") — supporting
both intercompany (`R1209`) and supplier (`R1213`) delivery notes — with KPIs for
delay and total duration in business days, top-3 pharmacy rankings, and CSV export.
Originally built on Google Sheets + Apps Script and migrated to NestJS + PostgreSQL + Angular
using **agentic AI-assisted development**.
See the Spanish section for setup; live demo is available at
https://remitos-web.onrender.com (Swagger API: https://remitos-app.onrender.com/remitos-back/api,
local Swagger: `http://localhost:5002/remitos-back/api`). All sample data is fictitious.

**Run it anywhere with Docker only** (no Node or PostgreSQL needed):

```bash
git clone https://github.com/evera2976-ARG/remitos-app.git && cd remitos-app
docker compose -f remitos-docker/docker-compose.yml --profile full up -d --build
docker compose -f remitos-docker/docker-compose.yml --profile full run --rm backend npx ts-node prisma/seed.ts
```

Then open `http://localhost:4301` (demo users: `admin@demo.com` / `lectura@demo.com`, password `Demo1234!`).
Data lives in a local Docker volume, so each machine starts with the fictitious seed data.
