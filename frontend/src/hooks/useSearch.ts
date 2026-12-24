import { useRef, useState } from 'react'
import { searchCards, type SearchCondition } from '../api'
import { boardWithOnly } from '../board'
import type { Board, Card } from '../types'

/** カードの検索と、検索中に表示するカードの管理 */
export function useSearch() {
  // null は「検索していない(全件表示)」
  const [results, setResults] = useState<Card[] | null>(null)
  const [failed, setFailed] = useState(false)
  // 検索中の表示で追加したカード。条件に一致しなくても、追加したことが分かるように表示する
  const [added, setAdded] = useState<Card[]>([])
  const searchController = useRef<AbortController | null>(null)

  // 前の検索を中止する(古い応答が後から届いて上書きしないように)
  const cancel = () => {
    searchController.current?.abort()
    setFailed(false)
  }

  const show = (cards: Card[] | null) => {
    setResults(cards)
    setAdded([])
  }

  const clear = () => {
    cancel()
    show(null)
  }

  const search = (condition: SearchCondition) => {
    if (Object.values(condition).every((value) => value.trim() === '')) {
      clear()
      return
    }
    cancel()
    const controller = new AbortController()
    searchController.current = controller
    searchCards(condition, controller.signal)
      .then((cards) => {
        if (!controller.signal.aborted) show(cards)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
  }

  const remember = (card: Card) => setAdded((current) => [...current, card])

  // 削除したカードを、検索結果の件数からも除く
  const forget = (cardIds: number[]) => {
    const others = (card: Card) => !cardIds.includes(card.id)
    setResults((current) => current && current.filter(others))
    setAdded((current) => current.filter(others))
  }

  const filter = (all: Board) => {
    if (results === null) return all
    // 内容はボードのものを使う(検索後の更新や移動も反映される)
    return boardWithOnly(all, new Set([...results, ...added].map((card) => card.id)))
  }

  return { results, failed, search, clear, remember, forget, filter }
}
