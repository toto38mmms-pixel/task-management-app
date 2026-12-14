import type { Board } from '../types'
import List from './List'

type Props = {
  board: Board
  onAddCard: (listId: number, title: string) => Promise<void>
}

export default function BoardView({ board, onAddCard }: Props) {
  return (
    <main className="board">
      {board.lists.map((list) => (
        <List key={list.id} list={list} onAddCard={onAddCard} />
      ))}
    </main>
  )
}
