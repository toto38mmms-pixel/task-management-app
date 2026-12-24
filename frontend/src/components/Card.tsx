import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { KeyboardEvent } from 'react'
import { isOverdue } from '../due'
import { PRIORITY, type Card } from '../types'

/** "2026-12-05" を "12/5" にする */
const formatDate = (date: string) => {
  const [, month, day] = date.split('-')
  return `${Number(month)}/${Number(day)}`
}

/** カードの中身(一覧と、ドラッグ中の浮いているカードで使う) */
export function CardBody({ card }: { card: Card }) {
  const overdue = isOverdue(card)
  return (
    <>
      <div>{card.title}</div>
      {card.description !== null && <div className="memo">{card.description}</div>}
      {(card.priority !== null || card.dueDate !== null) && (
        <div className="meta">
          {card.priority !== null && (
            <span className={`pri pri-${card.priority}`}>優先度 {PRIORITY[card.priority]}</span>
          )}
          {card.dueDate !== null && (
            <span className={overdue ? 'due overdue' : 'due'}>
              📅 {formatDate(card.dueDate)}
              {overdue && <span> 期限切れ</span>}
              {card.dueComplete && <span> ✓完了</span>}
            </span>
          )}
        </div>
      )}
    </>
  )
}

type Props = {
  card: Card
  dragDisabled: boolean
  onOpen: (cardId: number) => void
  onDelete: (cardId: number) => void
}

/** ドラッグで動かせて、クリック(または Enter)で内容を開くカード。右上のゴミ箱から削除もできる */
export default function CardView({ card, dragDisabled, onOpen, onDelete }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: `card-${card.id}`,
    data: { type: 'card', cardId: card.id, listId: card.listId },
    disabled: dragDisabled,
  })

  const keyDown = (event: KeyboardEvent) => {
    listeners?.onKeyDown?.(event)
    if (event.key === 'Enter' && !isDragging) {
      // 開いたモーダルに Enter が伝わらないようにする
      event.preventDefault()
      onOpen(card.id)
    }
  }

  return (
    <li
      ref={setNodeRef}
      className={isDragging ? 'card-slot placeholder' : 'card-slot'}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {/* role と tabIndex は、dnd-kit の attributes で付く */}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        ref={setActivatorNodeRef}
        className={isOverdue(card) ? 'card overdue' : 'card'}
        {...attributes}
        // ドラッグできないときも、クリックして更新はできる
        aria-disabled={undefined}
        {...listeners}
        onClick={() => onOpen(card.id)}
        onKeyDown={keyDown}
      >
        <CardBody card={card} />
      </div>
      {/* カードの外に置く(押してもカードが開かず、ドラッグも始まらないように) */}
      <button type="button" className="card-trash" aria-label={`「${card.title}」を削除`} onClick={() => onDelete(card.id)}>
        🗑
      </button>
    </li>
  )
}
