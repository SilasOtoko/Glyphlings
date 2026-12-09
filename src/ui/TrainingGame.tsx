import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormId } from '../game/types'
import { SpriteCanvas } from './SpriteCanvas'

const ROUNDS = 5
const ZONE = 0.22

interface Props {
  form: FormId
  onDone: (hits: number) => void
  onCancel: () => void
}

/** Timing mini-game: tap while the marker is inside the gold zone. 3 of 5 wins. */
export function TrainingGame({ form, onDone, onCancel }: Props) {
  const [round, setRound] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [zone, setZone] = useState(() => 0.2 + Math.random() * 0.56)
  const [flash, setFlash] = useState<'hit' | 'miss' | null>(null)
  const markerRef = useRef<HTMLDivElement>(null)
  const pos = useRef(0)
  const paused = useRef(false)

  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const speed = 0.9 + round * 0.15
    const loop = (now: number) => {
      if (!paused.current) {
        const t = ((now - start) / 1000) * speed
        pos.current = Math.abs(((t % 2) + 2) % 2 - 1)
        if (markerRef.current) markerRef.current.style.left = `${pos.current * 100}%`
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [round])

  const strike = useCallback(() => {
    if (paused.current || round >= ROUNDS) return
    const hit = Math.abs(pos.current - zone) <= ZONE / 2
    const next = [...results, hit]
    paused.current = true
    setFlash(hit ? 'hit' : 'miss')
    setResults(next)
    window.setTimeout(() => {
      setFlash(null)
      if (next.length >= ROUNDS) {
        onDone(next.filter(Boolean).length)
        return
      }
      paused.current = false
      setZone(0.2 + Math.random() * 0.56)
      setRound((r) => r + 1)
    }, 550)
  }, [onDone, results, round, zone])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        strike()
      } else if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [strike, onCancel])

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Training">
      <div className="panel training">
        <h2>Training</h2>
        <p className="muted">Tap when the marker is in the gold zone. 3 of 5 wins.</p>
        <div className={`train-sprite ${flash ?? ''}`}>
          <SpriteCanvas form={form} anim={flash === 'hit' ? 'happy' : flash === 'miss' ? 'refuse' : 'idle'} size={96} />
        </div>
        <div className="train-bar" aria-hidden="true">
          <div className="train-zone" style={{ left: `${(zone - ZONE / 2) * 100}%`, width: `${ZONE * 100}%` }} />
          <div className="train-marker" ref={markerRef} />
        </div>
        <div className="train-pips" aria-label={`${results.filter(Boolean).length} hits so far`}>
          {Array.from({ length: ROUNDS }, (_, i) => (
            <span key={i} className={`pip ${results[i] === undefined ? '' : results[i] ? 'on' : 'off'}`} />
          ))}
        </div>
        <button type="button" className="primary big" onClick={strike}>
          Strike!
        </button>
        <button type="button" className="link" onClick={onCancel}>
          Stop training
        </button>
      </div>
    </div>
  )
}
