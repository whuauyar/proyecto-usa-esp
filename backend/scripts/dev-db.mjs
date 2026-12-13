/**
 * PostgreSQL local para desarrollo, sin instalar nada en el sistema.
 *
 * Usa el paquete `embedded-postgres` (binarios oficiales de PostgreSQL 17
 * distribuidos por npm). Los datos se guardan en ../.pgdata (ignorado por git).
 *
 * Uso:  npm run db:dev     (déjalo abierto en una terminal; Ctrl+C para detenerlo)
 *
 * Si ya tienes PostgreSQL instalado o usas Docker (docker compose up -d desde la
 * raíz), no necesitas este script: basta con que .env apunte a esa base.
 */
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'

const here = path.dirname(fileURLToPath(import.meta.url))
const databaseDir = path.resolve(here, '..', '..', '.pgdata')

const port = Number(process.env.DB_PORT ?? 5432)
const user = process.env.DB_USER ?? 'postgres'
const password = process.env.DB_PASSWORD ?? 'postgres'
const databases = ['proyecto_usa_esp', 'proyecto_usa_esp_test']

const pg = new EmbeddedPostgres({
  databaseDir,
  user,
  password,
  port,
  persistent: true,
  onLog: () => {},
})

const firstRun = !existsSync(path.join(databaseDir, 'PG_VERSION'))
if (firstRun) {
  console.log(`[db] Inicializando cluster en ${databaseDir}`)
  await pg.initialise()
}

await pg.start()
console.log(`[db] PostgreSQL escuchando en localhost:${port} (usuario ${user})`)

const client = pg.getPgClient()
await client.connect()
for (const name of databases) {
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name])
  if (!rowCount) {
    await client.query(`CREATE DATABASE "${name}"`)
    console.log(`[db] Base de datos creada: ${name}`)
  }
}
await client.end()
console.log('[db] Listo. Ctrl+C para detener.')

let stopping = false
async function shutdown() {
  if (stopping) return
  stopping = true
  console.log('\n[db] Deteniendo PostgreSQL...')
  await pg.stop()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
setInterval(() => {}, 1 << 30)
