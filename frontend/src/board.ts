import type { Board, Card } from './types'

/** カードがどのリストの上から何番目にあるか(0始まり)。なければ null */
export function locateCard(board: Board, cardId: number) {
  for (const list of board.lists) {
    const index = list.cards.findIndex((card) => card.id === cardId)
    if (index >= 0) return { listId: list.id, index, card: list.cards[index] }
  }
  return null
}

/** ボードのリストとカードの並びはそのままに、指定の ID のカードだけを残す(検索結果の表示) */
export function boardWithOnly(board: Board, cardIds: Set<number>): Board {
  return {
    ...board,
    lists: board.lists.map((list) => ({ ...list, cards: list.cards.filter((card) => cardIds.has(card.id)) })),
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

/** カードを指定のリストの position 番目(移動するカードを除いて数える)へ移したボードを返す */
export function boardWithMovedCard(board: Board, cardId: number, listId: number, position: number): Board {
  const found = locateCard(board, cardId)
  if (found === null) return board
  return {
    ...board,
    lists: board.lists.map((list) => {
      if (list.id !== listId && list.id !== found.listId) return list
      const cards = list.cards.filter((card) => card.id !== cardId)
      if (list.id === listId) cards.splice(position, 0, { ...found.card, listId })
      return { ...list, cards: cards.map((card, index) => ({ ...card, position: index })) }
    }),
  }
}
