import { useState, type FormEvent } from 'react'
import { ignoreImeEnter } from '../ime'
import Modal from './Modal'

const MAX_TITLE_LENGTH = 100

/** 入力に問題があればその説明を返す。なければ null */
const validate = (title: string) => {
  if (title === '') return 'タイトルを入力してください'
  // 絵文字なども1文字と数える(サーバーと同じ数え方)
  if ([...title].length > MAX_TITLE_LENGTH) return `${MAX_TITLE_LENGTH}文字以内で入力してください`
  return null
}

type Props = {
  listName: string
  onAdd: (title: string) => Promise<void>
}

/** 「+ カード追加」ボタンと、押すと開く登録モーダル */
export default function AddCard({ listName, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const close = () => {
    setOpen(false)
    setTitle('')
    setError(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    // 保存中にもう一度押しても、二重に登録しない
    if (saving) return
    const trimmed = title.trim()
    const invalid = validate(trimmed)
    setError(invalid)
    if (invalid !== null) return

    setSaving(true)
    try {
      await onAdd(trimmed)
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
