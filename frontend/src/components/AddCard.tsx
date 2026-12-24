import { useState, type FormEvent } from 'react'
import type { NewCard } from '../api'
import type { BoardList } from '../types'
import { toCardInput, type CardFormValues } from '../cardForm'
import { validate } from '../validation'
import CardFields from './CardFields'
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
  const empty: CardFormValues = { title: '', listId: defaultListId, description: '', priority: '', dueDate: '' }
  const [values, setValues] = useState(empty)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const close = () => {
    setOpen(false)
    setValues(empty)
    setError(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    // 保存中にもう一度押しても、二重に登録しない
    if (saving) return
    const input = toCardInput(values)
    const invalid = validate(input.title, input.description ?? '')
    setError(invalid)
    if (invalid !== null) return

    setSaving(true)
    try {
      await onAdd(input)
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
            <CardFields
              values={values}
              onChange={(changed) => setValues((current) => ({ ...current, ...changed }))}
              lists={lists}
              listLabel="リスト"
              saving={saving}
              titlePlaceholder="タイトルを入力..."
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
        </Modal>
      )}
    </>
  )
}
