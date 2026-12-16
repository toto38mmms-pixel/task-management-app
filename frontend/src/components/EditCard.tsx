import { useState, type FormEvent } from 'react'
import { locateCard } from '../board'
import { PRIORITY, type Board } from '../types'
import { ignoreImeEnter } from '../ime'
import { validate } from '../validation'
import DeleteCardDialog from './DeleteCardDialog'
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

/**
 * カードを開いた画面。最初は内容の確認だけで、「編集」を押すとタイトル・ステータス・メモ・優先度・期限を
 * 変更できる。削除はどちらからも行える
 */
export default function EditCard({ board, cardId, onSave, onDelete, onClose }: Props) {
  // 開いた時点の内容を初期値にする
  const [initial] = useState(() => locateCard(board, cardId)!)
  const [editing, setEditing] = useState(false)
  const [listId, setListId] = useState(initial.listId)
  const [title, setTitle] = useState(initial.card.title)
  const [description, setDescription] = useState(initial.card.description ?? '')
  const [priority, setPriority] = useState(initial.card.priority?.toString() ?? '')
  const [dueDate, setDueDate] = useState(initial.card.dueDate ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // 削除の確認ダイアログを開いている間
  const [confirming, setConfirming] = useState(false)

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

  const deleteButton = (
    <button type="button" className="btn danger delete" disabled={saving} onClick={() => setConfirming(true)}>
      削除
    </button>
  )
  const { card } = initial

  return (
    <>
      <Modal title={editing ? 'カードを更新' : 'カードの内容'} busy={saving} onClose={onClose}>
        {!editing ? (
          <>
            <dl className="card-detail">
              <dt>タイトル</dt>
              <dd>{card.title}</dd>
              <dt>ステータス</dt>
              <dd>{board.lists.find((list) => list.id === initial.listId)?.name}</dd>
              <dt>メモ</dt>
              <dd className="card-detail-memo">{card.description ?? 'なし'}</dd>
              <dt>優先度</dt>
              <dd>{card.priority === null ? 'なし' : PRIORITY[card.priority]}</dd>
              <dt>期限</dt>
              <dd>{card.dueDate === null ? 'なし' : card.dueDate.replaceAll('-', '/')}</dd>
            </dl>
            <div className="modal-actions">
              {deleteButton}
              <button type="button" className="btn primary" autoFocus onClick={() => setEditing(true)}>編集</button>
            </div>
          </>
        ) : (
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
              {deleteButton}
              <button type="button" className="btn" disabled={saving} onClick={onClose}>キャンセル</button>
              <button type="submit" className="btn primary" disabled={saving}>保存</button>
            </div>
          </form>
        )}
      </Modal>
      {confirming && (
        <DeleteCardDialog title={card.title} onDelete={onDelete} onCancel={() => setConfirming(false)} />
      )}
    </>
  )
}
