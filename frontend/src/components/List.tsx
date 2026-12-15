import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useEffect, useRef, useState } from 'react'
import type { BoardList } from '../types'
import AddCard from './AddCard'
import CardView from './Card'

type Props = {
  list: BoardList
  dragDisabled: boolean
  onAddCard: (listId: number, title: string, description: string | null) => Promise<void>
  onOpenCard: (cardId: number) => void
}

export default function List({ list, dragDisabled, onAddCard, onOpenCard }: Props) {
  // カードがないリストや、カードの下の空きにも落とせるようにする
  const { setNodeRef } = useDroppable({ id: `list-${list.id}`, data: { type: 'list', listId: list.id } })
  const cardsRef = useRef<HTMLUListElement>(null)
  const [addedCount, setAddedCount] = useState(0)

  // 追加したカードが見えるように、一番下までスクロールする
  useEffect(() => {
    const cards = cardsRef.current
    if (addedCount > 0 && cards !== null) cards.scrollTop = cards.scrollHeight
  }, [addedCount])

  const add = async (title: string, description: string | null) => {
    await onAddCard(list.id, title, description)
    setAddedCount((count) => count + 1)
  }

  return (
    <section ref={setNodeRef} className="list" aria-label={list.name}>
      <h2 className="list-title">
        {list.name}
        <span className="count">({list.cards.length})</span>
      </h2>
      <SortableContext items={list.cards.map((card) => `card-${card.id}`)} strategy={verticalListSortingStrategy}>
        <ul className="cards" ref={cardsRef}>
          {list.cards.map((card) => (
            <CardView key={card.id} card={card} dragDisabled={dragDisabled} onOpen={onOpenCard} />
          ))}
        </ul>
      </SortableContext>
      <AddCard listName={list.name} onAdd={add} />
    </section>
  )
}
