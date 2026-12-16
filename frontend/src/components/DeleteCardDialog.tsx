import { useState } from 'react'
import Modal from './Modal'

type Props = {
  title: string
  onDelete: () => Promise<void>
  onCancel: () => void
}

/** カードの削除の確認ダイアログ(カードのゴミ箱アイコンと、カードを開いた画面の「削除」で使う) */
export default function DeleteCardDialog({ title, onDelete, onCancel }: Props) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = async () => {
    setError(null)
    setDeleting(true)
    try {
      await onDelete()
    } catch (e) {
      setError((e as Error).message)
      setDeleting(false)
    }
  }

  return (
    <Modal title="このカードを削除しますか?" busy={deleting} onClose={onCancel}>
      <p className="confirm-text">「{title}」を削除します。元に戻せません。</p>
      {error !== null && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="btn" disabled={deleting} onClick={onCancel}>キャンセル</button>
        <button type="button" className="btn danger" disabled={deleting} onClick={remove}>削除する</button>
      </div>
    </Modal>
  )
}
