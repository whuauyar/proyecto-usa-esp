import type { HttpContext } from '@adonisjs/core/http'
import ContactRequest from '#models/contact_request'
import { findForTenant, forTenant } from '#helpers/tenant'
import { contactStatusValidator } from '#validators/public'

export function contactJson(c: ContactRequest) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    message: c.message,
    interest: c.interest,
    subject: c.subject,
    notifiedAt: c.notifiedAt?.toISO() ?? null,
    notifyError: c.notifyError,
    source: c.source,
    locale: c.locale,
    status: c.status,
    createdAt: c.createdAt,
  }
}

/** Contactos (leads) de la página pública, solo de la empresa del usuario */
export default class ContactsController {
  async index(ctx: HttpContext) {
    const query = forTenant(ContactRequest.query(), ctx).orderBy('created_at', 'desc').limit(500)
    const status = ctx.request.input('status')
    if (status) query.where('status', status)
    const source = ctx.request.input('source')
    if (source === 'quote_form' || source === 'chat_widget') query.where('source', source)
    return { data: (await query).map(contactJson) }
  }

  async status(ctx: HttpContext) {
    const contact = await findForTenant(ContactRequest, ctx, ctx.params.id)
    const { status } = await ctx.request.validateUsing(contactStatusValidator)
    contact.status = status
    await contact.save()
    return { data: contactJson(contact) }
  }
}
