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
| GET    | `/public/companies/:slug`              | público (solo datos de presentación) |
| GET    | `/public/companies/:slug/photos`       | público (fotos marcadas como públicas) |
| GET    | `/public/photos/:id`                   | público (404 si la foto no es pública) |
| GET    | `/public/companies/:slug/hero/:slot`   | público (archivos del hero, admite Range para video) |
| POST   | `/public/companies/:slug/contact`      | público (5 por hora por IP, honeypot) |
| POST   | `/public/companies/:slug/jobs/:jobId/ratings` | público (3 por día por IP, una por obra, honeypot) |
| GET    | `/company`                             | company_admin   |
| GET/PUT | `/company/document-texts`             | company_admin   |
| GET    | `/company/summary`                     | company_admin (totales por estado) |
| CRUD   | `/customers`, `/jobs`                  | company_admin   |
| POST / PATCH / DELETE | `/jobs/:id/photos[/:photoId]` | company_admin (multipart, campo `photo`) |
| GET    | `/job-photos/:id/file?signature=…`     | URL firmada, válida 24 h |
| GET    | `/estimates/defaults?jobId=`           | company_admin (número sugerido y textos) |
| CRUD   | `/estimates`                           | company_admin   |
| POST   | `/estimates/:id/status`                | company_admin   |
| POST   | `/estimates/:id/invoice`               | company_admin ("Generar invoice") |
| GET    | `/estimates/:id/pdf`, `/invoices/:id/pdf` | company_admin (`?download=1` → adjunto) |
| GET    | `/estimates/:id/xlsx`                  | company_admin (Excel con la plantilla, adjunto) |
| POST   | `/estimates/:id/copy`, `/estimates/:id/void` { reason } | company_admin |
| POST   | `/estimates/export` { ids, format: pdf\|xlsx } | company_admin (.zip, hasta 50) |
| GET/POST/DELETE | `/templates/estimate` (+ GET `download`) | company_admin (plantilla Excel propia) |
| GET/PUT/DELETE | `/invoices[/:id]`               | company_admin (editar/borrar solo en borrador) |
| POST   | `/invoices/:id/status`                 | company_admin   |
| GET    | `/contacts`, POST `/contacts/:id/status` | company_admin |
| PATCH  | `/company/settings`                    | company_admin (correo(s) de avisos, zona horaria, aprobación automática de calificaciones) |
| CRUD   | `/portfolio/categories` (+ POST `reorder`) | company_admin |
| GET/PATCH | `/company/hero`, GET `/company/hero/photos`, POST/DELETE `/company/hero/:slot` | company_admin (cabecera de la página pública) |
| GET/PATCH | `/admin/companies/:id/hero` (+ `photos`, `:slot`) | superadmin |
| GET/POST | `/portfolio/photos`, `/portfolio/photos/bulk` | company_admin (asignación masiva) |
| GET    | `/ratings`; POST `/ratings/:id/approve`, `/ratings/:id/hide`; DELETE `/ratings/:id` | company_admin (solo moderar) |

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

Cada empresa edita, por tipo de documento (presupuesto, invoice, pre-contrato, contrato) y por idioma (es/en), estos
textos: nota de encabezado, términos y condiciones, condiciones de pago, recordatorio, garantía, notas y pie de página.
El company_admin los edita en **Panel → Textos de documentos**; el superadmin, desde la ficha de cada empresa.

> ⚠️ Los textos del invoice de BBB que crea el seeder (pago a 15 días, garantía de mano de obra de 1 año,
> "Licensed & Insured in RI") son **ejemplos**: BBB debe revisarlos y ajustarlos antes de emitir invoices
> reales. El seeder solo los crea si no existen, así que nunca pisa lo que la empresa haya editado.

## Clientes, obras, presupuestos e invoices

Flujo: **cliente → obra (con fotos) → presupuesto (estimate) → invoice**.

- **Presupuesto** (el "Billing Statement" de los Excel): estados `draft`, `sent`, `approved`, `rejected`,
  `invoiced`. El número es único por empresa + obra y se sugiere el siguiente (máximo + 1). Líneas con
  fecha, APT/Bldg, descripción, # de hombres, horas, importe y código de costo; los subtítulos de sección
  no suman. El total se calcula en el servidor.
- **Invoice**: se genera desde un presupuesto **aprobado** con "Generar invoice". Copia las líneas (editables
  mientras el invoice está en borrador), tiene su propio número correlativo por empresa, fecha de vencimiento
  y estados `draft`, `issued`, `paid`, `void`. El presupuesto pasa a `invoiced`; solo puede facturarse
  otra vez si su invoice se anula (o se borra el borrador).
