import type { CardFormValues } from '../cardForm'
import { ignoreImeEnter } from '../ime'
import type { BoardList } from '../types'
import PriorityOptions from './PriorityOptions'

type Props = {
  values: CardFormValues
  onChange: (changed: Partial<CardFormValues>) => void
  lists: BoardList[]
  /** リストを選ぶ欄の見出し */
  listLabel: string
  saving: boolean
  titlePlaceholder?: string
  /** 「期限を消す」ボタンを表示する */
  clearableDueDate?: boolean
}

/** カードの追加と編集で共通の入力欄 */
export default function CardFields({
  values,
  onChange,
  lists,
  listLabel,
  saving,
  titlePlaceholder,
  clearableDueDate = false,
}: Props) {
  const dueDateField = (
    <label className="field">
      期限
      <input
        type="date"
        max="9999-12-31"
        value={values.dueDate}
        disabled={saving}
        onChange={(e) => onChange({ dueDate: e.target.value })}
      />
    </label>
  )

  return (
    <>
      <label className="field">
        タイトル
        <input
          type="text"
          aria-label="カードのタイトル"
          placeholder={titlePlaceholder}
          autoFocus
          readOnly={saving}
          value={values.title}
          onChange={(e) => onChange({ title: e.target.value })}
          onKeyDown={ignoreImeEnter}
        />
      </label>
      <label className="field">
        {listLabel}
        <select value={values.listId} disabled={saving} onChange={(e) => onChange({ listId: Number(e.target.value) })}>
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
          value={values.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </label>
      <label className="field">
        優先度
        <select value={values.priority} disabled={saving} onChange={(e) => onChange({ priority: e.target.value })}>
          <option value="">なし</option>
          <PriorityOptions />
        </select>
      </label>
      {clearableDueDate ? (
        <div className="field-row">
          {dueDateField}
          <button
            type="button"
            className="btn"
            disabled={saving || values.dueDate === ''}
            onClick={() => onChange({ dueDate: '' })}
          >
            期限を消す
          </button>
        </div>
      ) : (
        dueDateField
      )}
    </>
  )
}
