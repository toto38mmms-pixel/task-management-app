import { useEffect, useRef, useState } from 'react'
import { createCard, fetchBoard, searchCards, type SearchCondition } from './api'
import BoardView from './components/Board'
import SearchForm from './components/SearchForm'
import { boardWithAddedCard, boardWithCards } from './search'
import type { Board, Card } from './types'

export default function App() {
  const [board, setBoard] = useState<Board | null>(null)
  const [failed, setFailed] = useState(false)
  // null は「検索していない(全件表示)」
  const [results, setResults] = useState<Card[] | null>(null)
  const [searchFailed, setSearchFailed] = useState(false)
  // 検索中の表示で追加したカード。条件に一致しなくても、追加したことが分かるように表示する
  const [added, setAdded] = useState<Card[]>([])
  const searchController = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchBoard(controller.signal)
      .then(setBoard)
      .catch(() => {
        // 画面を閉じたことによる中止はエラーにしない
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [])

  // 前の検索を中止する(古い応答が後から届いて上書きしないように)
  const cancelSearch = () => {
    searchController.current?.abort()
    setSearchFailed(false)
  }

  const showResults = (cards: Card[] | null) => {
    setResults(cards)
    setAdded([])
  }

  const clear = () => {
    cancelSearch()
    showResults(null)
  }

  // 保存に成功してから画面に足す(失敗したときに画面と DB がずれないように)
  const addCard = async (listId: number, title: string) => {
    const card = await createCard(listId, title)
    setBoard((current) => current && boardWithAddedCard(current, card))
    setAdded((current) => [...current, card])
  }

  const search = (condition: SearchCondition) => {
    if (Object.values(condition).every((value) => value.trim() === '')) {
      clear()
      return
    }
    cancelSearch()
    const controller = new AbortController()
    searchController.current = controller
    searchCards(condition, controller.signal)
      .then((cards) => {
        if (!controller.signal.aborted) showResults(cards)
      })
      .catch(() => {
        if (!controller.signal.aborted) setSearchFailed(true)
      })
  }

  const shownBoard = (all: Board) => {
    if (results === null) return all
    const notInResults = added.filter((card) => results.every((result) => result.id !== card.id))
    return boardWithCards(all, [...results, ...notInResults])
  }

  return (
    <>
      <header className="app-header">📋 My Task Board</header>
      {failed ? (
        <p className="message error" role="alert">
          ボードの取得に失敗しました。サーバーが起動しているか確認して、再読み込みしてください。
        </p>
      ) : board === null ? (
        <p className="message">読み込み中...</p>
      ) : (
        <>
          <SearchForm lists={board.lists} onSearch={search} onClear={clear} />
          {searchFailed ? (
            <p className="message error" role="alert">
              検索に失敗しました。表示は前の状態のままです。
            </p>
          ) : (
            results !== null && (
              <p className="message" role="status">
                {results.length === 0 ? '一致するカードはありません' : `検索結果: ${results.length}件`}
              </p>
            )
          )}
          <BoardView board={shownBoard(board)} onAddCard={addCard} />
        </>
      )}
    </>
  )
}
