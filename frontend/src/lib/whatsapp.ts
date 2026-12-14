/** Link wa.me: solo dígitos; un número de 10 dígitos se trata como EE. UU. (+1) */
export function waLink(phone: string, text?: string) {
  let digits = phone.replace(/\D/g, '')
  if (digits.length === 10) digits = `1${digits}`
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

/** URL pública de la página de una empresa */
export const publicPageUrl = (slug: string) => `${window.location.origin}/c/${slug}`
