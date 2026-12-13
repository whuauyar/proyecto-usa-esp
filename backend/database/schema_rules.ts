import { type SchemaRules } from '@adonisjs/lucid/types/schema_generator'

/**
 * Los NUMERIC de PostgreSQL se leen como number (ver config/database.ts,
 * setTypeParser 1700), así que en los modelos se tipan como number.
 */
export default {
  types: {
    numeric: { tsType: 'number', decorators: [{ name: '@column' }] },
    decimal: { tsType: 'number', decorators: [{ name: '@column' }] },
  },
} satisfies SchemaRules