- **PDF** (sin Chrome, con pdfmake): "Estimate / Presupuesto" con el formato del Excel e "Invoice" con número,
  vencimiento y referencia al presupuesto. Logo, colores y textos salen de la empresa.
  Muestra: `docs/muestra-statement-31.pdf`.
- **Fotos de obra**: JPG, PNG o WEBP de hasta 8 MB. No son públicas: se sirven con URL firmada.
  El indicador "Portafolio público" queda listo para la futura web pública.

### Importar presupuestos desde Excel

Los Excel se leen **solo como datos** (no se ejecutan macros; de las fórmulas se usa el último valor guardado).
Cada carpeta es una obra; el cliente sale de "Bill To".

```powershell
cd backend
# Simulación: muestra los totales y no guarda nada
node ace import:statements "..\..\invoice\cliente1" --company=bbb-quality-painting --dry-run
# Importación real (presupuestos con estado approved)
node ace import:statements "..\..\invoice\cliente1" --company=bbb-quality-painting --job="Sweetbriar Apartments – Interior"
node ace import:statements "..\..\invoice\cliente2" --company=bbb-quality-painting
```

- Si el total de las líneas no coincide con el "Amount Due" de algún archivo, **no se importa nada** y se informa.
- Es idempotente: un presupuesto con el mismo número en la misma obra se omite.
- `--create-invoices` crearía además un invoice emitido por cada presupuesto (misma fecha y total).
  **No se ha ejecutado**: queda a decisión de la empresa si esos presupuestos ya fueron facturados.

## Página pública de cada empresa

`http://localhost:5173/c/<slug>` (por ejemplo `/c/bbb-quality-painting`), sin login:
logo, colores e idioma de la empresa (selector ES/EN), galería de trabajos con visor, botón flotante de
WhatsApp con un mensaje ya escrito, formulario de contacto y pie con teléfono y correo.

- Solo se publican las fotos marcadas como **Portafolio público** de obras de esa empresa. Nunca se
  exponen clientes, importes, direcciones de obras ni notas internas. Una empresa inactiva da 404.
- El formulario guarda el contacto en `contact_requests` (aparece en **Panel → Contactos**) y avisa por
  correo (ver **Avisos por correo** más abajo). Si el correo falla, el contacto ya quedó guardado.
- Protección: límite de 5 envíos por hora por IP y empresa (`LIMITER_STORE=database`), campo trampa
  para bots y validación con VineJS. La IP se guarda solo como hash.
- En el panel: tarjeta con el link público (copiar, abrir y **QR descargable** para tarjetas y volantes)
  y contador de contactos nuevos.
- Las vistas previas al compartir el link (WhatsApp, Facebook) leen el HTML sin ejecutar JavaScript, así que
  todavía no muestran la foto ni el nombre de la empresa: para eso hará falta renderizar esas etiquetas en el
  servidor (pendiente).

### Acciones de presupuestos

En la lista de Presupuestos cada fila tiene un menú ⋮ (y casillas para elegir varias):

| Estado | Editar | Eliminar | Anular |
| --- | --- | --- | --- |
| Borrador | sí | sí (borrado físico, con confirmación) | — |
| Enviado | sí | — | sí |
| Aprobado / Rechazado | solo lectura | — | sí |
| Facturado | solo lectura | — | no, mientras su invoice no esté anulado |
| Anulado | solo lectura | — | — |

- **Anular** pide un motivo obligatorio, guarda la fecha y conserva el número (sin huecos en la numeración).
- **Copiar** crea un borrador con las mismas líneas, obra, cliente y textos, con la fecha de hoy y un
  número temporal `BORR-0001` (secuencial por empresa). Al marcarlo enviado o aprobado recibe el número
  definitivo (máx. + 1 de la obra), que se puede cambiar antes de confirmar; un número repetido se rechaza.
  En PostgreSQL la restricción única (empresa, obra, número) ya admite varios NULL.
- **PDF**: "Ver / Imprimir" abre el PDF en otra pestaña; "Descargar PDF" lo baja como adjunto.
  Nombre: `MM-DD-YYYY-Presp-{número}.pdf`.
- **Excel**: `.xlsx` con la plantilla de la empresa (por defecto, la de BBB:
  `backend/resources/templates/estimate-bbb.xlsx`; el resto usa `estimate-generic.xlsx`, el mismo formato
  sin datos de BBB). Se edita el XML de la plantilla para conservar estilos, anchos, celdas combinadas y la
  tabla `Table1` (exceljs perdía columnas de la tabla); la tabla se amplía si hay más líneas y los totales son
  fórmulas con su valor guardado. Los datos de la empresa salen de su ficha. Cada empresa puede subir su
  propia plantilla en **Textos** (.xlsx de hasta 2 MB, sin macros, con la tabla de líneas).
