import type { Card } from '../types'

const PRIORITY: Record<number, string> = { 1: '高', 2: '中', 3: '低' }

/** "2026-12-05" を "12/5" にする */
const formatDate = (date: string) => {
  const [, month, day] = date.split('-')
  return `${Number(month)}/${Number(day)}`
}

export default function CardView({ card }: { card: Card }) {
  return (
    <li className="card">
      <div>{card.title}</div>
      {(card.priority !== null || card.dueDate !== null) && (
        <div className="meta">
          {card.priority !== null && (
            <span className={`pri pri-${card.priority}`}>優先度 {PRIORITY[card.priority]}</span>
          )}
          {card.dueDate !== null && <span className="due">📅 {formatDate(card.dueDate)}</span>}
        </div>
      )}
    </li>
  )
}
