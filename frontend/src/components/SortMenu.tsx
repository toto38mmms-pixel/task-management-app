import { useCallback, useState } from 'react'
import type { SortBy } from '../api'
import { useCloseOnOutside } from '../hooks/useCloseOnOutside'

const OPTIONS: [SortBy, string][] = [
  ['priority', '優先度順'],
  ['dueDate', '期限順'],
  ['priorityThenDueDate', '優先度 → 期限'],
]

type Props = {
  name: string
  disabled: boolean
  onSort: (by: SortBy) => void
}

/** リストの「↕ 並べ替え」ボタン。選んだ順に1回だけ並べ替える */
export default function SortMenu({ name, disabled, onSort }: Props) {
  const [opened, setOpened] = useState(false)
  const close = useCallback(() => setOpened(false), [])
  const ref = useCloseOnOutside(opened, close)

  return (
    // Esc は中のボタンから伝わってくるので、まとめて受け取る
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="list-menu" ref={ref} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <button
        type="button"
        className="icon-btn sort-btn"
        aria-label={`「${name}」を並べ替え`}
        aria-expanded={opened}
        disabled={disabled}
        onClick={() => setOpened(!opened)}
      >
        ↕ 並べ替え
      </button>
      {opened && (
        <div className="list-menu-items">
          {OPTIONS.map(([by, label]) => (
            <button
              key={by}
              type="button"
              onClick={() => {
                close()
                onSort(by)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
