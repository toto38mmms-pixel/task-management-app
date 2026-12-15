import { useState, type FormEvent } from 'react'
import { locateCard } from '../board'
import type { Board } from '../types'
import Modal from './Modal'

/** 更新モーダルで指定する内容 */
export type CardChanges = {
  listId: number
  /** リスト内の上から何番目か(0始まり) */
  position: number
  priority: number | null
  dueDate: string | null
}

type Props = {
  board: Board
  cardId: number
  onSave: (changes: CardChanges) => Promise<void>
  onClose: () => void
}

/** カードの更新モーダル(ステータス・順番・優先度・期限) */
export default function EditCard({ board, cardId, onSave, onClose }: Props) {
  // 開いた時点の内容を初期値にする
  const [initial] = useState(() => locateCard(board, cardId)!)
  const [listId, setListId] = useState(initial.listId)
  const [position, setPosition] = useState(initial.index)
  const [priority, setPriority] = useState(initial.card.priority?.toString() ?? '')
  const [dueDate, setDueDate] = useState(initial.card.dueDate ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const current = locateCard(board, cardId)!
  const target = board.lists.find((list) => list.id === listId)!
  // 別のリストへ移すときは、末尾の次まで選べる
  const positions = target.cards.length + (listId === current.listId ? 0 : 1)

  const changeList = (id: number) => {
    setListId(id)
    const list = board.lists.find((l) => l.id === id)!
    setPosition(id === current.listId ? current.index : list.cards.length)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setError(null)
    setSaving(true)
    try {
      await onSave({
        listId,
        position,
        priority: priority === '' ? null : Number(priority),
        dueDate: dueDate === '' ? null : dueDate,
      })
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  return (
    <Modal title="カードを更新" busy={saving} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="modal-card-title">{current.card.title}</p>
        <label className="field">
          ステータス
          <select value={listId} disabled={saving} onChange={(e) => changeList(Number(e.target.value))}>
            {board.lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          順番
          <select value={position} disabled={saving} onChange={(e) => setPosition(Number(e.target.value))}>
            {Array.from({ length: positions }, (_, index) => (
              <option key={index} value={index}>
                上から{index + 1}番目
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          優先度
          <select value={priority} disabled={saving} onChange={(e) => setPriority(e.target.value)}>
            <option value="">なし</option>
            <option value="1">高</option>
            <option value="2">中</option>
            <option value="3">低</option>
          </select>
        </label>
        <div className="field-row">
          <label className="field">
            期限
            <input
              type="date"
              max="9999-12-31"
              value={dueDate}
              disabled={saving}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
          <button type="button" className="btn" disabled={saving || dueDate === ''} onClick={() => setDueDate('')}>
            期限を消す
          </button>
        </div>
        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn" disabled={saving} onClick={onClose}>キャンセル</button>
          <button type="submit" className="btn primary" disabled={saving}>保存</button>
        </div>
      </form>
    </Modal>
  )
}
