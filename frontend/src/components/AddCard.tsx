import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { ignoreImeEnter } from '../ime'

const MAX_TITLE_LENGTH = 100

/** 入力に問題があればその説明を返す。なければ null */
const validate = (title: string) => {
  if (title === '') return 'タイトルを入力してください'
  // 絵文字なども1文字と数える(サーバーと同じ数え方)
  if ([...title].length > MAX_TITLE_LENGTH) return `${MAX_TITLE_LENGTH}文字以内で入力してください`
  return null
}

/** 「+ カード追加」ボタンと、押すと開く入力フォーム */
export default function AddCard({ onAdd }: { onAdd: (title: string) => Promise<void> }) {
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
      // 続けて追加できるように、フォームは開いたまま入力欄だけ空にする
      setTitle('')
    } catch (e) {
      // 入力した内容は残し、もう一度試せるようにする
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const keyDown = (event: KeyboardEvent) => {
    ignoreImeEnter(event)
    if (event.key === 'Escape' && !event.nativeEvent.isComposing && !saving) close()
  }

  if (!open) {
    return (
      <button type="button" className="add-card-btn" onClick={() => setOpen(true)}>
        + カード追加
      </button>
    )
  }

  return (
    <form className="add-form" onSubmit={submit}>
      <input
        type="text"
        aria-label="カードのタイトル"
        placeholder="タイトルを入力..."
        autoFocus
        readOnly={saving}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={keyDown}
      />
      {error !== null && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn primary" disabled={saving}>追加</button>
        <button type="button" className="icon-btn" aria-label="キャンセル" disabled={saving} onClick={close}>✕</button>
      </div>
    </form>
  )
}
