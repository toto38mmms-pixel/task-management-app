import type { Card } from '../types'

export default function CardView({ card }: { card: Card }) {
  return <li className="card">{card.title}</li>
}
