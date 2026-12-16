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

export const PRIORITY: Record<number, string> = { 1: '高', 2: '中', 3: '低' }
