import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

const card = (id: number, listId: number, title: string): Card => ({
  id, listId, title, description: null, priority: null, dueDate: null, dueComplete: false, position: id,
})

const board: Board = {
  id: 1,
  name: 'ボード',
  lists: [
    { id: 1, name: '未着手', position: 0, cards: [card(1, 1, '設計')] },
    { id: 2, name: '進行中', position: 1, cards: [] },
  ],
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** /api/board はボードを返し、追加は create、検索は空の結果を返す */
async function renderApp(create: () => Promise<Response>) {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
    if (url === '/api/board') return Promise.resolve(json(board))
    if (url === '/api/cards') return create()
    return Promise.resolve(json([]))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('search')
  const posts = () => fetchMock.mock.calls.filter(([url]) => url === '/api/cards')
  return posts
}

const list = (name = '未着手') => within(screen.getByRole('region', { name }))
const titles = (name?: string) => list(name).queryAllByRole('listitem').map((item) => item.firstChild?.textContent)
const open = (name?: string) => fireEvent.click(list(name).getByRole('button', { name: '+ カード追加' }))
const input = () => screen.getByLabelText('カードのタイトル')
const type = (title: string) => fireEvent.change(input(), { target: { value: title } })
const add = () => fireEvent.click(screen.getByRole('button', { name: '追加' }))
const dialog = () => screen.queryByRole('dialog')

describe('カード追加', () => {
  it('入力したタイトルを送り、保存されたカードをリストの末尾に表示する', async () => {
    const posts = await renderApp(async () => json(card(2, 1, '牛乳を買う'), 201))

    open()
    type(' 牛乳を買う ')
    add()

    await waitFor(() => expect(titles()).toEqual(['設計', '牛乳を買う']))
    expect(posts()).toHaveLength(1)
    expect(posts()[0][1]?.method).toBe('POST')
    expect(JSON.parse(posts()[0][1]?.body as string)).toEqual({ listId: 1, title: '牛乳を買う', description: null, priority: null, dueDate: null })
    // 追加できたらモーダルを閉じて、ボードを見せる
    expect(dialog()).not.toBeInTheDocument()
  })

  it('メモを入力すると、タイトルと一緒に送る', async () => {
    const posts = await renderApp(async () => json(card(2, 1, '牛乳を買う'), 201))

    open()
    type('牛乳を買う')
    fireEvent.change(screen.getByLabelText('メモ'), { target: { value: ' 低脂肪のもの ' } })
    add()

    await waitFor(() => expect(dialog()).not.toBeInTheDocument())
    expect(JSON.parse(posts()[0][1]?.body as string)).toEqual({ listId: 1, title: '牛乳を買う', description: '低脂肪のもの', priority: null, dueDate: null })
  })

  it('1001文字以上のメモは送らない', async () => {
    const posts = await renderApp(async () => json({}, 201))

    open()
    type('牛乳を買う')
    fireEvent.change(screen.getByLabelText('メモ'), { target: { value: 'あ'.repeat(1001) } })
    add()

    expect(await screen.findByRole('alert')).toHaveTextContent('1000文字以内')
    expect(posts()).toHaveLength(0)
  })

  it('押すと登録モーダルが開き、リストはボタンのあったリストが選ばれている', async () => {
    await renderApp(async () => json({}, 201))

    expect(dialog()).not.toBeInTheDocument()
    open('進行中')
    expect(dialog()).toHaveAccessibleName('カードを追加')
    expect(within(dialog()!).getByLabelText('リスト')).toHaveValue('2')
  })

  it('リスト・優先度・期限を選んで追加でき、選んだリストの末尾に表示される', async () => {
    const posts = await renderApp(async () => json({ ...card(2, 2, '牛乳を買う'), priority: 1, dueDate: '2026-12-31' }, 201))

    open()
    type('牛乳を買う')
    fireEvent.change(within(dialog()!).getByLabelText('リスト'), { target: { value: '2' } })
    fireEvent.change(within(dialog()!).getByLabelText('優先度'), { target: { value: '1' } })
    fireEvent.change(within(dialog()!).getByLabelText('期限'), { target: { value: '2026-12-31' } })
    add()

    await waitFor(() => expect(dialog()).not.toBeInTheDocument())
    expect(JSON.parse(posts()[0][1]?.body as string)).toEqual({
      listId: 2, title: '牛乳を買う', description: null, priority: 1, dueDate: '2026-12-31',
    })
    expect(titles('進行中')).toEqual(['牛乳を買う優先度 高📅 12/31'])
  })

  it('空と101文字以上は送らず、エラーを表示する', async () => {
    const posts = await renderApp(async () => json({}, 201))

    open()
    type('  ')
    add()
    expect(screen.getByRole('alert')).toHaveTextContent('タイトルを入力してください')
    type('あ'.repeat(101))
    add()
    expect(screen.getByRole('alert')).toHaveTextContent('100文字以内で入力してください')
    expect(posts()).toHaveLength(0)
  })

  it('サーバーが断った理由を表示し、入力は残して画面には足さない', async () => {
    await renderApp(async () => json({ detail: 'カードは全体で500枚までです' }, 409))

    open()
    type('501枚目')
    add()

    expect(await screen.findByRole('alert')).toHaveTextContent('カードは全体で500枚までです')
    expect(input()).toHaveValue('501枚目')
    expect(titles()).toEqual(['設計'])
  })

  it('サーバーに接続できなければ、保存に失敗したと表示する', async () => {
    await renderApp(async () => {
      throw new TypeError('Failed to fetch')
    })

    open()
    type('牛乳を買う')
    add()

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(titles()).toEqual(['設計'])
  })

  it('保存中にもう一度送っても1回だけ登録する', async () => {
    let resolve: (response: Response) => void = () => {}
    const posts = await renderApp(() => new Promise((r) => (resolve = r)))

    open()
    type('牛乳を買う')
    add()
    fireEvent.submit(input().closest('form')!)

    expect(posts()).toHaveLength(1)
    resolve(json(card(2, 1, '牛乳を買う'), 201))
    await waitFor(() => expect(titles()).toEqual(['設計', '牛乳を買う']))
  })

  it('✕・キャンセル・Esc で閉じ、入力は残さない', async () => {
    await renderApp(async () => json({}, 201))
    const closers = [
      () => fireEvent.click(screen.getByRole('button', { name: '閉じる' })),
      () => fireEvent.click(screen.getByRole('button', { name: 'キャンセル' })),
      // Esc を押すと、ブラウザは dialog に cancel を送る
      () => fireEvent(dialog()!, new Event('cancel', { cancelable: true })),
    ]

    for (const close of closers) {
      open()
      expect(input()).toHaveValue('')
      type('やめる')
      close()
      expect(dialog()).not.toBeInTheDocument()
    }
  })

  it('検索中に追加したカードも表示し、クリア後も残る', async () => {
    await renderApp(async () => json(card(2, 2, '新しいカード'), 201))

    fireEvent.change(screen.getByLabelText('キーワード'), { target: { value: 'なし' } })
    fireEvent.click(screen.getByRole('button', { name: '検索' }))
    await screen.findByText(/一致するカードはありません/)
    open('進行中')
    type('新しいカード')
    add()

    await waitFor(() => expect(titles('進行中')).toEqual(['新しいカード']))
    fireEvent.click(screen.getByRole('button', { name: 'クリア' }))
    expect(titles('進行中')).toEqual(['新しいカード'])
    expect(titles()).toEqual(['設計'])
  })
})
