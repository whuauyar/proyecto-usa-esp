import vine from '@vinejs/vine'

export const LOGO_EXTENSIONS = ['png', 'jpg', 'jpeg', 'svg', 'webp']

export const logoValidator = vine.create({
  logo: vine.file({ size: '2mb', extnames: LOGO_EXTENSIONS }),
})
