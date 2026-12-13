import type { Board } from '../types'
import List from './List'

export default function BoardView({ board }: { board: Board }) {
  return (
    <main className="board">
      {board.lists.map((list) => (
        <List key={list.id} list={list} />
      ))}
    </main>
  )
}
