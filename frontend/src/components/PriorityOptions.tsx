import { PRIORITY } from '../types'

/** 優先度の選択肢(高・中・低)。select の中で使う */
export default function PriorityOptions() {
  return Object.entries(PRIORITY).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ))
}
