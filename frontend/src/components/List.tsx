import { useEffect, useRef, useState } from 'react'
import type { BoardList } from '../types'
import AddCard from './AddCard'
import CardView from './Card'

type Props = {
  list: BoardList
  onAddCard: (listId: number, title: string) => Promise<void>
}

export default function List({ list, onAddCard }: Props) {
  const cardsRef = useRef<HTMLUListElement>(null)
  const [addedCount, setAddedCount] = useState(0)

  // 追加したカードが見えるように、一番下までスクロールする
  useEffect(() => {
    const cards = cardsRef.current
    if (addedCount > 0 && cards !== null) cards.scrollTop = cards.scrollHeight
  }, [addedCount])

  const add = async (title: string) => {
    await onAddCard(list.id, title)
    setAddedCount((count) => count + 1)
  }

  return (
    <section className="list" aria-label={list.name}>
      <h2 className="list-title">
        {list.name}
        <span className="count">({list.cards.length})</span>
      </h2>
      <ul className="cards" ref={cardsRef}>
        {list.cards.map((card) => (
          <CardView key={card.id} card={card} />
        ))}
      </ul>
      <AddCard onAdd={add} />
    </section>
  )
}
