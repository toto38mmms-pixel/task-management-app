// バックエンドの dto(BoardResponse / CardResponse)に対応する型

export type Card = {
  id: number
  listId: number
  title: string
  description: string | null
  priority: number | null
  dueDate: string | null
  dueComplete: boolean
  position: number
}

export type BoardList = {
  id: number
  name: string
  position: number
  cards: Card[]
}

export type Board = {
  id: number
  name: string
  lists: BoardList[]
}
