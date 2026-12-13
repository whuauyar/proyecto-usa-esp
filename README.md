# Proyecto USA-ESP — Plataforma multiempresa

SaaS multiempresa para empresas de servicios (primer cliente: **BBB Quality Painting LLC**, Rhode Island).
Cada empresa configura su logo, colores, WhatsApp e idioma. Próximos módulos: clientes, trabajos,
invoices, pre-contratos y contratos, chatbot del rubro y WhatsApp.

## Estructura

```
proyecto/
├── backend/            API AdonisJS 7 + Lucid + PostgreSQL (auth con access tokens)
├── frontend/           React + Vite + TypeScript + Tailwind + react-router + react-i18next (es/en)
├── docker-compose.yml  PostgreSQL 16 opcional con Docker
└── .pgdata/            datos del PostgreSQL embebido de desarrollo (no se sube a git)
```

## Requisitos

- Node.js 20.6 o superior (probado con Node 26) y npm.
- PostgreSQL. Tres opciones, cualquiera sirve:
  1. **Sin instalar nada** (recomendado en este equipo): `npm run db:dev` en `backend/` levanta un
     PostgreSQL 17 embebido (paquete npm `embedded-postgres`) con datos en `proyecto/.pgdata`.
  2. **Docker**: `docker compose up -d` en esta carpeta.
  3. **PostgreSQL instalado**: crea las bases `proyecto_usa_esp` y `proyecto_usa_esp_test` y ajusta
     `backend/.env`.

## Puesta en marcha (primera vez)

```powershell
# 1) Backend
cd backend
npm install
copy .env.example .env          # luego genera la APP_KEY:
node ace generate:key
# 2) Base de datos (deja esta terminal abierta)
npm run db:dev
# 3) En otra terminal: migraciones + datos iniciales
cd backend
npm run db:setup
# 4) API en http://localhost:3333
npm run dev
# 5) En otra terminal: frontend en http://localhost:5173
cd frontend
npm install
npm run dev
```

El frontend llama a `/api/...`; en desarrollo Vite lo redirige a `http://localhost:3333`
(ver `frontend/vite.config.ts`). En producción se define `VITE_API_URL` con la URL pública de la API.

## Uso diario

| Terminal | Carpeta    | Comando          |
|----------|------------|------------------|
| 1        | `backend`  | `npm run db:dev` |
| 2        | `backend`  | `npm run dev`    |
| 3        | `frontend` | `npm run dev`    |

## Cuentas de prueba (seeder)

| Rol            | Correo                            | Contraseña (temporal)            |
|----------------|-----------------------------------|----------------------------------|
| Superadmin     | `admin@local.test`                | valor de `SEED_SUPERADMIN_PASSWORD` en `backend/.env` |
| Admin de BBB   | `admin@bbbqualitypainting.test`   | valor de `SEED_COMPANY_ADMIN_PASSWORD` en `backend/.env` |

El seeder es idempotente: `node ace db:seed` se puede repetir (restablece esas contraseñas).

## API

Todas las respuestas exitosas vienen en `{ data: ... }`. Los errores siempre tienen la forma
`{ errors: [{ code, message, field?, rule? }] }`: `code` es estable (el frontend lo traduce) y
`message` llega traducido según la cabecera `X-Locale` (`es` | `en`) o `Accept-Language`.

| Método | Ruta                                   | Acceso          |
|--------|----------------------------------------|-----------------|
| POST   | `/auth/login`                          | público         |
| POST   | `/auth/logout`                         | autenticado     |
| GET    | `/auth/me`                             | autenticado     |
| GET/POST | `/admin/companies`                   | superadmin      |
| GET/PUT/PATCH/DELETE | `/admin/companies/:id`   | superadmin      |
| GET/POST | `/admin/companies/:companyId/users`  | superadmin      |
| GET/PUT/PATCH/DELETE | `/admin/companies/:companyId/users/:id` | superadmin |
| POST/DELETE | `/admin/companies/:id/logo`       | superadmin (multipart, campo `logo`) |
| GET/PUT | `/admin/companies/:id/document-texts` | superadmin      |
| GET    | `/companies/:id/logo`                  | público         |
| GET    | `/company`                             | company_admin   |
| GET/PUT | `/company/document-texts`             | company_admin   |

## Multiempresa

- Tabla `companies` = tenant. **Toda tabla de negocio futura debe tener `company_id`.**
- `tenant` middleware (`app/middleware/tenant_middleware.ts`): toma la empresa del usuario
  autenticado y la deja en `ctx.tenant`. Nunca se acepta un `company_id` enviado por el cliente.
- Helper `forTenant(Model.query(), ctx)` (`app/helpers/tenant.ts`) para filtrar consultas.
- `role` middleware: `middleware.role({ roles: ['superadmin'] })`.
- Restricción en BD: solo un `superadmin` puede tener `company_id` nulo.

## Logos (archivos)

- Se suben como archivo: PNG, JPG, SVG o WEBP, máximo 2 MB. Se guardan en `companies/{id}/logo-{uuid}.{ext}`
  y al reemplazar un logo se borra el anterior.
- Almacenamiento con `@adonisjs/drive`: `DRIVE_DISK=fs` guarda en `backend/storage` (ignorada por git);
  `DRIVE_DISK=s3` usa un bucket compatible con S3 (Railway Buckets, AWS, R2) con las variables `S3_*`
  de `backend/.env.example`.
- La API sirve el logo en `GET /companies/:id/logo` con `Content-Security-Policy: sandbox` y `nosniff`.
  Además se rechaza cualquier SVG con scripts, eventos `on*`, `javascript:` o recursos externos.

## Textos de documentos ("Statements")

Cada empresa edita, por tipo de documento (invoice, pre-contrato, contrato) y por idioma (es/en), estos
textos: nota de encabezado, términos y condiciones, condiciones de pago, garantía, notas y pie de página.
El company_admin los edita en **Panel → Textos de documentos**; el superadmin, desde la ficha de cada empresa.

> ⚠️ Los textos del invoice de BBB que crea el seeder (pago a 15 días, garantía de mano de obra de 1 año,
> "Licensed & Insured in RI") son **ejemplos**: BBB debe revisarlos y ajustarlos antes de emitir invoices
> reales. El seeder solo los crea si no existen, así que nunca pisa lo que la empresa haya editado.

## Pruebas

```powershell
cd backend
npm test     # pruebas funcionales Japa (usa la base proyecto_usa_esp_test)
```

Cubren: login de ambos roles, `/auth/me`, credenciales inválidas, 401 sin token, **403 de un
company_admin en `/admin/companies`**, CRUD de empresas y admins, logout, subida de logo (válida,
> 2 MB, tipo no permitido, SVG con scripts, 403) y textos de documentos (aislamiento entre empresas,
validación y permisos).

## Idiomas

Textos del frontend en `frontend/src/i18n/locales/es.json` y `en.json` (español por defecto; el
selector ES/EN está en todas las pantallas y recuerda la elección). Mensajes de la API en
`backend/app/i18n/index.ts`.
