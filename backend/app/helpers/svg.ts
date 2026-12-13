/**
 * Comprobación de seguridad para logos SVG.
 *
 * Un SVG es XML y puede llevar JavaScript. En lugar de intentar limpiarlo
 * (propenso a errores), se rechaza cualquier SVG con construcciones activas.
 * Además, la API sirve los logos con CSP "sandbox" y nosniff (doble barrera).
 */
const DANGEROUS_PATTERNS = [
  /<script[\s>]/i,
  /\son[a-z]+\s*=/i, // onload=, onclick=...
  /javascript\s*:/i,
  /<foreignObject[\s>]/i,
  /<iframe[\s>]/i,
  /<embed[\s>]/i,
  /<object[\s>]/i,
  /<!ENTITY/i,
  /(?:xlink:)?href\s*=\s*["']\s*(?:https?:|data:text\/html)/i, // recursos externos
]

export function isSafeSvg(content: string): boolean {
  if (!/<svg[\s>]/i.test(content)) return false
  return !DANGEROUS_PATTERNS.some((pattern) => pattern.test(content))
}
