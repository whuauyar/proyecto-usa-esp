import pdfmake from 'pdfmake'
import drive from '@adonisjs/drive/services/main'
import type Company from '#models/company'

// Fuentes estándar de PDF (Helvetica), sin archivos. Se registran aquí porque todos
// los PDF importan esta cabecera.
pdfmake.setFonts({
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
})
// Nunca se descarga nada de internet al generar un PDF
pdfmake.setUrlAccessPolicy(() => false)

/**
 * Interlineado de todos los PDF. Con 1 las líneas de Helvetica salen encimadas:
 * la altura que declara la fuente es menor que la de sus letras.
 */
export const PDF_LINE_HEIGHT = 1.25

/** Márgenes laterales de todos los PDF: la cabecera ocupa siempre el mismo ancho */
export const PDF_SIDE_MARGIN = 40
const LETTER_WIDTH = 612
const CONTENT_WIDTH = LETTER_WIDTH - PDF_SIDE_MARGIN * 2

const LABELS = {
  en: { phone: 'Phone:', email: 'E-mail:' },
  es: { phone: 'Teléfono:', email: 'Correo:' },
} as const

async function logoNode(company: Company) {
  if (!company.logoPath) return null
  const ext = company.logoPath.split('.').pop()!.toLowerCase()
  try {
    const bytes = Buffer.from(await drive.use().getBytes(company.logoPath))
    if (ext === 'svg') return { svg: bytes.toString('utf8'), fit: [90, 70] }
    if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') {
      const mime = ext === 'png' ? 'image/png' : 'image/jpeg'
      return { image: `data:${mime};base64,${bytes.toString('base64')}`, fit: [90, 70] }
    }
  } catch {
    // archivo no disponible: el PDF sale sin logo
  }
  return null // pdfmake no soporta WEBP
}

/**
 * Cabecera común de todos los impresos (invoice, contrato, pre-contrato y recibo):
 * logo, nombre con dirección y licencia, contacto a la derecha y línea de la marca.
 * Fija su tamaño de letra e interlineado para verse igual en cualquier documento.
 */
export async function companyHeader(company: Company, locale: 'es' | 'en'): Promise<any[]> {
  const t = LABELS[locale]
  const brand = company.primaryColor || '#1F5C99'
  const logo = await logoNode(company)

  const companyLines = [
    { text: company.legalName || company.name, fontSize: 15, bold: true, color: brand, margin: [0, 0, 0, 2] },
    company.address ? { text: company.address } : null,
    company.licenseInfo ? { text: company.licenseInfo, italics: true, fontSize: 8 } : null,
  ].filter(Boolean)
  const contactRows = [
    company.phone ? [{ text: t.phone, bold: true }, company.phone] : null,
    company.email ? [{ text: t.email, bold: true }, company.email] : null,
  ].filter(Boolean)

  return [
    {
      fontSize: 9,
      lineHeight: PDF_LINE_HEIGHT,
      columns: [
        ...(logo ? [{ ...logo, width: 100 }] : []),
        { stack: companyLines, width: '*' },
        ...(contactRows.length
          ? [{ width: 'auto', table: { body: contactRows }, layout: 'noBorders' }]
          : []),
      ],
      columnGap: 12,
    },
    {
      canvas: [
        { type: 'line', x1: 0, y1: 6, x2: CONTENT_WIDTH, y2: 6, lineWidth: 2, lineColor: brand },
      ],
      margin: [0, 4, 0, 8],
    },
  ]
}
