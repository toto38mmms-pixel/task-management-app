import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

const card = (id: number, listId: number, title: string): Card => ({
  id, listId, title, description: null, priority: null, dueDate: null, dueComplete: false, position: id,
})

// リスト名を固定で書いていないことを確かめるため、初期の3リストとは違う名前を使う
const board: Board = {
  id: 1,
  name: 'ボード',
  lists: [
    { id: 1, name: 'アイデア', position: 0, cards: [card(1, 1, '一番上'), card(2, 1, '二番目')] },
    { id: 2, name: 'レビュー待ち', position: 1, cards: [] },
  ],
}

const stubFetch = (response: () => Promise<Response>) => {
  const fetchMock = vi.fn().mockImplementation(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('App', () => {
  it('API が返す順にリストとカードを表示する', async () => {
    const fetchMock = stubFetch(async () => new Response(JSON.stringify(board)))

    render(<App />)

    const lists = await screen.findAllByRole('region')
    expect(lists.map((l) => l.getAttribute('aria-label'))).toEqual(['アイデア', 'レビュー待ち'])
    expect(within(lists[0]).getAllByRole('listitem').map((c) => c.firstChild?.textContent)).toEqual(['一番上', '二番目'])
    expect(within(lists[1]).queryAllByRole('listitem')).toHaveLength(0)
    expect(fetchMock).toHaveBeenCalledWith('/api/board', expect.anything())
  })

  it('サーバーがエラーを返したらメッセージを表示する', async () => {
    stubFetch(async () => new Response('', { status: 500 }))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('ボードの取得に失敗しました')
  })

  it('サーバーに接続できなければメッセージを表示する', async () => {
    stubFetch(async () => {
      throw new TypeError('Failed to fetch')
    })

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('ボードの取得に失敗しました')
  })
})
