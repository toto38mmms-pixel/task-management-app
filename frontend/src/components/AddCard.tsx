import { useState, type FormEvent } from 'react'
import type { NewCard } from '../api'
import type { BoardList } from '../types'
import { ignoreImeEnter } from '../ime'
import { validate } from '../validation'
import Modal from './Modal'

type Props = {
  /** このボタンのあるリスト(モーダルを開いたときの初期の選択) */
  listId: number
  lists: BoardList[]
  onAdd: (input: NewCard) => Promise<void>
}

/** 「+ カード追加」ボタンと、押すと開く登録モーダル */
export default function AddCard({ listId: defaultListId, lists, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [listId, setListId] = useState(defaultListId)
  const [priority, setPriority] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const close = () => {
    setOpen(false)
    setTitle('')
    setDescription('')
    setListId(defaultListId)
    setPriority('')
    setDueDate('')
    setError(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    // 保存中にもう一度押しても、二重に登録しない
    if (saving) return
    const trimmed = title.trim()
    const trimmedDescription = description.trim()
    const invalid = validate(trimmed, trimmedDescription)
    setError(invalid)
    if (invalid !== null) return

    setSaving(true)
    try {
      await onAdd({
        listId,
        title: trimmed,
        description: trimmedDescription === '' ? null : trimmedDescription,
        priority: priority === '' ? null : Number(priority),
        dueDate: dueDate === '' ? null : dueDate,
      })
      close()
    } catch (e) {
      // 入力した内容は残し、もう一度試せるようにする
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button type="button" className="add-card-btn" onClick={() => setOpen(true)}>
        + カード追加
      </button>
      {open && (
        <Modal title="カードを追加" busy={saving} onClose={close}>
          <form onSubmit={submit}>
            <label className="field">
              タイトル
              <input
                type="text"
                aria-label="カードのタイトル"
                placeholder="タイトルを入力..."
                autoFocus
                readOnly={saving}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={ignoreImeEnter}
              />
            </label>
            <label className="field">
              リスト
              <select value={listId} disabled={saving} onChange={(e) => setListId(Number(e.target.value))}>
                {lists.map((list) => (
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
                readOnly={saving}
                value={description}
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
            {error !== null && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button type="button" className="btn" disabled={saving} onClick={close}>キャンセル</button>
              <button type="submit" className="btn primary" disabled={saving}>追加</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
