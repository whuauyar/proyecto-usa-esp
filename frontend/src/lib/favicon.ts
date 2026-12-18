import { useEffect } from 'react'
import type { LogoBackground } from './types'

const SIZE = 64

const BG_COLOR: Record<LogoBackground, string | null> = {
  white: '#ffffff',
  transparent: null,
  dark: '#020617',
}

/**
 * Calcula dónde dibujar un logo de w×h dentro de un cuadrado de `size`
 * sin deformarlo (como object-fit: contain), centrado.
 */
export function containRect(w: number, h: number, size: number) {
  if (w <= 0 || h <= 0) return { x: 0, y: 0, width: size, height: size }
  const scale = Math.min(size / w, size / h)
  const width = Math.round(w * scale)
  const height = Math.round(h * scale)
  return { x: Math.round((size - width) / 2), y: Math.round((size - height) / 2), width, height }
}

function iconLink(): HTMLLinkElement {
  let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  return link
}

/** Dibuja el logo en un cuadrado (los logos apaisados no se deforman en la pestaña). */
function squareIcon(url: string, background: LogoBackground): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = SIZE
        canvas.height = SIZE
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('no canvas'))
        const bg = BG_COLOR[background]
        if (bg) {
          ctx.fillStyle = bg
          ctx.fillRect(0, 0, SIZE, SIZE)
        }
        const r = containRect(img.naturalWidth, img.naturalHeight, SIZE)
        ctx.drawImage(img, r.x, r.y, r.width, r.height)
        resolve(canvas.toDataURL('image/png'))
      } catch (err) {
        reject(err)
      }
    }
    img.onerror = () => reject(new Error('logo no cargó'))
    img.src = url
  })
}

/**
 * Pone el logo de la empresa como icono de la pestaña mientras el componente
 * está montado; al salir vuelve al icono por defecto de la app.
 */
export function useCompanyFavicon(logoUrl: string | null | undefined, background: LogoBackground = 'white') {
  useEffect(() => {
    if (!logoUrl) return
    const link = iconLink()
    const previous = { href: link.href, type: link.type }
    let cancelled = false
    squareIcon(logoUrl, background)
      .then((dataUrl) => {
        if (cancelled) return
        link.type = 'image/png'
        link.href = dataUrl
      })
      .catch(() => {
        // Si el logo no se puede pasar a canvas (otro dominio sin CORS), se usa tal cual.
        if (cancelled) return
        link.removeAttribute('type')
        link.href = logoUrl
      })
    return () => {
      cancelled = true
      link.href = previous.href
      if (previous.type) link.type = previous.type
      else link.removeAttribute('type')
    }
  }, [logoUrl, background])
}
