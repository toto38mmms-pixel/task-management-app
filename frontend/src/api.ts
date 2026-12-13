import type { Board } from './types'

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
