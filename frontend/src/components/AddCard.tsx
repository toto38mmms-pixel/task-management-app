import { useState, type FormEvent } from 'react'
import { ignoreImeEnter } from '../ime'
import Modal from './Modal'

export const MAX_DESCRIPTION_LENGTH = 1000
const MAX_TITLE_LENGTH = 100

/** 入力に問題があればその説明を返す。なければ null */
const validate = (title: string, description: string) => {
  if (title === '') return 'タイトルを入力してください'
  // 絵文字なども1文字と数える(サーバーと同じ数え方)
  if ([...title].length > MAX_TITLE_LENGTH) return `${MAX_TITLE_LENGTH}文字以内で入力してください`
  if ([...description].length > MAX_DESCRIPTION_LENGTH) return `メモは${MAX_DESCRIPTION_LENGTH}文字以内で入力してください`
  return null
}

type Props = {
  listName: string
  onAdd: (title: string, description: string | null) => Promise<void>
}

/** 「+ カード追加」ボタンと、押すと開く登録モーダル */
export default function AddCard({ listName, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const close = () => {
    setOpen(false)
    setTitle('')
    setDescription('')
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
      await onAdd(trimmed, trimmedDescription === '' ? null : trimmedDescription)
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
        <Modal title={`カードを追加(${listName})`} busy={saving} onClose={close}>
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
              メモ
              <textarea
                rows={4}
                placeholder="内容のメモ(任意)"
                readOnly={saving}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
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
