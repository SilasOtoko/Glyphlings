import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FORMS } from '../game/constants'
import { petDay } from '../game/state'
import { sleepWindow, type AwaySummary } from '../game/step'
import type { FormId, PlayStyle, SaveFile } from '../game/types'
import { UNLOCKS, type UnlockId } from '../game/unlocks'
import { SpriteCanvas } from './SpriteCanvas'

function Dialog({ label, children, onClose }: { label: string; children: ReactNode; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="panel" ref={ref}>
        {children}
      </div>
    </div>
  )
}

export function hourLabel(h: number) {
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hh = h % 12 === 0 ? 12 : h % 12
  return `${hh} ${suffix}`
}

function minutesLabel(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h < 48) return m ? `${h} h ${m} min` : `${h} h`
  return `${Math.round(h / 24)} days`
}

export function WelcomeBack({ away, name, onClose }: { away: AwaySummary; name: string; onClose: () => void }) {
  const lines: string[] = []
  if (away.hatched) lines.push('Your egg hatched!')
  for (const f of away.evolvedTo) lines.push(`Evolved into ${FORMS[f as FormId]?.name ?? f}!`)
  if (away.hungry) lines.push(`Got hungry${away.hungry > 1 ? ` ${away.hungry} times` : ''}.`)
  if (away.tired) lines.push(`Ran low on Vigor${away.tired > 1 ? ` ${away.tired} times` : ''}.`)
  if (away.messes) lines.push(`Left ${away.messes} ${away.messes === 1 ? 'mess' : 'messes'}.`)
  if (away.sick) lines.push('Caught a bug and feels sick.')
  if (away.ended === 'oldAge') lines.push('Reached the end of a long, full life.')
  if (away.ended === 'ranAway') lines.push('Got fed up and ran off into the wild.')
  if (!lines.length) lines.push('Nothing much happened. It missed you.')
  return (
    <Dialog label="Welcome back" onClose={onClose}>
      <h2>Welcome back!</h2>
      <p className="muted">
        You were away {minutesLabel(away.awayMin)}.
        {away.capped && ` ${name} rested for most of it.`}
      </p>
      <ul className="summary">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <button type="button" className="primary" onClick={onClose}>
        Let's go
      </button>
    </Dialog>
  )
}

export function StatusCard({ save, onClose }: { save: SaveFile; onClose: () => void }) {
  const pet = save.pet
  const info = FORMS[pet.form]
  const w = sleepWindow(pet)
  const rows: [string, string][] = [
    ['Stage', pet.stage === 'egg' ? 'Egg' : pet.stage[0].toUpperCase() + pet.stage.slice(1)],
    ['Age', `Day ${petDay(pet)}`],
    ['Weight', `${pet.weight} g`],
    ['Health', pet.sick ? `Sick, needs ${pet.dosesNeeded} more ${pet.dosesNeeded === 1 ? 'dose' : 'doses'}` : 'Healthy'],
    ['Training this stage', String(pet.stageTrainings)],
    ['Battles', `${pet.battleWins} won of ${pet.battles}`],
    ['Sleeps', w ? `${hourLabel(w.bedtime)} to ${hourLabel(w.wake)}` : 'Not yet'],
    ['Generation', String(pet.generation)],
  ]
  return (
    <Dialog label={`${info.name} status`} onClose={onClose}>
      <div className="status-head">
        <SpriteCanvas form={pet.form} anim={pet.asleep ? 'sleep' : pet.sick ? 'sick' : 'happy'} size={72} />
        <div>
          <h2>{info.name}</h2>
          <p className="muted">{info.blurb}</p>
        </div>
      </div>
      <dl className="stats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="primary" onClick={onClose}>
        Close
      </button>
    </Dialog>
  )
}

export interface BattleShow {
  me: FormId
  foe: FormId
  won: boolean
  message: string
}

export function BattlePanel({ battle, onClose }: { battle: BattleShow; onClose: () => void }) {
  const [revealed, setRevealed] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setRevealed(true), 1200)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <Dialog label="Battle" onClose={revealed ? onClose : undefined}>
      <h2>{revealed ? (battle.won ? 'Victory!' : 'Defeat') : 'Battle!'}</h2>
      <div className="battle-row">
        <SpriteCanvas form={battle.me} anim={revealed ? (battle.won ? 'happy' : 'refuse') : 'walk'} size={88} />
        <span className="vs">VS</span>
        <SpriteCanvas form={battle.foe} anim={revealed ? (battle.won ? 'refuse' : 'happy') : 'walk'} size={88} flip />
      </div>
      <p role="status">{revealed ? battle.message : `A wild ${FORMS[battle.foe].name} appears...`}</p>
      <button type="button" className="primary" onClick={onClose} disabled={!revealed}>
        Done
      </button>
    </Dialog>
  )
}

