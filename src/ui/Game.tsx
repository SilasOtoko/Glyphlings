import { useCallback, useEffect, useState } from 'react'
import { cannotStart } from '../game/actions'
import { GOALS } from '../game/goals'
import { FORMS, MAX_METER } from '../game/constants'
import { growthSecondsLeft, petDay, rewardSecondsLeft } from '../game/state'
import { hasUnlock } from '../game/unlocks'
import { sleepWindow } from '../game/step'
import type { Action, ActionResult, FormId, SaveFile } from '../game/types'
import { ActionDock, type DockAction } from './ActionDock'
import { Icons } from './icons'
import { BattlePanel, EndingPanel, hourLabel, InsightPanel, StatusCard, WelcomeBack, type BattleShow } from './Panels'
import { Scene, type Reaction } from './Scene'
import { TrainingGame } from './TrainingGame'
import type { AwaySummary } from '../game/step'

interface Props {
  save: SaveFile
  away: AwaySummary | null
  clearAway: () => void
  dispatch: (a: Action) => ActionResult | null
  dev: boolean
  setDevSpeed: (n: number) => void
  deleteSave: () => void
}

function Meter({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={MAX_METER} aria-valuenow={value}>
      <div className="meter-label">{label}</div>
      <div className="pips">
        {Array.from({ length: MAX_METER }, (_, i) => (
          <span key={i} className="pip" style={{ background: i < value ? color : undefined }} />
        ))}
      </div>
    </div>
  )
}

function stageLabel(save: SaveFile) {
  const pet = save.pet
  if (pet.stage === 'egg') return 'Egg · hatching soon'
  if (pet.stage === 'gone') return 'Farewell'
  const stage = pet.stage[0].toUpperCase() + pet.stage.slice(1)
  return `${stage} · Day ${petDay(pet)} · ${pet.weight} g`
}

function durationLabel(sec: number) {
  if (sec < 3600) return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
  const h = Math.floor(sec / 3600)
  if (h < 24) return `${h} h ${Math.floor((sec % 3600) / 60)} min`
  return `${Math.floor(h / 24)} d ${h % 24} h`
}

function sleepLabel(save: SaveFile) {
  const w = sleepWindow(save.pet)
  // A Blip grows up long before bedtime, so it shows no sleep time.
  if (!w || save.pet.stage === 'baby') return null
  return save.pet.asleep ? `Wakes ${hourLabel(w.wake)}` : `Bedtime ${hourLabel(w.bedtime)}`
}

