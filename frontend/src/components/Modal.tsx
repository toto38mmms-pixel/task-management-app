import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

type Props = {
  title: string
  /** 保存中は閉じられないようにする */
  busy: boolean
  onClose: () => void
  children: ReactNode
}

/** 画面の手前に開くモーダル。Esc と ✕ で閉じる(外側のクリックでは閉じない) */
export default function Modal({ title, busy, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // 画面から取り除かれる前に閉じる(閉じたときに、開く前の場所へフォーカスが戻る)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      // Esc の連打などで、ブラウザが直接閉じた場合
      onClose={() => {
        const dialog = ref.current
        if (dialog === null || dialog.open) return
        if (busy) dialog.showModal()
        else onClose()
      }}
    >
      <div className="modal-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-btn" aria-label="閉じる" disabled={busy} onClick={onClose}>✕</button>
      </div>
      {children}
    </dialog>
  )
}
