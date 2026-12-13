import type { Board, Card } from './types'

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  // fetch は 404 や 500 でも例外にならないので、自分で確認する
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return (await response.json()) as T
}

export function fetchBoard(signal?: AbortSignal): Promise<Board> {
  return getJson<Board>('/api/board', signal)
}

/** 検索条件。空文字は「指定しない」を表す */
export type SearchCondition = {
  keyword: string
  priority: string
  listId: string
}

export function searchCards(condition: SearchCondition, signal?: AbortSignal): Promise<Card[]> {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(condition)) {
    const trimmed = value.trim()
    if (trimmed !== '') params.set(name, trimmed)
  }
  return getJson<Card[]>(`/api/cards/search?${params}`, signal)
}
