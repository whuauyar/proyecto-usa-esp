# syntax=docker/dockerfile:1
#
# Imagen de producción en UN solo servicio: el backend AdonisJS sirve la API bajo /api
# y el build del frontend React (con fallback a index.html para las rutas de la app).
#   docker build -t proyecto-usa-esp .
#   docker run -p 3333:3333 --env-file backend/.env.production proyecto-usa-esp

ARG NODE_VERSION=24

# ---------- 1. Frontend (Vite) ----------
FROM node:${NODE_VERSION}-bookworm-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# Misma origen: la API va en /api (no hace falta VITE_API_URL)
RUN npm run build

# ---------- 2. Backend (node ace build) ----------
FROM node:${NODE_VERSION}-bookworm-slim AS backend
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
# Todas las dependencias (las de desarrollo hacen falta para compilar; no pasan a la imagen final)
RUN npm ci --no-audit --no-fund
COPY backend/ ./
RUN node ace build

# ---------- 3. Imagen final: solo dependencias de producción ----------
FROM node:${NODE_VERSION}-bookworm-slim AS production
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3333 \
    TZ=UTC \
    LOG_LEVEL=info \
    SESSION_DRIVER=cookie \
    LIMITER_STORE=database \
    DRIVE_DISK=s3
WORKDIR /app
COPY --from=backend /app/backend/build ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=frontend /app/frontend/dist ./public
COPY backend/scripts/start-production.sh ./start-production.sh
RUN chmod +x ./start-production.sh && mkdir -p tmp && chown -R node:node /app
USER node
EXPOSE 3333
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3333)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["./start-production.sh"]
