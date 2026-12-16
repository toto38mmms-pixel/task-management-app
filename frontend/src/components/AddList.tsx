import { useState, type FormEvent } from 'react'
import { ignoreImeEnter } from '../ime'
import { validateListName } from '../validation'

/** ボードの右端の「+ リストを追加」ボタンと、押すと開く入力欄 */
export default function AddList({ onAdd }: { onAdd: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const close = () => {
    setOpen(false)
    setName('')
    setError(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    // 保存中にもう一度押しても、二重に登録しない
    if (saving) return
    const trimmed = name.trim()
    const invalid = validateListName(trimmed)
    setError(invalid)
    if (invalid !== null) return
    setSaving(true)
    try {
      await onAdd(trimmed)
      close()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="add-list">
      {open ? (
        <form onSubmit={submit}>
          <input
            type="text"
            aria-label="新しいリスト名"
            placeholder="リスト名を入力..."
            autoFocus
            readOnly={saving}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              ignoreImeEnter(e)
              if (e.key === 'Escape' && !e.nativeEvent.isComposing && !saving) close()
            }}
          />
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
      ) : (
        <button type="button" className="add-list-btn" onClick={() => setOpen(true)}>
          + リストを追加
        </button>
      )}
    </div>
  )
}
