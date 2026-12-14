import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

export type MenuItem = { key: string; label: string; onClick: () => void; danger?: boolean; hidden?: boolean; divider?: boolean }

/**
 * Menú ⋮ de una fila. Se dibuja en un portal con posición fija para que la tabla
 * (con scroll horizontal) no lo recorte.
 */
export default function ActionsMenu({ items, label }: { items: MenuItem[]; label?: string }) {
  const { t } = useTranslation()
  const button = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ top: number; right: number; up: boolean } | null>(null)

  useEffect(() => {
    if (!pos) return
    const close = () => setPos(null)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [pos])

  function toggle(e: React.MouseEvent) {
    e.stopPropagation()
    if (pos) return setPos(null)
    const r = button.current!.getBoundingClientRect()
    const up = r.bottom + 320 > window.innerHeight
    setPos({ top: up ? r.top : r.bottom + 4, right: window.innerWidth - r.right, up })
  }

  const visible = items.filter((i) => !i.hidden)
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={Boolean(pos)}
        aria-label={label ?? t('estimates.menu')}
        onClick={toggle}
        className="rounded-md px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      >
        ⋮
      </button>
      {pos &&
        createPortal(
          <div className="fixed inset-0 z-50" onClick={() => setPos(null)}>
            <div
              role="menu"
              onClick={(e) => e.stopPropagation()}
              style={{ top: pos.top, right: pos.right, transform: pos.up ? 'translateY(-100%) translateY(-4px)' : undefined }}
              className="fixed min-w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-xl"
            >
              {visible.map((i) => (
                <div key={i.key}>
                  {i.divider && <div className="my-1 border-t border-slate-100" />}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPos(null)
                      i.onClick()
                    }}
                    className={`block w-full px-4 py-2 text-left hover:bg-slate-50 ${i.danger ? 'text-red-600' : 'text-slate-700'}`}
                  >
                    {i.label}
                  </button>
                </div>
              ))}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
