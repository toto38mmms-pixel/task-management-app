import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ignoreImeEnter } from '../ime'
import { validateListName } from '../validation'
import Modal from './Modal'

type Props = {
  name: string
  cardCount: number
  onRename: (name: string) => Promise<void>
  onDelete: () => Promise<void>
}

/** リストの「⋯」メニューと、そこから開く名前変更・削除の確認 */
export default function ListMenu({ name, cardCount, onRename, onDelete }: Props) {
  const [view, setView] = useState<'closed' | 'menu' | 'rename' | 'delete'>('closed')
  const [input, setInput] = useState(name)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // メニューの外を押したら閉じる
  useEffect(() => {
    if (view !== 'menu') return undefined
    const outside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setView('closed')
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [view])

  const open = (next: 'rename' | 'delete') => {
    setInput(name)
    setError(null)
    setView(next)
  }

  const close = () => setView('closed')

  const run = async (action: () => Promise<void>) => {
    setError(null)
    setBusy(true)
    try {
      await action()
      close()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const rename = (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const trimmed = input.trim()
    const invalid = validateListName(trimmed)
    setError(invalid)
    if (invalid !== null) return
    if (trimmed === name) close()
    else void run(() => onRename(trimmed))
  }

  const errorMessage = error !== null && (
    <p className="form-error" role="alert">
      {error}
    </p>
  )

  return (
    // Esc は中のボタンから伝わってくるので、まとめて受け取る
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="list-menu" ref={menuRef} onKeyDown={(e) => view === 'menu' && e.key === 'Escape' && close()}>
      <button
        type="button"
        className="icon-btn"
        aria-label={`「${name}」のメニュー`}
        aria-expanded={view === 'menu'}
        onClick={() => setView(view === 'menu' ? 'closed' : 'menu')}
      >
        ⋯
      </button>
      {view === 'menu' && (
        <div className="list-menu-items">
          <button type="button" onClick={() => open('rename')}>名前を変更</button>
          <button type="button" onClick={() => open('delete')}>削除</button>
        </div>
      )}
      {view === 'rename' && (
        <Modal title="リスト名を変更" busy={busy} onClose={close}>
          <form onSubmit={rename}>
            <label className="field">
              リスト名
              <input
                type="text"
                autoFocus
                readOnly={busy}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={ignoreImeEnter}
              />
            </label>
            {errorMessage}
            <div className="modal-actions">
              <button type="button" className="btn" disabled={busy} onClick={close}>キャンセル</button>
              <button type="submit" className="btn primary" disabled={busy}>保存</button>
            </div>
          </form>
        </Modal>
      )}
      {view === 'delete' && (
        <Modal title="このリストを削除しますか?" busy={busy} onClose={close}>
          <p className="confirm-text">
            「{name}」を削除します。中のカード{cardCount}枚も削除されます。元に戻せません。
          </p>
          {errorMessage}
          <div className="modal-actions">
            <button type="button" className="btn" disabled={busy} onClick={close}>キャンセル</button>
            <button type="button" className="btn danger" disabled={busy} onClick={() => void run(onDelete)}>削除する</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