- **Varios a la vez**: se eligen con las casillas y se descargan en un .zip (PDF o Excel).
- Fechas: en inglés MM/DD/YYYY y en español DD/MM/YYYY, siempre con dos dígitos.

### Cabecera (hero) con imagen o video

Panel → **Página pública** (y, para el superadmin, Empresas → Página pública), con vista previa en vivo:

- **Fondo**: color de la marca, imagen (JPG/PNG/WEBP hasta 5 MB) o video (MP4/WEBM hasta 40 MB, sin
  sonido, en bucle, con la imagen como portada). La imagen puede ser una foto pública del portafolio.
  Overlay oscuro configurable de 0 a 80 %. En móvil, con "reducir movimiento", ahorro de datos o conexión
  lenta solo se muestra la imagen.
- **Media destacada** (a la derecha del texto, debajo en móvil): imagen, video subido con controles o
  enlace de YouTube/Vimeo. El enlace se valida (solo dominios oficiales) y se incrusta con
  youtube-nocookie tras pulsar play; antes solo se ve una miniatura.
- **Fondo del logo**: blanco, transparente u oscuro; el logo usa object-fit: contain y puede ser apaisado.
- Los archivos van a Drive en `companies/{id}/hero/`; al reemplazar uno se borra el anterior. El tipo se
  comprueba por la firma del archivo, no por la extensión. El límite de subida multipart es de 45 MB.

### Avisos por correo

Cada mensaje de **Pide tu cotización** y del **panel de mensajes** se envía al correo de avisos de la empresa:

- **Dónde se configura** (es el mismo dato `companies.notification_email`): ficha de la empresa del superadmin,
  **Página pública** y **Contactos → Avisos por correo** del company_admin. Admite hasta 3 correos separados
  por coma; cada uno se valida. Si está vacío se usa el correo de la empresa; si tampoco hay, no se envía
  nada (el contacto se guarda igual) y el panel muestra *"Los mensajes no se envían por correo: configura un
  correo de avisos"*.
- **El correo**: asunto `[Empresa] Nuevo mensaje: {asunto o servicio}`, *reply-to* con el correo del
  visitante (respondes directamente), y en el cuerpo origen, nombre, correo, teléfono, servicio de interés,
  asunto, mensaje, fecha en la zona horaria de la empresa (`companies.timezone`, por defecto
  America/New_York) y botones *Abrir en el panel* (`/contacts?id=N`), *Responder por correo* y WhatsApp.
  HTML con el color de la empresa y versión de texto plano. Idioma: el idioma por defecto de la empresa.
- **Estado del aviso**: `contact_requests.notified_at` / `notify_error` (en Contactos: "✉️ Aviso enviado"
  o "⚠️ No se pudo enviar el aviso").

#### Ver los correos en local (sin enviar nada)

Con `MAIL_MAILER=file` (valor por defecto en desarrollo) cada correo se guarda en `backend/tmp/mails`.
Ábrelos en **http://localhost:5173/dev/mails** (HTML y texto plano, con De / Para / Responder a). La pantalla
y la API `/dev/mails` solo existen fuera de producción.

#### Probar un envío real desde tu PC (SMTP)

En `backend/.env`:

```
MAIL_MAILER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=tu-cuenta@gmail.com
SMTP_PASSWORD=contraseña-de-aplicación
MAIL_FROM_ADDRESS=tu-cuenta@gmail.com
```

Con Gmail hace falta la verificación en dos pasos y una **contraseña de aplicación**
(Cuenta de Google → Seguridad → Contraseñas de aplicaciones). El puerto 465 usa TLS directo; 587, STARTTLS.
Reinicia el backend después de cambiar el `.env`. Vuelve a `MAIL_MAILER=file` al terminar.

#### Correo de cada empresa

Los invoices, contratos, recibos y avisos de contacto salen desde la cuenta de **cada empresa**. La configura su
admin en **Correo** (`/email`) o el superadmin en **Empresas → Correo**: correo, contraseña de aplicación y nombre
del remitente. Al guardar, la app inicia sesión en el servidor; si falla, muestra el motivo y no cambia nada.

- La contraseña se guarda cifrada con `APP_KEY` (tabla `company_mail_settings`) y nunca se devuelve. Si cambia
  `APP_KEY`, hay que volver a escribirla.
- Una empresa sin cuenta propia no puede enviar documentos: no se usa la de la plataforma.
- Las variables `SMTP_*` de abajo son la cuenta de la **plataforma**: contraseñas temporales y avisos de contacto de
  las empresas sin cuenta. La migración copió esa cuenta a BBB, que era quien la usaba.
- Hotmail, Outlook.com, Live y MSN no aceptan contraseña por SMTP.

