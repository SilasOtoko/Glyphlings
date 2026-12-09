import { Game } from './ui/Game'
import { NewSave } from './ui/Panels'
import { useGame } from './ui/useGame'

const dev = new URLSearchParams(location.search).has('dev')

export default function App() {
  const game = useGame()
  if (!game.save) return <NewSave onStart={game.startSave} />
  return (
    <Game
      save={game.save}
      away={game.away}
      clearAway={game.clearAway}
      dispatch={game.dispatch}
      dev={dev}
      setDevSpeed={game.setDevSpeed}
      deleteSave={game.deleteSave}
    />
  )
}
