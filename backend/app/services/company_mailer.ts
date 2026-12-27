import { lookup } from 'node:dns/promises'
import { BlockList, isIPv6 } from 'node:net'
import app from '@adonisjs/core/services/app'
import emitter from '@adonisjs/core/services/emitter'
import mail from '@adonisjs/mail/services/main'
import { Mailer, type BaseMail } from '@adonisjs/mail'
import { SMTPTransport } from '@adonisjs/mail/transports/smtp'
import nodemailer from 'nodemailer'
import env from '#start/env'
import { defaultFromAddress, detectMailer } from '#config/mail'
import AppError from '#exceptions/app_error'
import { smtpOptions } from '#mails/smtp_options'
import Company from '#models/company'
import CompanyMailSetting from '#models/company_mail_setting'
import type User from '#models/user'

/**
 * Correo de cada empresa.
 *
 * - Documentos (invoices, contratos, recibos): siempre con la cuenta de la empresa. Sin ella no se
 *   envían: saldrían desde el correo de otra.
 * - Avisos de contacto: con la cuenta de la empresa o, si no tiene, la de la plataforma (el aviso
 *   lo recibe la propia empresa).
 * - Contraseñas temporales: igual que los documentos, con la cuenta de la empresa del usuario.
 *   Solo los superadmins, que no tienen empresa, usan la de la plataforma (config/mail.ts).
 */
export interface SmtpAccount {
  host: string
  port: number
  username: string
  password: string
}

export const findMailSettings = (companyId: number) =>
  CompanyMailSetting.findBy('company_id', companyId)

/** En desarrollo (file/log) no sale ningún correo real: se puede "enviar" sin configurar nada */
const isSimulated = () => ['file', 'log'].includes(detectMailer())

export async function companyMailAvailability(companyId: number) {
  const settings = await findMailSettings(companyId)
  return { canSend: settings ? settings.password !== null : isSimulated() }
}

const internal = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
] as const)
  internal.addSubnet(net, prefix, 'ipv4')
internal.addAddress('::', 'ipv6')
internal.addAddress('::1', 'ipv6')
internal.addSubnet('fc00::', 7, 'ipv6')
internal.addSubnet('fe80::', 10, 'ipv6')

export const isInternalAddress = (ip: string) => internal.check(ip, isIPv6(ip) ? 'ipv6' : 'ipv4')

/** El servidor lo escribe el admin de la empresa: no debe servir para llegar a la red interna */
async function assertPublicHost(host: string) {
  if (!app.inProduction) return
  const addresses = await lookup(host, { all: true })
  if (addresses.some(({ address }) => isInternalAddress(address)))
    throw new AppError('E_SMTP_HOST_NOT_ALLOWED', 422)
}

const transportOptions = (account: SmtpAccount) =>
  smtpOptions({
    SMTP_HOST: account.host,
    SMTP_PORT: account.port,
    SMTP_USER: account.username,
    SMTP_PASSWORD: account.password,
    SMTP_HELO_NAME: env.get('SMTP_HELO_NAME') ?? process.env.RAILWAY_PUBLIC_DOMAIN,
  })

/** Se conecta e inicia sesión sin enviar nada; lanza el error real del servidor */
export async function verifyAccount(account: SmtpAccount) {
  await assertPublicHost(account.host)
  const transport = nodemailer.createTransport(transportOptions(account))
  try {
    await transport.verify()
  } finally {
    transport.close()
  }
}

export interface CompanyMailer {
  from: { address: string; name: string } | null
  send: (message: BaseMail) => Promise<unknown>
}

/** Cuenta con la que envía la empresa; null si no tiene o si falta su contraseña */
export async function ownMailer(company: Company): Promise<CompanyMailer | null> {
  const settings = await findMailSettings(company.id)
  const password = settings?.password
  if (!settings || password === null || password === undefined) return null
  const { host, port, username, fromAddress } = settings
  const from = { address: fromAddress, name: settings.fromName || company.name }
  const mailer = new Mailer(
    'company',
    new SMTPTransport(transportOptions({ host, port, username, password })),
    emitter as any,
    { from }
  )
  return {
    from,
    send: async (message) => {
      await assertPublicHost(host)
      return mailer.send(message)
    },
  }
}

/** Cuenta de la plataforma, con el nombre de la empresa como remitente */
export function platformMailer(company: Company): CompanyMailer {
  const address = defaultFromAddress()
  return {
    from: address ? { address, name: company.name } : null,
    send: (message) => mail.send(message),
  }
}

export async function documentMailer(company: Company): Promise<CompanyMailer> {
  const own = await ownMailer(company)
  if (own) return own
  if ((await companyMailAvailability(company.id)).canSend) return platformMailer(company)
  throw new AppError('E_MAIL_NOT_CONFIGURED', 409)
}

/** Correos de la cuenta de un usuario (contraseña temporal) */
export async function sendAccountMail(user: User, message: BaseMail) {
  if (!user.companyId) return mail.send(message)
  return (await documentMailer(await Company.findOrFail(user.companyId))).send(message)
}

/** Para avisar antes de crear o cambiar nada, no después */
export async function assertCanSendMail(companyId: number | null) {
  if (companyId !== null && !(await companyMailAvailability(companyId)).canSend)
    throw new AppError('E_MAIL_NOT_CONFIGURED', 409)
}