#### Producción por SMTP (Railway Pro + Gmail)

Railway solo permite SMTP saliente en el plan **Pro** o superior (en Free, Trial y Hobby está bloqueado y
hay que usar Brevo o Resend, más abajo). Con Pro, lo más simple sin dominio propio es la cuenta de Gmail
de la empresa:

1. En esa cuenta de Google activa la **verificación en dos pasos** y crea una **contraseña de aplicación**
   (Cuenta de Google → Seguridad → Contraseñas de aplicaciones). Son 16 letras; la contraseña normal no sirve.
2. Variables del servicio **app** en Railway:

   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=cuenta@gmail.com
   SMTP_PASSWORD=la-contraseña-de-aplicación
   MAIL_FROM_NAME=BBB Quality Painting
   ```

   `MAIL_MAILER` puede quedar vacío (se detecta `smtp` por `SMTP_HOST`) salvo que también haya
   `BREVO_API_KEY` o `RESEND_API_KEY`, que tienen prioridad: en ese caso pon `MAIL_MAILER=smtp`.
   `MAIL_FROM_ADDRESS` es opcional: si falta se usa `SMTP_USER`. Con Gmail tiene que ser la misma cuenta
   (o un alias "Enviar como" verificado); si no, Gmail lo reemplaza.
3. Pruébala con **¿Olvidaste tu contraseña?**. Si falla, el error del servidor SMTP queda en los logs de Railway
   (por ejemplo `Invalid login` = contraseña de aplicación mal copiada).

Otros proveedores funcionan igual cambiando `SMTP_HOST` y el puerto: Outlook/Microsoft 365
`smtp.office365.com:587`, Brevo `smtp-relay.brevo.com:587`, Zoho `smtp.zoho.com:465`. El puerto 465 usa TLS
directo y 587 STARTTLS obligatorio; `SMTP_SECURE=true|false` fuerza el modo si el proveedor usa otro puerto.
Si no conecta, el envío falla a los 10 segundos con el motivo, sin colgar el formulario de contacto.

> **Spam:** Gmail ya firma con SPF/DKIM de gmail.com, así que lo que más pesa es la **reputación de la
> cuenta** (una cuenta nueva que de pronto envía PDF a desconocidos cae en spam) y el contenido. La app ya
> envía con el nombre de la empresa como remitente, versión HTML y texto, firma con dirección y teléfono, y
> se presenta al servidor con el dominio público (EHLO; `SMTP_HELO_NAME` para cambiarlo). Lo demás es de
> la cuenta: completar nombre y foto del perfil de Google, empezar con pocos envíos, pedir a los primeros
> clientes que marquen "No es spam" o agreguen el correo a contactos. La solución de fondo es un dominio
> propio con SPF, DKIM y DMARC.

> **Límites de Gmail:** unos 500 destinatarios al día en una cuenta gratuita (2.000 en Google Workspace).
> Para más volumen, o para enviar como `no-reply@tudominio.com`, usa un dominio propio con Resend o Brevo.

#### Producción sin dominio propio (Railway + Brevo)

En los planes de Railway sin SMTP (Free, Trial, Hobby) el envío va por la **API HTTP**. Sin dominio propio, la
opción es **Brevo** (plan gratuito, unos 300 correos al día) con un remitente Gmail verificado:

1. Crea la cuenta en brevo.com.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: pon tu Gmail como remitente y confírmalo
   con el enlace que Brevo te envía a ese Gmail.
3. **SMTP & API → API Keys → Generate a new API key** (empieza por `xkeysib-`). Cópiala: no se vuelve a mostrar.
4. Variables del servicio **app** en Railway: `BREVO_API_KEY=xkeysib-…`, `MAIL_FROM_ADDRESS=tu-cuenta@gmail.com`
   (exactamente el remitente verificado) y `MAIL_FROM_NAME=BBB Quality Painting`. `MAIL_MAILER` puede
   quedar vacío: se detecta solo por la clave (o pon `MAIL_MAILER=brevo`).
5. Pruébala con **¿Olvidaste tu contraseña?**. Si falla, el error real de Brevo queda en los logs de Railway.

> **Aviso:** con un remitente @gmail.com enviado desde servidores de Brevo, Gmail no puede firmar el correo
> con tu dominio (SPF/DKIM/DMARC) y algunos mensajes pueden llegar a **spam** o ser rechazados. Lo ideal es
> un **dominio propio** verificado en Brevo o en Resend (sección siguiente) y un remitente como
> `no-reply@tudominio.com`.

#### Producción con dominio propio (Railway + Resend)

Sin SMTP (planes de Railway por debajo de Pro) se usa la API HTTP de Resend:

1. Crea la cuenta en resend.com y una API key con permiso de envío.
2. **Domains → Add domain** (por ejemplo `avisos.tudominio.com`) y crea en tu DNS los registros que indica
   Resend: **SPF** (TXT/MX del subdominio de envío) y **DKIM** (TXT `resend._domainkey`). Opcional: DMARC
   (`_dmarc`, p. ej. `v=DMARC1; p=none`). Espera a que el dominio quede *Verified*.
3. Variables del servicio backend en Railway: `MAIL_MAILER=resend`, `RESEND_API_KEY=re_…`,
   `MAIL_FROM_ADDRESS=no-reply@avisos.tudominio.com` (del dominio verificado), `MAIL_FROM_NAME` y
   `FRONTEND_URL` (para el botón *Abrir en el panel*).

### Traducción ES⇄EN (botón «EN⇄ES»)

Los campos de texto libre de presupuestos, invoices, pre-contratos, contratos, textos de documentos y del
correo de envío tienen un botón **EN⇄ES**: detecta si el texto está en español o en inglés (sin IA, por tildes,
ñ, ¿¡ y palabras frecuentes) y lo traduce al otro idioma, con **Deshacer**. Ruta: `POST /translate`
(company_admin y superadmin, máx. 5.000 caracteres, 60 traducciones cada 10 minutos por usuario).

Proveedor (variable `TRANSLATE_PROVIDER` = `deepl` | `mymemory` | `anthropic`; vacía = automático):

| Proveedor | Coste | Variables | Cuándo se usa en automático |
|---|---|---|---|
| **DeepL API Free** (recomendado) | Gratis hasta 500.000 caracteres al mes | `DEEPL_API_KEY` (termina en `:fx`) | Si hay `DEEPL_API_KEY` |
| Anthropic (Claude) | De pago | `ANTHROPIC_API_KEY`, `TRANSLATE_MODEL` | Si no hay DeepL y sí `ANTHROPIC_API_KEY` |
| **MyMemory** | Gratis, sin registro ni clave | `MYMEMORY_EMAIL` (opcional) | Sin ninguna clave (funciona tal cual) |

**MyMemory** traduce por líneas y trozos de menos de 450 bytes. Su límite gratis es de unos 5.000 caracteres
al día (por IP del servidor); con `MYMEMORY_EMAIL=tu-correo` sube a unos 50.000. Al agotarse, el botón muestra
«Se alcanzó el límite diario de traducción gratis» (HTTP 429).

**Cómo sacar la clave de DeepL Free:**

1. Entra en <https://www.deepl.com/pro-api> y elige **DeepL API Free** (*Sign up for free*).
2. Crea la cuenta. DeepL puede pedir una tarjeta solo para verificar la identidad: el plan Free no cobra y se
   corta al llegar a 500.000 caracteres al mes, sin pasar a pago.
3. En tu cuenta, pestaña **API Keys**, copia la clave (termina en `:fx`, que indica el plan Free; la app
   usa entonces `api-free.deepl.com` automáticamente).
4. En Railway, servicio backend → **Variables**: `DEEPL_API_KEY=…:fx` y redeploy. En local, en `backend/.env`.

DeepL respeta los saltos de línea y no traduce los marcadores como `{customer}`.

### Panel de mensajes (botón bajo WhatsApp)

En `/c/:slug`, debajo del botón flotante de WhatsApp hay un botón redondo con el color de la empresa que abre un panel tipo chat (360 px en escritorio, casi pantalla completa en móvil):

- Cabecera con logo, nombre de la empresa, minimizar (−) y cerrar (✕). Esc cierra; el foco queda dentro del panel.
- Burbuja de saludo configurable por empresa en es/en (**Página pública → Panel de mensajes**; vacío = texto por defecto).
- Formulario: Nombre*, Correo*, Teléfono (opcional), Servicio de interés (opcional, el mismo selector que "Pide tu cotización"), Asunto*, Mensaje* → **Dejar mensaje**. Al enviar aparece "¡Gracias, {nombre}!…" y el enlace a WhatsApp.
- Usa el mismo endpoint que "Pide tu cotización" (`POST /api/public/companies/:slug/contact`, con honeypot, límite por IP y aviso por correo) con `source: "chat_widget"` y `subject` (obligatorio en ese origen).
- El estado (abierto/minimizado) y lo escrito se guardan en `sessionStorage`; si el envío falla no se borra nada.
- **Contactos** muestra el origen (📝 Pide tu cotización / 💬 Panel de mensajes), el asunto y filtra por origen (`GET /api/contacts?source=chat_widget`).
- La conversación es una lista de burbujas: el futuro chatbot del rubro podrá responder en el mismo panel (aún no implementado).

### Datos del visitante recordados

En "Pide tu cotización", el panel de mensajes y "Califica este trabajo", los campos nombre, correo y teléfono llevan `name`/`autocomplete` (`name`, `email`, `tel`) dentro de un `<form>`, así que Chrome, Edge y Safari ofrecen el autorrelleno del navegador. Además, tras un envío correcto, lo escrito se guarda en `localStorage` (`visitor_profile`, el mismo para todas las empresas) y se precarga la próxima vez. La casilla "Recordar mis datos en este dispositivo" viene marcada; si se desmarca, no se guarda nada y se borra lo recordado. El enlace "¿No eres tú? Borrar" limpia los datos. Ninguna página web puede leer directamente el nombre del perfil del navegador: solo el autorrelleno puede ofrecerlo.

### Cuaderno de trabajos, categorías y calificaciones

- **Categorías** (Panel → Portafolio): cada una es un capítulo del cuaderno, con nombre en español e
  inglés, orden y visibilidad. Se asignan a la obra y, si hace falta, a cada foto (la de la foto manda).
  La pantalla de **asignación masiva** permite seleccionar varias fotos (Mayús + clic para un rango) y
  ponerlas en una categoría, moverlas a otra obra u ocultarlas. BBB tiene sembradas Interior, Exterior,
  Reparaciones y Puertas y molduras. Las fotos sin categoría salen en el capítulo "Otros trabajos".
- **Cuaderno**: la galería pública se ve como un libro con animación de pasar página (CSS 3D propio, sin
  librerías): portada, índice de capítulos, una foto por página con el nombre de la obra y sus estrellas.
  Dos páginas en escritorio y una en móvil (se pasa deslizando, con las flechas o el teclado). Con
  "reducir movimiento" del sistema empieza en cuadrícula y las páginas cambian con un fundido. Botones
  Cuaderno / Cuadrícula y filtros por categoría. Las fotos se cargan de forma diferida.
- **Calificaciones**: se califica la obra (1 a 5 estrellas, comentario y nombre opcionales). Una por
  obra y visitante (hash de la IP), 3 por día por IP, campo trampa para bots. Quedan **pendientes** y solo
  las aprobadas cuentan en el promedio público, salvo que la empresa active "publicar sin revisar"
  (`auto_approve_ratings`). En Panel → Calificaciones el admin aprueba, oculta (con motivo obligatorio)
  o elimina; no existe forma de editar las estrellas ni el texto del visitante.

### Gestión de fotos (obras, portafolio y cabecera)

- **Adjuntar** (varias a la vez) o **Tomar foto**: en el móvil abre la cámara trasera
  (`capture="environment"`); en el escritorio usa la cámara web con vista previa, y además se pueden
  arrastrar y soltar archivos.
- El navegador **comprime** antes de subir (lado mayor 2000 px, WEBP/JPEG al 82 %, orientación EXIF
  corregida, sin metadatos ni GPS). Cada archivo muestra su barra de progreso y se puede cancelar.
- El servidor vuelve a normalizar con **sharp** (gira, 2000 px, quita metadatos) y aplica el límite de
  **8 MB después de comprimir**. Las fotos **HEIC/HEIF** del iPhone se convierten si el sharp instalado
  lo soporta; el binario estándar no trae el decodificador HEVC, así que se rechazan con un mensaje que
  explica cómo cambiar la cámara a "Más compatible" (Safari ya convierte a JPEG al elegir la foto).
- En la ficha de la obra: **insertar** en una posición, **reordenar** arrastrando (o con ↑↓ en el móvil),
  **reemplazar** (conserva id, posición, categoría, pies y visibilidad; borra el archivo anterior),
  **eliminar** una o varias (también del almacenamiento), **pie** en inglés y español y **portada** de la obra
  (sale primera en la página pública).
- API: `POST /jobs/:id/photos` (`photo`, `position?`, `caption?`, `captionEs?`),
  `POST /jobs/:id/photos/:photoId/replace`, `POST /jobs/:id/photos/reorder {ids}`,
  `POST /photos/delete {photoIds}` y `PATCH /jobs/:id {coverPhotoId}`.

### Importar fotos de trabajos

```powershell
cd backend
node ace import:photos "..\..\img" --company=bbb-quality-painting --dry-run
node ace import:photos "..\..\img" --company=bbb-quality-painting           # obra "Portafolio general"
node ace import:photos "..\..\img" --company=bbb-quality-painting --job=3   # a una obra concreta
```

Las importa como públicas. Es idempotente (omite las que ya tienen el mismo nombre de archivo) y solo
lee la carpeta. Desde la ficha de la obra cada foto se puede **mover a otra obra** u ocultar del portafolio.
Las obras pueden no tener cliente (obras internas como el portafolio); para presupuestar hace falta cliente.

## Pre-contratos y contratos

Menú **Contratos** con dos pestañas, **Pre-contratos** y **Contratos**. El diseño sigue el modelo `..\pre-contratos\modelo-pre-contrato.png` ("CONSTRUCTION CONTRACT"): fecha, Cliente/Propietario y Contratista, y las secciones 1 Alcance, 2 Precio y pagos, 3 Plazos, 4 Responsabilidades, 5 Terminación y 6 Firmas. Pre-contrato y contrato comparten la estructura; solo cambian el título y la nota de firmas.

- **Cómo se crean:** con "Generar pre-contrato" o "Generar contrato" en un presupuesto aprobado o facturado (se rellenan el cliente, la obra, el alcance con las partidas, el total y los pagos 30/40/30); con "Convertir en contrato" desde un pre-contrato enviado o firmado (solo una vez); o desde cero con "+ Nuevo".
- **Estados:** Borrador → Enviado → Firmado (con la fecha de firma). Enviado y Firmado se pueden anular con un motivo. Los borradores llevan un número temporal (`PC-BORR-0001` / `C-BORR-0001`) y reciben el definitivo (`PC-0001` / `C-0001`) al enviarlos o firmarlos. Solo se editan Borrador y Enviado; solo se elimina un Borrador.
- **Pagos:** depósito, pagos de avance (con hito) y pago final, por importe o por %. La suma tiene que ser igual al precio total: el editor la muestra en vivo, avisa si no cuadra y el backend la rechaza (422).
- **Cláusulas:** se editan por empresa e idioma en *Textos de documentos* (tipo Pre-contrato o Contrato). Un campo vacío usa el texto del modelo, y `{days}` se reemplaza por los días de aviso. Al enviar o firmar, las cláusulas se copian al documento, así que los cambios posteriores no lo afectan. "Avisos legales" viene vacío: conviene añadir los avisos que exija la ley del estado.
- **PDF:** logo y datos de la empresa (incluido el **N.º de registro de contratista**, que se configura en la ficha de la empresa), las líneas en blanco para lo que esté vacío y el pie "Página X de Y" con el número. Se descarga como `MM-DD-YYYY-PreContrato-PC-0001.pdf` / `MM-DD-YYYY-Contrato-C-0001.pdf`, o en un zip si se seleccionan varios. Hay muestras en `docs/muestra-contrato.pdf` y `docs/muestra-pre-contrato.pdf`.

## Cuentas y contraseñas

- **Superadmin → Empresas → Administradores** y **Superadmins** (menú superior): editar nombre,
  correo e idioma, **Establecer contraseña** (escrita con confirmación o generada; la generada se
  muestra una sola vez), activar/desactivar y eliminar. Al cambiar el correo o la contraseña, o al
  desactivar, se cierran las sesiones de esa persona. Nadie puede desactivarse ni eliminarse a sí
  mismo y siempre queda al menos un superadmin activo.
- **Mi cuenta** (menú del avatar, para todos): nombre e idioma; correo (pide la contraseña
  actual); contraseña (actual + nueva + confirmación). Se cierran las demás sesiones.
- Política: mínimo 10 caracteres y distinta del correo (con medidor en pantalla).
- **¿Olvidaste tu contraseña?** en el login: `POST /auth/forgot-password` responde siempre lo
  mismo (no revela si el correo existe), con límite de 3 por hora por IP y por correo. Envía un
  enlace `FRONTEND_URL/reset-password?token=…` de un solo uso que caduca en 60 minutos (en la base
  solo se guarda su hash). Necesita el correo configurado (`BREVO_API_KEY`, `RESEND_API_KEY` o SMTP);
  si falla, el servidor registra el error y la pantalla responde igual (no revela nada).
- Sin correo: `node ace user:reset-password <email>` pide la contraseña nueva (oculta) o, con
  `--generate`, genera una y la muestra una vez. En Railway, ejecútalo con `railway ssh` en el
  servicio app.

## Backup y restauración por empresa

Código en `backend/app/services/company_backup.ts`. Cada archivo lleva los datos de **una** empresa.

- **Admin de empresa → Backup** (`/backup`): solo descarga (`GET /company/backup`).
- **Superadmin → Empresas → Backup**: descarga y restaura (`/admin/companies/:id/backup` y `/inspect`, `/restore`,
  `/safety-copies`). Restaurar pide `currentPassword`.
- No incluye los archivos del bucket (fotos, logos, plantillas), las cuentas de usuario, la cuenta de correo ni los
  enlaces públicos de documentos: al restaurar, todo eso sigue como está. Tampoco cambian el `slug` ni si está activa.
- El archivo se carga en un esquema aparte (`restore_staging`) y al final se reemplazan solo las filas de la empresa,
  en una transacción: si algo falla, los datos actuales quedan intactos. Las demás empresas no cambian.
- Antes se guarda una copia de los datos actuales en `backups/companies/<id>/` del bucket (las 5 últimas).
- El archivo solo contiene datos; la estructura la ponen las migraciones. Por eso sirve un backup antiguo (se le
  aplican las migraciones que faltan), pero **no hay que renombrar ni borrar migraciones ya publicadas**.
- **Al crear una tabla** hay que añadirla a `COMPANY_TABLES` o a `NOT_INCLUDED`; si falta, una prueba falla.
- Una empresa eliminada no se puede restaurar. Tamaño máximo del archivo: 40 MB.

## Despliegue en Railway

Un solo servicio construido con el [`Dockerfile`](Dockerfile) de la raíz de este repositorio. El backend AdonisJS sirve la API bajo `/api` y el build del frontend React; cualquier otra ruta (`/c/:slug`, `/estimates`, `/contracts/12`…) devuelve `index.html` y la resuelve React Router. Al ser un solo dominio no hace falta CORS.

**Arranque** ([`backend/scripts/start-production.sh`](backend/scripts/start-production.sh)): `migration:run --force`, luego `setup:production --if-configured` y por último el servidor. `GET /health` responde `{"status":"ok"}` para el healthcheck.

**Variables:** están en [`backend/.env.production.example`](backend/.env.production.example). Las obligatorias son `APP_KEY`, `APP_URL` (dominio + `/api`), `FRONTEND_URL`, `DATABASE_URL` (o las `PG*` de Railway) y las `S3_*` con `DRIVE_DISK=s3`.

**Cuentas:** `node ace setup:production` crea, si faltan, el superadmin (`SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD`) y la empresa BBB con su ficha, textos de documentos y categorías, además de su admin (`BBB_ADMIN_EMAIL` / `BBB_ADMIN_PASSWORD`).
- Falla si falta una variable o si la contraseña es débil.
- Las contraseñas solo se usan al crear las cuentas. `--reset-passwords` las vuelve a aplicar.
- Después de la primera puesta en marcha se pueden borrar las variables `*_PASSWORD`.
- El seeder de desarrollo (`db:seed`) no corre en producción.

**Correo:** `MAIL_MAILER` = `brevo` | `resend` | `smtp` | `log`; si no se indica, se elige solo según la clave que exista (`BREVO_API_KEY`, `RESEND_API_KEY` o `SMTP_HOST`). Sin ninguna no se envía nada: el contacto se guarda igual, con el motivo en "Aviso no enviado". `/dev/mails` no existe en producción.

**IP real del visitante:** `TRUST_PROXY_HOPS` (1 por defecto en producción) hace que el límite del formulario público use la IP del visitante y no la del proxy de Railway.

**Logo y fotos:** van al bucket. El logo se sube desde el panel (Administración → Empresas) y las fotos y presupuestos se importan con los comandos `import:*` apuntando a producción.

## Pruebas

```powershell
cd backend
npm test     # pruebas funcionales Japa (usa la base proyecto_usa_esp_test)
```

Cubren: login de ambos roles, `/auth/me`, credenciales inválidas, 401 sin token, **403 de un
company_admin en `/admin/companies`**, CRUD de empresas y admins, logout, subida de logo (válida,
> 2 MB, tipo no permitido, SVG con scripts, 403) y textos de documentos (aislamiento entre empresas,
validación y permisos), y el paso 3: aislamiento entre empresas de clientes/obras/presupuestos/invoices,
cálculo de totales, número de presupuesto repetido, generar invoice desde un presupuesto aprobado (y rechazo si
no está aprobado o ya está facturado), simulación del importador (totales 37 725 y 35 150) y generación de PDF; y la página pública: no expone
datos privados, empresa inactiva = 404, las fotos no públicas no aparecen, el contacto válido guarda el lead
y encola el correo, honeypot, límite de envíos, aislamiento de contactos y mover fotos entre obras; y el
portafolio: categorías y aislamiento, asignación masiva, calificaciones (validación, duplicado por IP,
límite diario, las pendientes no cuentan), moderación con permisos sin edición de estrellas y borrado de
obras con sus archivos.

## Idiomas

Textos del frontend en `frontend/src/i18n/locales/es.json` y `en.json` (inglés por defecto; el
selector EN/ES está en todas las pantallas y recuerda la elección; el idioma del navegador no se
usa). La página pública usa el idioma por defecto de la empresa si el visitante no eligió otro.
Mensajes de la API en `backend/app/i18n/index.ts`: cabecera X-Locale, luego el idioma del
usuario, y si no, inglés.
