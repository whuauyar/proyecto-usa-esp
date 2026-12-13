import vine from '@vinejs/vine'

export const createCompanyUserValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(150),
  email: vine
    .string()
    .trim()
    .toLowerCase()
    .email()
    .maxLength(254)
    .unique({ table: 'users', column: 'email' }),
  password: vine.string().minLength(8).maxLength(64),
  locale: vine.enum(['es', 'en']).optional(),
  isActive: vine.boolean().optional(),
})

export const updateCompanyUserValidator = vine.withMetaData<{ userId: number }>().create({
  fullName: vine.string().trim().minLength(2).maxLength(150).optional(),
  email: vine
    .string()
    .trim()
    .toLowerCase()
    .email()
    .maxLength(254)
    .unique({
      table: 'users',
      column: 'email',
      filter: (db, _value, field) => {
        db.whereNot('id', field.meta.userId)
      },
    })
    .optional(),
  password: vine.string().minLength(8).maxLength(64).optional(),
  locale: vine.enum(['es', 'en']).optional(),
  isActive: vine.boolean().optional(),
})
