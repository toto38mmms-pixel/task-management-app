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

/** 保存する API を呼ぶ。失敗したら、画面に表示できる文のエラーを投げる */
async function save<T>(
  method: 'POST' | 'PUT' | 'DELETE',
  url: string,
  body?: unknown,
  failure = '保存に失敗しました。再読み込みして確認してください。',
): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch {
    throw new Error(failure)
  }
  if (!response.ok) {
    // 入力や上限のエラー(4xx)は、サーバーが理由を detail で返す
    const problem = response.status < 500 ? await response.json().catch(() => null) : null
    throw new Error(problem?.detail ?? failure)
  }
  try {
    return (await response.json()) as T
  } catch {
    // 応答が途中で切れた場合など
    throw new Error(failure)
  }
}

/** 追加するカードの内容 */
export type NewCard = {
  listId: number
  title: string
  description: string | null
  priority: number | null
  dueDate: string | null
}

/** カードを追加し、DB に保存されたカードを返す */
export function createCard(input: NewCard): Promise<Card> {
  return save<Card>('POST', '/api/cards', input)
}

export type CardUpdate = {
  /** 変えるときだけ指定する */
  title?: string
  description: string | null
  priority: number | null
  dueDate: string | null
  /** 別のリストへ移すときだけ指定する(移動先の末尾に入る) */
  listId?: number
}

/**
 * メモ・優先度・期限を置き換え(null は未設定)、listId の指定があれば別のリストへ移す。サーバーは全部まとめて保存するか、
 * 何も保存しないかのどちらか。更新後のボード全体を返す
 */
export function updateCard(id: number, changes: CardUpdate): Promise<Board> {
  return save<Board>('PUT', `/api/cards/${id}`, changes)
}

/** カードを指定のリストの position 番目へ移し、移動後のボード全体を返す */
export function moveCard(id: number, listId: number, position: number): Promise<Board> {
  return save<Board>('PUT', `/api/cards/${id}/move`, { listId, position })
}

/** カードを DB から削除し、削除後のボード全体を返す */
export function deleteCard(id: number): Promise<Board> {
  return save<Board>('DELETE', `/api/cards/${id}`, undefined, '削除に失敗しました。再読み込みして確認してください。')
}

/** 期限の完了チェックを付け外しし、保存後のボード全体を返す */
export function setDueComplete(id: number, dueComplete: boolean): Promise<Board> {
  return save<Board>('PUT', `/api/cards/${id}/due-complete`, { dueComplete })
}

export type SortBy = 'priority' | 'dueDate' | 'priorityThenDueDate'

/** リスト内のカードを並べ替えて保存し、保存後のボード全体を返す */
export function sortCards(listId: number, by: SortBy): Promise<Board> {
  return save<Board>('POST', `/api/lists/${listId}/sort`, { by })
}

/** リストの追加・名前変更・削除。どれも保存後のボード全体を返す */
export function createList(name: string): Promise<Board> {
  return save<Board>('POST', '/api/lists', { name })
}

export function renameList(id: number, name: string): Promise<Board> {
  return save<Board>('PUT', `/api/lists/${id}`, { name })
}

export function deleteList(id: number): Promise<Board> {
  return save<Board>('DELETE', `/api/lists/${id}`, undefined, '削除に失敗しました。再読み込みして確認してください。')
}