export function Game({ save, away, clearAway, dispatch, dev, setDevSpeed, deleteSave }: Props) {
  const pet = save.pet
  const name = pet.stage === 'gone' ? 'Glyphlings' : FORMS[pet.form].name
  const [message, setMessage] = useState('')
  const [reaction, setReaction] = useState<Reaction | null>(null)
  const [panel, setPanel] = useState<'status' | 'journal' | 'train' | null>(null)
  const [battle, setBattle] = useState<BattleShow | null>(null)

  const show = useCallback((result: ActionResult | null) => {
    if (!result) return
    setMessage(result.message)
    if (result.reaction !== 'none') {
      setReaction({ anim: result.reaction === 'eat' ? 'eat' : result.reaction, eating: result.reaction === 'eat', key: Date.now() })
    }
  }, [])

  const run = useCallback(
    (a: DockAction) => {
      switch (a) {
        case 'status':
          setPanel('status')
          return
        case 'train': {
          if (pet.stage !== 'child' && pet.stage !== 'adult') return
          const why = cannotStart(save, 'train')
          if (why) return setMessage(why)
          setPanel('train')
          return
        }
        case 'battle': {
          if (pet.stage !== 'child' && pet.stage !== 'adult') return
          const why = cannotStart(save, 'battle')
          if (why) return setMessage(why)
          const me = save.pet.form
          const result = dispatch({ type: 'battle' })
          if (!result) return
          show(result)
          const ev = result.save.events.at(-1)
          if (ev?.kind === 'battle') setBattle({ me, foe: ev.data?.opponent as FormId, won: !!ev.data?.won, message: result.message })
          return
        }
        default:
          show(dispatch({ type: a }))
      }
    },
    [dispatch, save, show],
  )

  // Greet changes the player didn't cause, such as hatching or evolving.
  const [lastForm, setLastForm] = useState(pet.form)
  useEffect(() => {
    if (pet.form === lastForm) return
    setLastForm(pet.form)
    if (pet.stage === 'baby' && lastForm === 'egg') setMessage(`The egg cracked open. Say hello to ${FORMS[pet.form].name}!`)
    else if (pet.stage === 'child') setMessage(`Whoa! It evolved into ${FORMS[pet.form].name}! Train and Battle are now open.`)
    else if (pet.stage !== 'egg' && pet.stage !== 'gone') setMessage(`Whoa! It evolved into ${FORMS[pet.form].name}!`)
    setReaction({ anim: 'happy', eating: false, key: Date.now() })
  }, [pet.form, pet.stage, lastForm])

  const rewardLeft = hasUnlock(save, 'rewardTimer') ? rewardSecondsLeft(save) : 0
  const growLeft = hasUnlock(save, 'growthTimer') ? growthSecondsLeft(save) : null
  const attention: Partial<Record<DockAction, boolean>> = {
    feed: !!pet.calls.hunger,
    treat: !!pet.calls.vigor || (rewardLeft > 0 && !pet.refusingTreats),
    clean: pet.messes > 0,
    medicine: pet.sick,
    lights: !!pet.calls.lights,
  }
  const sleep = sleepLabel(save)
  const openGoals = GOALS.filter((g) => !save.goalsDone.includes(g.id)).slice(0, 2)

  return (
    <main className="game">
      <header className="top">
        <div>
          <h1>{name}</h1>
          <div className="sub">
            {stageLabel(save)}
            {growLeft !== null && (
              <span className="sleep-chip">
                {pet.stage === 'egg' ? 'Hatches' : 'Grows'} in {durationLabel(growLeft)}
              </span>
            )}
            {sleep && <span className="sleep-chip">{sleep}</span>}
          </div>
        </div>
        <button type="button" className="icon-btn" aria-label={`Insight: ${save.insight}`} onClick={() => setPanel('journal')}>
          {Icons.journal}
        </button>
      </header>

      <section className="meters" aria-label="Meters">
        <Meter label="Fullness" value={pet.fullness} color="#FF7A6B" />
        <Meter label="Vigor" value={pet.vigor} color="#FFC94D" />
        <Meter label="Grit" value={pet.grit} color="#7FD4C1" />
      </section>

      <section className="stage">
        <Scene
          save={save}
          reaction={reaction}
          onPetTap={() => (pet.stage === 'gone' ? undefined : setPanel('status'))}
          onLampTap={() => run('lights')}
          onSweep={() => run('clean')}
        />
        {rewardLeft > 0 && pet.stage !== 'gone' && (
          <div className="reward-chip">
            Reward treat ready · {Math.floor(rewardLeft / 60)}:{String(rewardLeft % 60).padStart(2, '0')}
          </div>
        )}
        {pet.stage === 'gone' && <EndingPanel save={save} onNewEgg={() => show(dispatch({ type: 'newEgg' }))} />}
      </section>

      <div className="message" role="status" aria-live="polite">
        {message}
      </div>

      {openGoals.length > 0 && pet.stage !== 'egg' && pet.stage !== 'gone' && (
        <section className="goals" aria-label="Goals">
          <div className="goals-title">Goals</div>
          <ul>
            {openGoals.map((g) => (
              <li key={g.id}>
                {g.label} <span className="muted">+{g.insight} Insight</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ActionDock
        onAction={run}
        lightsOn={pet.lightsOn}
        attention={attention}
        disabled={!!panel || !!battle || !!away}
        hidden={pet.stage === 'child' || pet.stage === 'adult' ? [] : ['train', 'battle']}
      />

      {dev && (
        <details className="dev">
          <summary>Dev tools</summary>
          <div className="dev-row">
            Speed:
            {[1, 60, 600].map((n) => (
              <button key={n} type="button" className={save.settings.devSpeed === n ? 'on' : ''} onClick={() => setDevSpeed(n)}>
                {n}×
              </button>
            ))}
          </div>
          <div className="dev-row small">
            {save.playStyle} · mistakes {pet.careMistakes} (stage {pet.stageMistakes}) · insight {save.insight} · events {save.events.length} ·{' '}
            {new Date(save.clock).toLocaleString()}
          </div>
          <button type="button" onClick={deleteSave}>
            Delete save
          </button>
        </details>
      )}

      {panel === 'status' && <StatusCard save={save} onClose={() => setPanel(null)} />}
      {panel === 'journal' && (
        <InsightPanel save={save} onBuy={(id) => show(dispatch({ type: 'unlock', id }))} onClose={() => setPanel(null)} />
      )}
      {panel === 'train' && (
        <TrainingGame
          form={pet.form}
          onCancel={() => setPanel(null)}
          onDone={(hits) => {
            setPanel(null)
            show(dispatch({ type: 'train', hits }))
          }}
        />
      )}
      {battle && <BattlePanel battle={battle} onClose={() => setBattle(null)} />}
      {away && !panel && <WelcomeBack away={away} name={name} onClose={clearAway} />}
    </main>
  )
}
