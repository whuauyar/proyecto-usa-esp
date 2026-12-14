import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'
import pg from 'pg'

// NUMERIC → number (importes de 2 decimales; muy por debajo del límite de precisión)
pg.types.setTypeParser(1700, (value) => Number.parseFloat(value))
// DATE → texto YYYY-MM-DD (evita desfases de zona horaria)
pg.types.setTypeParser(1082, (value) => value)

const dbConfig = defineConfig({
  connection: 'pg',

  connections: {
    pg: {
      client: 'pg',
      connection: env.get('DATABASE_URL')
        ? {
            connectionString: env.get('DATABASE_URL'),
            ssl: env.get('DB_SSL') ? { rejectUnauthorized: false } : false,
          }
        : {
            host: env.get('DB_HOST') ?? env.get('PGHOST'),
            port: env.get('DB_PORT') ?? env.get('PGPORT'),
            user: env.get('DB_USER') ?? env.get('PGUSER'),
            password: env.get('DB_PASSWORD') ?? env.get('PGPASSWORD'),
            database: env.get('DB_DATABASE') ?? env.get('PGDATABASE'),
            ssl: env.get('DB_SSL') ? { rejectUnauthorized: false } : false,
          },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      schemaGeneration: {
        enabled: true,
        rulesPaths: ['./database/schema_rules.js'],
      },
      debug: false,
    },
  },
})

export default dbConfig
