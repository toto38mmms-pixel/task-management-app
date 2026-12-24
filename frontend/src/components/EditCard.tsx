import { useState, type FormEvent } from 'react'
import { locateCard } from '../board'
import { PRIORITY, type Board } from '../types'
import { toCardInput, type CardFormValues } from '../cardForm'
import { isOverdue } from '../due'
import { validate } from '../validation'
import CardFields from './CardFields'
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
  onComplete: (dueComplete: boolean) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

/**
 * カードを開いた画面。最初は内容の確認だけで、「編集」を押すとタイトル・ステータス・メモ・優先度・期限を
 * 変更できる。削除はどちらからも行える
 */
export default function EditCard({ board, cardId, onSave, onComplete, onDelete, onClose }: Props) {
  // 開いた時点の内容を初期値にする
  const [initial] = useState(() => locateCard(board, cardId)!)
  const [editing, setEditing] = useState(false)
  const [values, setValues] = useState<CardFormValues>(() => ({
    title: initial.card.title,
    listId: initial.listId,
    description: initial.card.description ?? '',
    priority: initial.card.priority?.toString() ?? '',
    dueDate: initial.card.dueDate ?? '',
  }))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // 削除の確認ダイアログを開いている間
  const [confirming, setConfirming] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const changes = toCardInput(values)
    const invalid = validate(changes.title, changes.description ?? '')
    setError(invalid)
    if (invalid !== null) return
    setSaving(true)
    try {
      await onSave(changes)
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  const toggleComplete = async (dueComplete: boolean) => {
    setError(null)
    setSaving(true)
    try {
      await onComplete(dueComplete)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const deleteButton = (
    <button type="button" className="btn danger delete" disabled={saving} onClick={() => setConfirming(true)}>
      削除
    </button>
  )
  const { card } = initial
  // 完了チェックは開いたまま保存するので、今のボードの内容を表示する
  const latest = locateCard(board, cardId)?.card ?? card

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
              <dd>
                {latest.dueDate === null ? (
                  'なし'
                ) : (
                  <span className="due-row">
                    <span className={isOverdue(latest) ? 'overdue' : undefined}>
                      {latest.dueDate.replaceAll('-', '/')}
                      {isOverdue(latest) && ' 期限切れ'}
                    </span>
                    <label>
                      <input
                        type="checkbox"
                        checked={latest.dueComplete}
                        disabled={saving}
                        onChange={(e) => void toggleComplete(e.target.checked)}
                      />
                      完了
                    </label>
                  </span>
                )}
              </dd>
            </dl>
            {error !== null && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              {deleteButton}
              <button type="button" className="btn primary" autoFocus onClick={() => setEditing(true)}>編集</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <CardFields
              values={values}
              onChange={(changed) => setValues((current) => ({ ...current, ...changed }))}
              lists={board.lists}
              listLabel="ステータス"
              saving={saving}
              clearableDueDate
            />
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
