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

/** カードを追加し、DB に保存されたカードを返す。失敗したら、画面に表示できる文のエラーを投げる */
export async function createCard(listId: number, title: string): Promise<Card> {
  const failure = '保存に失敗しました。再読み込みして確認してください。'
  let response: Response
  try {
    response = await fetch('/api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listId, title }),
    })
  } catch {
    throw new Error(failure)
  }
  if (!response.ok) {
    // 入力や上限のエラー(4xx)は、サーバーが理由を detail で返す
    const problem = response.status < 500 ? await response.json().catch(() => null) : null
    throw new Error(problem?.detail ?? failure)
  }
  return (await response.json()) as Card
}
