import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useState } from 'react'
import type { NewCard, SortBy } from '../api'
import { boardWithMovedCard, locateCard } from '../board'
import type { Board } from '../types'
import AddList from './AddList'
import { CardBody } from './Card'
import List from './List'

/** ドラッグ先の判定。カードとリストが重なる場所ではカードを優先し、リストの外は対象なしにする */
const collisionDetection: CollisionDetection = (args) => {
  // キーボード操作にはポインターの位置がない
  if (args.pointerCoordinates === null) return closestCorners(args)
  const hits = pointerWithin(args)
  const cards = hits.filter((hit) => String(hit.id).startsWith('card-'))
  return cards.length > 0 ? cards : hits
}

// 読み上げソフト向けの案内
const announcements: Announcements = {
  onDragStart: () => 'カードを持ち上げました',
  onDragOver: () => undefined,
  onDragEnd: ({ over }) => (over ? 'カードを置きました' : '移動をやめました'),
  onDragCancel: () => '移動をやめました',
}
const screenReaderInstructions = {
  draggable: 'Enter でカードの内容を開きます。スペースで持ち上げ、矢印キーで移動し、スペースで置きます。Esc でやめます。',
}

type Props = {
  board: Board
  /** リストごとの、実際のカードの枚数(board は検索で絞り込んだものなので別に渡す) */
  cardCounts: Map<number, number>
  onAddList: (name: string) => Promise<void>
  onRenameList: (listId: number, name: string) => Promise<void>
  onDeleteList: (listId: number) => Promise<void>
  dragDisabled: boolean
  searching: boolean
  onAddCard: (input: NewCard) => Promise<void>
  onOpenCard: (cardId: number) => void
  onDeleteCard: (cardId: number) => void
  onMoveCard: (cardId: number, listId: number, position: number) => void
  sortDisabled: boolean
  onSortList: (listId: number, by: SortBy) => void
}

export default function BoardView({
  board,
  cardCounts,
  onAddList,
  onRenameList,
  onDeleteList,
  dragDisabled,
  searching,
  onAddCard,
  onOpenCard,
  onDeleteCard,
  onMoveCard,
  sortDisabled,
  onSortList,
}: Props) {
  // ドラッグ中だけの並び(落とせる場所を見せる)
  const [preview, setPreview] = useState<Board | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const shown = preview ?? board
  const active = activeId === null ? null : locateCard(shown, activeId)

  const sensors = useSensors(
    // 少し動かすまではドラッグにしない(クリックでカードを開くため)
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Enter はカードを開くので、持ち上げるのはスペースだけ
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Tab'] },
    }),
  )

  const reset = () => {
    setPreview(null)
    setActiveId(null)
  }

  const dragStart = ({ active: dragged }: DragStartEvent) => {
    setActiveId(dragged.data.current!.cardId as number)
    setPreview(board)
  }

  // 別のリストに入ったら、その場所に空きを作る
  const dragOver = ({ active: dragged, over }: DragOverEvent) => {
    if (!over) return
    const cardId = dragged.data.current!.cardId as number
    const to = over.data.current!
    const from = locateCard(shown, cardId)
    const list = shown.lists.find((l) => l.id === to.listId)
    if (from === null || list === undefined || from.listId === list.id) return

    let position = list.cards.length
    if (to.type === 'card') {
      const rect = dragged.rect.current.translated
      const below = rect !== null && rect.top > over.rect.top + over.rect.height / 2
      position = list.cards.findIndex((card) => card.id === to.cardId) + (below ? 1 : 0)
    }
    setPreview(boardWithMovedCard(shown, cardId, list.id, position))
  }

  const dragEnd = ({ active: dragged, over }: DragEndEvent) => {
    reset()
    // リストの外に落としたら、元の位置のまま
    if (!over) return
    const cardId = dragged.data.current!.cardId as number
    const to = over.data.current!
    const before = locateCard(board, cardId)
    const current = locateCard(shown, cardId)
    const list = shown.lists.find((l) => l.id === to.listId)
    if (before === null || current === null || list === undefined) return

    let position = current.listId === list.id ? current.index : list.cards.length
    if (to.type === 'card') position = list.cards.findIndex((card) => card.id === to.cardId)
    if (list.id !== before.listId || position !== before.index) onMoveCard(cardId, list.id, position)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={{ announcements, screenReaderInstructions }}
      onDragStart={dragStart}
      onDragOver={dragOver}
      onDragEnd={dragEnd}
      onDragCancel={reset}
    >
      <main className="board">
        {shown.lists.map((list) => (
          <List
            key={list.id}
            list={list}
            lists={shown.lists}
            dragDisabled={dragDisabled}
            searching={searching}
            onAddCard={onAddCard}
            onOpenCard={onOpenCard}
            onDeleteCard={onDeleteCard}
            cardCount={cardCounts.get(list.id) ?? 0}
            onRename={onRenameList}
            onDelete={onDeleteList}
            sortDisabled={sortDisabled}
            onSort={onSortList}
          />
        ))}
        <AddList onAdd={onAddList} />
      </main>
      <DragOverlay>
        {active !== null && (
          <div className="card overlay">
            <CardBody card={active.card} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
