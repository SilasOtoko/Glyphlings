import { addInsight, log, type Ctx } from './state'
import type { GameEvent } from './types'

/** First-session goals: each gives a little Insight the first time it is done in a save. */
export interface Goal {
  id: string
  label: string
  insight: number
  done: (events: GameEvent[]) => boolean
}

const count = (events: GameEvent[], pred: (e: GameEvent) => boolean) => events.filter(pred).length

export const GOALS: Goal[] = [
  { id: 'feed', label: 'Feed a meal', insight: 5, done: (ev) => ev.some((e) => e.kind === 'feed') },
  { id: 'clean', label: 'Clean up a mess', insight: 5, done: (ev) => ev.some((e) => e.kind === 'clean') },
  { id: 'train3', label: 'Train 3 times', insight: 5, done: (ev) => count(ev, (e) => e.kind === 'train') >= 3 },
  { id: 'reward', label: 'Give a reward treat after training', insight: 5, done: (ev) => ev.some((e) => e.kind === 'treat' && e.data?.reward === true) },
  { id: 'win', label: 'Win a battle', insight: 5, done: (ev) => ev.some((e) => e.kind === 'battle' && e.data?.won === true) },
]

/** Marks newly finished goals and awards their Insight. Returns the goals just finished. */
export function checkGoals(ctx: Ctx): Goal[] {
  const save = ctx.save
  const finished: Goal[] = []
  for (const goal of GOALS) {
    if (save.goalsDone.includes(goal.id) || !goal.done(save.events)) continue
    save.goalsDone.push(goal.id)
    log(ctx, 'goal', { id: goal.id })
    addInsight(ctx, goal.insight, `goal: ${goal.label}`)
    finished.push(goal)
  }
  return finished
}
