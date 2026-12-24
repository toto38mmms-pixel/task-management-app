import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useEffect, useRef, useState } from 'react'
import type { NewCard, SortBy } from '../api'
import type { BoardList } from '../types'
import AddCard from './AddCard'
import CardView from './Card'
import ListMenu from './ListMenu'
import SortMenu from './SortMenu'

type Props = {
  list: BoardList
  /** 追加モーダルで移動先に選べるリスト */
  lists: BoardList[]
  dragDisabled: boolean
  /** 検索中は、条件に合う完了カードを開いて見せる */
  searching: boolean
  onAddCard: (input: NewCard) => Promise<void>
  onOpenCard: (cardId: number) => void
  onDeleteCard: (cardId: number) => void
  cardCount: number
  onRename: (listId: number, name: string) => Promise<void>
  onDelete: (listId: number) => Promise<void>
  sortDisabled: boolean
  onSort: (listId: number, by: SortBy) => void
}

export default function List(props: Props) {
  const { list, lists, dragDisabled, onAddCard, onOpenCard, onDeleteCard, cardCount, onRename, onDelete, sortDisabled, onSort, searching } = props
  // カードがないリストや、カードの下の空きにも落とせるようにする
  const { setNodeRef } = useDroppable({ id: `list-${list.id}`, data: { type: 'list', listId: list.id } })
  const cardsRef = useRef<HTMLUListElement>(null)
  const [addedCount, setAddedCount] = useState(0)
  // 完了にしたカードは、下の「完了」に折りたたむ
  const [doneOpened, setDoneOpened] = useState(false)
  const activeCards = list.cards.filter((card) => !card.dueComplete)
  const doneCards = list.cards.filter((card) => card.dueComplete)
  const showDone = searching || doneOpened

  // 追加したカードが見えるように、一番下までスクロールする
  useEffect(() => {
    const cards = cardsRef.current
    if (addedCount > 0 && cards !== null) cards.scrollTop = cards.scrollHeight
  }, [addedCount])

  const add = async (input: NewCard) => {
    await onAddCard(input)
    // 別のリストへ追加したときは、このリストをスクロールしない
    if (input.listId === list.id) setAddedCount((count) => count + 1)
  }

  return (
    <section ref={setNodeRef} className="list" aria-label={list.name}>
      <div className="list-head">
        <h2 className="list-title">
          {list.name}
          <span className="count">({list.cards.length})</span>
        </h2>
        <SortMenu name={list.name} disabled={sortDisabled} onSort={(by) => onSort(list.id, by)} />
        <ListMenu
          name={list.name}
          cardCount={cardCount}
          onRename={(name) => onRename(list.id, name)}
          onDelete={() => onDelete(list.id)}
        />
      </div>
      <SortableContext items={activeCards.map((card) => `card-${card.id}`)} strategy={verticalListSortingStrategy}>
        <ul className="cards" ref={cardsRef}>
          {activeCards.map((card) => (
            <CardView key={card.id} card={card} dragDisabled={dragDisabled} onOpen={onOpenCard} onDelete={onDeleteCard} />
          ))}
        </ul>
      </SortableContext>
      {doneCards.length > 0 && (
        <div className="done">
          <button
            type="button"
            className="done-toggle"
            aria-expanded={showDone}
            disabled={searching}
            onClick={() => setDoneOpened(!doneOpened)}
          >
            {showDone ? '▼' : '▶'} 完了 ({doneCards.length})
          </button>
          {showDone && (
            <ul className="cards done-cards">
              {doneCards.map((card) => (
                // 完了カードは並びを変えないので、ドラッグできない
                <CardView key={card.id} card={card} dragDisabled onOpen={onOpenCard} onDelete={onDeleteCard} />
              ))}
            </ul>
          )}
        </div>
      )}
      <AddCard listId={list.id} lists={lists} onAdd={add} />
    </section>
  )
}
