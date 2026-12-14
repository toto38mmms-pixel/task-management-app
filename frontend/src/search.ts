import type { Board, Card } from './types'

/** ボードのリストの並びはそのままに、カードを検索結果だけに置き換える(結果の順序は保つ) */
export function boardWithCards(board: Board, cards: Card[]): Board {
  return {
    ...board,
    lists: board.lists.map((list) => ({
      ...list,
      cards: cards.filter((card) => card.listId === list.id),
    })),
  }
}

/** カードを、所属するリストの末尾に足したボードを返す */
export function boardWithAddedCard(board: Board, added: Card): Board {
  return {
    ...board,
    lists: board.lists.map((list) =>
      list.id === added.listId ? { ...list, cards: [...list.cards, added] } : list,
    ),
  }
}
