import type { BoardList } from '../types'
import CardView from './Card'

export default function List({ list }: { list: BoardList }) {
  return (
    <section className="list" aria-label={list.name}>
      <h2 className="list-title">
        {list.name}
        <span className="count">({list.cards.length})</span>
      </h2>
      <ul className="cards">
        {list.cards.map((card) => (
          <CardView key={card.id} card={card} />
        ))}
      </ul>
    </section>
  )
}
