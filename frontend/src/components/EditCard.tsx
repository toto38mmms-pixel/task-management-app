import { useState, type FormEvent } from 'react'
import { locateCard } from '../board'
import type { Board } from '../types'
import { ignoreImeEnter } from '../ime'
import { validate } from '../validation'
import Modal from './Modal'

/** 更新モーダルで指定する内容 */
export type CardChanges = {
  listId: number
  title: string
  description: string | null
  priority: number | null
  dueDate: string | null
}

type Props = {
  board: Board
  cardId: number
  onSave: (changes: CardChanges) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

/** カードの更新モーダル(タイトル・ステータス・メモ・優先度・期限)。削除もここから行う */
export default function EditCard({ board, cardId, onSave, onDelete, onClose }: Props) {
  // 開いた時点の内容を初期値にする
  const [initial] = useState(() => locateCard(board, cardId)!)
  const [listId, setListId] = useState(initial.listId)
  const [title, setTitle] = useState(initial.card.title)
  const [description, setDescription] = useState(initial.card.description ?? '')
  const [priority, setPriority] = useState(initial.card.priority?.toString() ?? '')
  const [dueDate, setDueDate] = useState(initial.card.dueDate ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // 削除の確認ダイアログを開いている間
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const trimmedDescription = description.trim()
    const trimmedTitle = title.trim()
    const invalid = validate(trimmedTitle, trimmedDescription)
    setError(invalid)
    if (invalid !== null) return
    setSaving(true)
    try {
      await onSave({
        listId,
        title: trimmedTitle,
        description: trimmedDescription === '' ? null : trimmedDescription,
        priority: priority === '' ? null : Number(priority),
        dueDate: dueDate === '' ? null : dueDate,
      })
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  const remove = async () => {
    setDeleteError(null)
    setDeleting(true)
    try {
      await onDelete()
    } catch (e) {
      setDeleteError((e as Error).message)
      setDeleting(false)
    }
  }

  const cancelDelete = () => {
    setConfirming(false)
    setDeleteError(null)
  }

  return (
    <>
      <Modal title="カードを更新" busy={saving} onClose={onClose}>
        <form onSubmit={submit}>
          <label className="field">
            タイトル
            <input
              type="text"
              aria-label="カードのタイトル"
              autoFocus
              readOnly={saving}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={ignoreImeEnter}
            />
          </label>
          <label className="field">
            ステータス
            <select value={listId} disabled={saving} onChange={(e) => setListId(Number(e.target.value))}>
              {board.lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            メモ
            <textarea
              rows={4}
              placeholder="内容のメモ(任意)"
              value={description}
              readOnly={saving}
              onChange={(e) => setDescription(e.target.value)}
            />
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
            <button type="button" className="btn danger delete" disabled={saving} onClick={() => setConfirming(true)}>
              削除
            </button>
            <button type="button" className="btn" disabled={saving} onClick={onClose}>キャンセル</button>
            <button type="submit" className="btn primary" disabled={saving}>保存</button>
          </div>
        </form>
      </Modal>
      {confirming && (
        <Modal title="このカードを削除しますか?" busy={deleting} onClose={cancelDelete}>
          <p className="confirm-text">「{initial.card.title}」を削除します。元に戻せません。</p>
          {deleteError !== null && (
            <p className="form-error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" className="btn" disabled={deleting} onClick={cancelDelete}>キャンセル</button>
            <button type="button" className="btn danger" disabled={deleting} onClick={remove}>削除する</button>
          </div>
        </Modal>
      )}
    </>
  )
}
