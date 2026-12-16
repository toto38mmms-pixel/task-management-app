import { useEffect, useRef, useState } from 'react'
import {
  createCard,
  createList,
  deleteCard,
  deleteList,
  fetchBoard,
  moveCard,
  renameList,
  searchCards,
  updateCard,
  type NewCard,
  type SearchCondition,
} from './api'
import { boardWithAddedCard, boardWithMovedCard, boardWithOnly, locateCard } from './board'
import BoardView from './components/Board'
import DeleteCardDialog from './components/DeleteCardDialog'
import EditCard, { type CardChanges } from './components/EditCard'
import SearchForm from './components/SearchForm'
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
  // クリックして開いているカード
  const [editingId, setEditingId] = useState<number | null>(null)
  // ゴミ箱アイコンを押して、削除を確認しているカード
  const [trashId, setTrashId] = useState<number | null>(null)
  // ドラッグで移動した内容を保存している間
  const [moving, setMoving] = useState(false)
  const [moveError, setMoveError] = useState<string | null>(null)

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

  // 保存に失敗しても、DB には保存されていることがある(応答だけ届かなかった場合)ので、ボードを取り直して合わせる。
  // 取り直せなければ画面はそのままにして null を返す
  const reloadBoard = async () => {
    const latest = await fetchBoard().catch(() => null)
    if (latest !== null) setBoard(latest)
    return latest
  }

  // 保存に成功してから画面に足す(失敗したときに画面と DB がずれないように)
  const addCard = async (input: NewCard) => {
    let card: Card
    try {
      card = await createCard(input)
    } catch (e) {
      await reloadBoard()
      throw e
    }
    setBoard((current) => current && boardWithAddedCard(current, card))
    setAdded((current) => [...current, card])
  }

  // 先に画面を動かし、保存に失敗したら DB の並びに合わせる(取り直せなければ元の位置に戻す)
  const moveByDrag = async (cardId: number, listId: number, position: number) => {
    const from = board && locateCard(board, cardId)
    if (!from) return
    setMoveError(null)
    setMoving(true)
    setBoard((current) => current && boardWithMovedCard(current, cardId, listId, position))
    try {
      // DB に保存された並びを、そのまま画面に反映する
      setBoard(await moveCard(cardId, listId, position))
    } catch (e) {
      if ((await reloadBoard()) === null) {
        setBoard((current) => current && boardWithMovedCard(current, cardId, from.listId, from.index))
      }
      setMoveError((e as Error).message)
    } finally {
      setMoving(false)
    }
  }

  // 更新モーダルの保存。まとめて保存できてから画面に反映する(失敗したら DB の内容に合わせ、入力は残す)
  const saveCard = async (cardId: number, changes: CardChanges) => {
    const before = board && locateCard(board, cardId)
    if (!before) return
    setMoveError(null)
    const { listId, title, description, priority, dueDate } = changes
    const moved = listId !== before.listId
    const { card } = before
    if (
      moved ||
      title !== card.title ||
      description !== card.description ||
      priority !== card.priority ||
      dueDate !== card.dueDate
    ) {
      try {
        setBoard(await updateCard(cardId, { title, description, priority, dueDate, ...(moved && { listId }) }))
      } catch (e) {
        const latest = await reloadBoard()
        if (latest === null || locateCard(latest, cardId) !== null) throw e
        // カードがもう DB にないので、モーダルを閉じて理由をボードの上に出す
        setMoveError((e as Error).message)
      }
    }
    setEditingId(null)
  }

  // 削除に成功してから画面から消す
  const removeCard = async (cardId: number) => {
    setMoveError(null)
    let next: Board
    try {
      next = await deleteCard(cardId)
    } catch (e) {
      // すでに DB にない場合(別のタブで削除、削除後の応答が届かなかった)は、最新のボードに合わせる
      const latest = await fetchBoard().catch(() => null)
      if (latest === null || locateCard(latest, cardId) !== null) throw e
      next = latest
    }
    setBoard(next)
    forgetCards([cardId])
    setEditingId(null)
    setTrashId(null)
  }

  // 削除したカードを、検索結果の件数からも除く
  const forgetCards = (cardIds: number[]) => {
    const others = (card: Card) => !cardIds.includes(card.id)
    setResults((current) => current && current.filter(others))
    setAdded((current) => current.filter(others))
  }

  const addList = async (name: string) => {
    setMoveError(null)
    try {
      setBoard(await createList(name))
    } catch (e) {
      await reloadBoard()
      throw e
    }
  }

  const changeListName = async (listId: number, name: string) => {
    setMoveError(null)
    try {
      setBoard(await renameList(listId, name))
    } catch (e) {
      const latest = await reloadBoard()
      if (latest === null || latest.lists.some((list) => list.id === listId)) throw e
      // リストがもう DB にないので、理由をボードの上に出す
      setMoveError((e as Error).message)
    }
  }

  const removeList = async (listId: number) => {
    setMoveError(null)
    const cardIds = board?.lists.find((list) => list.id === listId)?.cards.map((card) => card.id) ?? []
    let next: Board
    try {
      next = await deleteList(listId)
    } catch (e) {
      const latest = await reloadBoard()
      if (latest === null || latest.lists.some((list) => list.id === listId)) throw e
      next = latest
    }
    setBoard(next)
    forgetCards(cardIds)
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

  const trashed = board && trashId !== null ? locateCard(board, trashId)?.card : undefined

  const shownBoard = (all: Board) => {
    if (results === null) return all
    // 内容はボードのものを使う(検索後の更新や移動も反映される)
    return boardWithOnly(all, new Set([...results, ...added].map((card) => card.id)))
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
          {results !== null && <p className="message hint">検索中はドラッグで移動できません。</p>}
          {moveError !== null && (
            <p className="message error" role="alert">
              {moveError}
            </p>
          )}
          <BoardView
            board={shownBoard(board)}
            // 削除の確認には、検索で隠れているカードも数える
            cardCounts={new Map(board.lists.map((list) => [list.id, list.cards.length]))}
            onAddList={addList}
            onRenameList={changeListName}
            onDeleteList={removeList}
            // 検索中は一部のカードしか見えないので、順番を決められない
            dragDisabled={results !== null || moving}
            onAddCard={addCard}
            onOpenCard={setEditingId}
            onDeleteCard={(cardId) => {
              setMoveError(null)
              setTrashId(cardId)
            }}
            onMoveCard={moveByDrag}
          />
          {editingId !== null && (
            <EditCard
              board={board}
              cardId={editingId}
              onSave={(changes) => saveCard(editingId, changes)}
              onDelete={() => removeCard(editingId)}
              onClose={() => setEditingId(null)}
            />
          )}
          {trashed && (
            <DeleteCardDialog
              title={trashed.title}
              onDelete={() => removeCard(trashed.id)}
              onCancel={() => setTrashId(null)}
            />
          )}
        </>
      )}
    </>
  )
}
