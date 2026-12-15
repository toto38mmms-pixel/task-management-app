import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

const card = (id: number, listId: number, title: string, extra: Partial<Card> = {}): Card => ({
  id, listId, title, description: null, priority: null, dueDate: null, dueComplete: false, position: id,
  ...extra,
})

const design = card(1, 1, '設計', { priority: 1, dueDate: '2026-12-05' })
const other = card(2, 1, '買い物')
const review = card(3, 2, '設計レビュー')

const board: Board = {
  id: 1,
  name: 'ボード',
  lists: [
    { id: 1, name: '未着手', position: 0, cards: [design, other] },
    { id: 2, name: '進行中', position: 1, cards: [review] },
  ],
}

const json = (body: unknown) => new Response(JSON.stringify(body))

/** /api/board はボードを返し、検索は search の結果を返す */
async function renderApp(search: (url: string) => Promise<Response>) {
  const fetchMock = vi.fn((url: string) => (url === '/api/board' ? Promise.resolve(json(board)) : search(url)))
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('search')
  return fetchMock
}

const titles = (listName: string) =>
  within(screen.getByRole('region', { name: listName }))
    .queryAllByRole('listitem')
    .map((item) => item.firstChild?.firstChild?.textContent)

// ドラッグ&ドロップの読み上げ用にも status があるので、文で探す
const STATUS = /^(検索結果:|一致するカードはありません)/
const findStatus = () => screen.findByText(STATUS)

const type = (keyword: string) =>
  fireEvent.change(screen.getByLabelText('キーワード'), { target: { value: keyword } })
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('カード検索', () => {
  it('指定した条件だけを送り、一致したカードをリストごとに表示する', async () => {
    const fetchMock = await renderApp(async () => json([design, review]))

    type(' 設計 ')
    fireEvent.change(screen.getByLabelText('優先度'), { target: { value: '1' } })
    click('検索')

    expect(await findStatus()).toHaveTextContent('検索結果: 2件')
    expect(titles('未着手')).toEqual(['設計'])
    expect(titles('進行中')).toEqual(['設計レビュー'])
    expect(fetchMock.mock.calls[1][0]).toBe('/api/cards/search?keyword=%E8%A8%AD%E8%A8%88&priority=1')
  })

  it('リストで絞り込める', async () => {
    const fetchMock = await renderApp(async () => json([review]))

    fireEvent.change(screen.getByLabelText('リスト'), { target: { value: '2' } })
    click('検索')

    await findStatus()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/cards/search?listId=2')
    expect(titles('未着手')).toEqual([])
    expect(titles('進行中')).toEqual(['設計レビュー'])
  })

  it('優先度と期限を表示する', async () => {
    await renderApp(async () => json([]))

    expect(screen.getByText('優先度 高')).toBeInTheDocument()
    expect(screen.getByText('📅 12/5')).toBeInTheDocument()
  })

  it('0件ならメッセージを表示し、クリアで全件に戻る', async () => {
    await renderApp(async () => json([]))

    type('なし')
    click('検索')
    expect(await findStatus()).toHaveTextContent('一致するカードはありません')
    expect(titles('未着手')).toEqual([])

    click('クリア')
    expect(screen.queryByText(STATUS)).not.toBeInTheDocument()
    expect(screen.getByLabelText('キーワード')).toHaveValue('')
    expect(titles('未着手')).toEqual(['設計', '買い物'])
  })

  it('検索に失敗したらメッセージを表示し、表示は変えない', async () => {
    await renderApp(async () => new Response('', { status: 500 }))

    type('設計')
    click('検索')

    expect(await screen.findByRole('alert')).toHaveTextContent('検索に失敗しました')
    expect(titles('未着手')).toEqual(['設計', '買い物'])
  })

  it('前の検索の応答が後から届いても上書きしない', async () => {
    const resolvers: ((response: Response) => void)[] = []
    await renderApp(() => new Promise((resolve) => resolvers.push(resolve)))

    type('買い物')
    click('検索')
    type('レビュー')
    click('検索')
    resolvers[1](json([review]))
    await findStatus()
    // 古い応答の処理が終わるまで待ってから確認する
    await act(async () => {
      resolvers[0](json([other]))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    expect(titles('進行中')).toEqual(['設計レビュー'])
    expect(titles('未着手')).toEqual([])
  })

  it('日本語の変換確定の Enter は打ち消す', async () => {
    await renderApp(async () => json([]))
    const input = screen.getByLabelText('キーワード')

    // fireEvent は preventDefault されると false を返す
    expect(fireEvent.keyDown(input, { key: 'Enter', isComposing: true })).toBe(false)
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true)
  })
})
