import { useState } from 'react'
import type { NewCard } from './api'
import { locateCard } from './board'
import BoardView from './components/Board'
import DeleteCardDialog from './components/DeleteCardDialog'
import EditCard, { type CardChanges } from './components/EditCard'
import SearchForm from './components/SearchForm'
import { useBoard } from './hooks/useBoard'
import { useSearch } from './hooks/useSearch'

export default function App() {
  const {
    board,
    failed,
    moving,
    error,
    clearError,
    addCard,
    moveByDrag,
    saveCard,
    sortList,
    completeCard,
    removeCard,
    addList,
    changeListName,
    removeList,
  } = useBoard()
  const search = useSearch()
  // クリックして開いているカード
  const [editingId, setEditingId] = useState<number | null>(null)
  // ゴミ箱アイコンを押して、削除を確認しているカード
  const [trashId, setTrashId] = useState<number | null>(null)

  const add = async (input: NewCard) => {
    search.remember(await addCard(input))
  }

  const save = async (cardId: number, changes: CardChanges) => {
    await saveCard(cardId, changes)
    setEditingId(null)
  }

  const complete = async (cardId: number, dueComplete: boolean) => {
    if (!(await completeCard(cardId, dueComplete))) setEditingId(null)
  }

  const remove = async (cardId: number) => {
    await removeCard(cardId)
    search.forget([cardId])
    setEditingId(null)
    setTrashId(null)
  }

  const removeListAndCards = async (listId: number) => {
    search.forget(await removeList(listId))
  }

  const trashed = board && trashId !== null ? locateCard(board, trashId)?.card : undefined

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
          <SearchForm lists={board.lists} onSearch={search.search} onClear={search.clear} />
          {search.failed ? (
            <p className="message error" role="alert">
              検索に失敗しました。表示は前の状態のままです。
            </p>
          ) : (
            search.results !== null && (
              <output className="message">
                {search.results.length === 0 ? '一致するカードはありません' : `検索結果: ${search.results.length}件`}
              </output>
            )
          )}
          {search.results !== null && <p className="message hint">検索中はドラッグで移動できません。</p>}
          {error !== null && (
            <p className="message error" role="alert">
              {error}
            </p>
          )}
          <BoardView
            board={search.filter(board)}
            // 削除の確認には、検索で隠れているカードも数える
            cardCounts={new Map(board.lists.map((list) => [list.id, list.cards.length]))}
            onAddList={addList}
            onRenameList={changeListName}
            onDeleteList={removeListAndCards}
            // 検索中は一部のカードしか見えないので、順番を決められない
            dragDisabled={search.results !== null || moving}
            searching={search.results !== null}
            onAddCard={add}
            onOpenCard={setEditingId}
            onDeleteCard={(cardId) => {
              clearError()
              setTrashId(cardId)
            }}
            onMoveCard={moveByDrag}
            sortDisabled={moving}
            onSortList={sortList}
          />
          {editingId !== null && (
            <EditCard
              board={board}
              cardId={editingId}
              onSave={(changes) => save(editingId, changes)}
              onComplete={(dueComplete) => complete(editingId, dueComplete)}
              onDelete={() => remove(editingId)}
              onClose={() => setEditingId(null)}
            />
          )}
          {trashed && (
            <DeleteCardDialog title={trashed.title} onDelete={() => remove(trashed.id)} onCancel={() => setTrashId(null)} />
          )}
        </>
      )}
    </>
  )
}
