import { useState, type FormEvent } from 'react'
import type { SearchCondition } from '../api'
import { ignoreImeEnter } from '../ime'
import type { BoardList } from '../types'

const EMPTY: SearchCondition = { keyword: '', priority: '', listId: '' }

type Props = {
  lists: BoardList[]
  onSearch: (condition: SearchCondition) => void
  onClear: () => void
}

export default function SearchForm({ lists, onSearch, onClear }: Props) {
  const [condition, setCondition] = useState(EMPTY)

  const change = (name: keyof SearchCondition, value: string) =>
    setCondition((current) => ({ ...current, [name]: value }))

  // 選んでいたリストが削除されたら「すべて」に戻す
  const listId = lists.some((list) => String(list.id) === condition.listId) ? condition.listId : ''

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch({ ...condition, listId })
  }

  const clear = () => {
    setCondition(EMPTY)
    onClear()
  }

  return (
    // <search> 要素は React 18 が認識せず警告になるので、role を使う
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    <form className="search-form" role="search" onSubmit={submit}>
      <label>
        キーワード
        <input
          type="text"
          value={condition.keyword}
          onChange={(e) => change('keyword', e.target.value)}
          onKeyDown={ignoreImeEnter}
          placeholder="タイトル・説明"
        />
      </label>
      <label>
        優先度
        <select value={condition.priority} onChange={(e) => change('priority', e.target.value)}>
          <option value="">すべて</option>
          <option value="1">高</option>
          <option value="2">中</option>
          <option value="3">低</option>
        </select>
      </label>
      <label>
        リスト
        <select value={listId} onChange={(e) => change('listId', e.target.value)}>
          <option value="">すべて</option>
          {lists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn primary">検索</button>
      <button type="button" className="btn" onClick={clear}>クリア</button>
    </form>
  )
}
