import { useEffect, useRef, useState } from 'react'
import { Icons } from './icons'

export type DockAction = 'feed' | 'treat' | 'clean' | 'medicine' | 'lights' | 'train' | 'battle' | 'status'

interface Item {
  id: DockAction
  label: string
  /** Can be dragged from the dock onto the pet. */
  drag?: boolean
}

const ITEMS: Item[] = [
  { id: 'feed', label: 'Feed', drag: true },
  { id: 'treat', label: 'Treat', drag: true },
  { id: 'clean', label: 'Clean' },
  { id: 'medicine', label: 'Medicine', drag: true },
  { id: 'lights', label: 'Lights' },
  { id: 'train', label: 'Train' },
  { id: 'battle', label: 'Battle' },
  { id: 'status', label: 'Status' },
]

interface Props {
  onAction: (a: DockAction) => void
  lightsOn: boolean
  attention: Partial<Record<DockAction, boolean>>
  disabled?: boolean
  /** Actions not shown yet, such as Train and Battle before the child stage. */
  hidden?: DockAction[]
}

/**
 * Always-visible action dock. Tap a button, press keys 1 to 8, or drag food,
 * treats and medicine onto the scene.
 */
export function ActionDock({ onAction, lightsOn, attention, disabled, hidden = [] }: Props) {
  const items = ITEMS.filter((i) => !hidden.includes(i.id))
  const [ghost, setGhost] = useState<{ id: DockAction; x: number; y: number } | null>(null)
  const drag = useRef<{ id: DockAction; sx: number; sy: number; active: boolean } | null>(null)
  const justDragged = useRef(false)
  const onActionRef = useRef(onAction)
  const itemsRef = useRef(items)
  itemsRef.current = items
  onActionRef.current = onAction

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, [role="dialog"]')) return
      const n = Number(e.key)
      if (n >= 1 && n <= itemsRef.current.length) {
        e.preventDefault()
        onActionRef.current(itemsRef.current[n - 1].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [disabled])

  return (
    <>
      <nav className={`dock cols-${items.length > 6 ? 4 : 3}`} aria-label="Care actions">
        {items.map((item, i) => (
          <button
            key={item.id}
            type="button"
            className={`dock-btn${attention[item.id] ? ' attention' : ''}`}
            disabled={disabled}
            aria-keyshortcuts={String(i + 1)}
            onPointerDown={(e) => {
              if (!item.drag || e.button !== 0) return
              drag.current = { id: item.id, sx: e.clientX, sy: e.clientY, active: false }
              ;(e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const d = drag.current
              if (!d) return
              if (!d.active && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 12) d.active = true
              if (d.active) setGhost({ id: d.id, x: e.clientX, y: e.clientY })
            }}
            onPointerUp={(e) => {
              const d = drag.current
              drag.current = null
              setGhost(null)
              if (!d?.active) return
              justDragged.current = true
              const el = document.elementFromPoint(e.clientX, e.clientY)
              if (el?.closest('.scene')) onAction(d.id)
            }}
            onPointerCancel={() => {
              drag.current = null
              setGhost(null)
            }}
            onClick={() => {
              // A finished drag also fires click; only plain taps act here.
              if (justDragged.current) {
                justDragged.current = false
                return
              }
              onAction(item.id)
            }}
          >
            {Icons[item.id]}
            <span>{item.id === 'lights' ? (lightsOn ? 'Lights off' : 'Lights on') : item.label}</span>
          </button>
        ))}
      </nav>
      {ghost && (
        <div className="drag-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
          {Icons[ghost.id]}
        </div>
      )}
    </>
  )
}