export function EndingPanel({ save, onNewEgg }: { save: SaveFile; onNewEgg: () => void }) {
  const ending = [...save.events].reverse().find((e) => e.kind === 'ending' && e.pet === save.pet.id)
  const form = (ending?.data?.form as FormId) ?? 'blip'
  const name = FORMS[form].name
  const days = petDay({ ...save.pet })
  const oldAge = save.pet.ending === 'oldAge'
  return (
    <div className="ending" role="status">
      <SpriteCanvas form={form} anim={oldAge ? 'happy' : 'refuse'} size={72} />
      <h2>{oldAge ? `${name} waved goodbye` : `${name} ran away`}</h2>
      <p>
        {oldAge
          ? `After ${days} ${days === 1 ? 'day' : 'days'}, ${name} returned to the wild and left you a keepsake for your Field Journal.`
          : `${name} wandered off to find someone with more time for it. Your Field Journal noted what went wrong.`}
      </p>
      <button type="button" className="primary" onClick={onNewEgg}>
        Find a new egg
      </button>
    </div>
  )
}

/**
 * The Active/Casual choice is hidden while the early pacing is tuned; every new
 * save is Casual. Set SHOW_PLAY_STYLE to true to bring the choice back.
 */
const SHOW_PLAY_STYLE = false
const DEFAULT_STYLE: PlayStyle = 'casual'

export function NewSave({ onStart }: { onStart: (style: PlayStyle) => void }) {
  const [style, setStyle] = useState<PlayStyle>(DEFAULT_STYLE)
  const options: { id: PlayStyle; title: string; body: string }[] = [
    {
      id: 'active',
      title: 'Active',
      body: 'Time keeps running while you are away, just like the handhelds of old. Check in through the day, or your pet may get upset.',
    },
    {
      id: 'casual',
      title: 'Casual',
      body: 'Real time while the game is open. While you are away, at most 2 hours pass, and nothing bad can happen.',
    },
  ]
  return (
    <main className="new-save">
      <h1 className="logo">Glyphlings</h1>
      <SpriteCanvas form="egg" size={112} label="A Glyphling egg" />
      <p className="muted">Raise a tiny pixel spirit from a mysterious egg.</p>
      {SHOW_PLAY_STYLE && (
        <>
          <fieldset className="styles">
            <legend>Choose a play style for this save</legend>
            {options.map((o) => (
              <label key={o.id} className={`style-card${style === o.id ? ' selected' : ''}`}>
                <input type="radio" name="style" value={o.id} checked={style === o.id} onChange={() => setStyle(o.id)} />
                <span className="style-title">{o.title}</span>
                <span className="style-body">{o.body}</span>
              </label>
            ))}
          </fieldset>
          <p className="muted small">Every pet in this save follows the style you pick.</p>
        </>
      )}
      <button type="button" className="primary big" onClick={() => onStart(style)}>
        Take the egg
      </button>
    </main>
  )
}

export function InsightPanel({ save, onBuy, onClose }: { save: SaveFile; onBuy: (id: UnlockId) => void; onClose: () => void }) {
  return (
    <Dialog label="Insight" onClose={onClose}>
      <h2>Insight</h2>
      <p className="insight">
        <strong>{save.insight}</strong> Insight to spend
      </p>
      <p className="muted small">Earn Insight by hatching, evolving, discovering new forms and finishing goals.</p>
      <ul className="unlocks">
        {UNLOCKS.map((u) => {
          const owned = save.unlocks.includes(u.id)
          return (
            <li key={u.id} className={owned ? 'owned' : ''}>
              <div>
                <div className="unlock-name">{u.name}</div>
                <div className="muted small">{u.description}</div>
              </div>
              {owned ? (
                <span className="unlock-owned">Unlocked</span>
              ) : (
                <button type="button" className="unlock-buy" disabled={save.insight < u.cost} onClick={() => onBuy(u.id)}>
                  {u.cost} Insight
                </button>
              )}
            </li>
          )
        })}
        <li>
          <div>
            <div className="unlock-name">Field Journal</div>
            <div className="muted small">Already recording every meal, evolution and battle. Opens in a later update.</div>
          </div>
          <span className="unlock-owned muted">Soon</span>
        </li>
      </ul>
      <button type="button" className="primary" onClick={onClose}>
        Close
      </button>
    </Dialog>
  )
}
