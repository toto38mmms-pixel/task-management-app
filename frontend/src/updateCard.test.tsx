import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { boardWithMovedCard } from './board'
import type { Board, Card } from './types'

const card = (id: number, listId: number, title: string, position: number): Card => ({
  id, listId, title, description: null, priority: null, dueDate: null, dueComplete: false, position,
})

const board: Board = {
  id: 1,
  name: 'ボード',
  lists: [
    { id: 1, name: '未着手', position: 0, cards: [card(1, 1, '設計', 0), card(2, 1, '買い物', 1)] },
    { id: 2, name: '進行中', position: 1, cards: [card(3, 2, 'レビュー', 0)] },
  ],
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** 更新の API を、サーバーと同じように反映して返す。fail を指定した URL は失敗させる */
async function renderApp(fail?: { url: string; response: () => Response }) {
  let saved = board
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/board') return json(saved)
    if (url === fail?.url) return fail.response()
    const { listId, position, ...fields } = JSON.parse(init!.body as string)
    const id = Number(url.split('/')[3])
    if (listId !== undefined) saved = boardWithMovedCard(saved, id, listId, position ?? Infinity)
    saved = {
      ...saved,
      lists: saved.lists.map((list) => ({
        ...list,
        cards: list.cards.map((c) => (c.id === id ? { ...c, ...fields } : c)),
      })),
    }
    return json(saved)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('search')
  /** 保存の呼び出しを [URL, 本文] の形で返す */
  return () =>
    fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'PUT')
      .map(([url, init]) => [url, JSON.parse(init!.body as string)])
}

const titles = (name: string) =>
  within(screen.getByRole('region', { name }))
    .queryAllByRole('listitem')
    .map((item) => item.firstChild?.firstChild?.textContent)
const viewCard = (title: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${title}`) }))
const edit = () => fireEvent.click(screen.getByRole('button', { name: '編集' }))
/** カードを開いて、編集の画面にする */
const openCard = (title: string) => {
  viewCard(title)
  edit()
}
const dialog = () => screen.queryByRole('dialog')
const field = (label: string) => within(dialog()!).getByLabelText(label)
const choose = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: '保存' }))
const closed = () => waitFor(() => expect(dialog()).not.toBeInTheDocument())

describe('カードの更新', () => {
  it('タイトルを変更して保存すると、ボードに反映される', async () => {
    const puts = await renderApp()

    openCard('設計')
    choose('カードのタイトル', '  詳細設計  ')
    submit()

    await closed()
    expect(puts()).toEqual([['/api/cards/1', { title: '詳細設計', description: null, priority: null, dueDate: null }]])
    expect(titles('未着手')).toEqual(['詳細設計', '買い物'])
  })

  it('タイトルが空・101文字以上なら、送らずにエラーを表示する', async () => {
    const puts = await renderApp()

    openCard('設計')
    choose('カードのタイトル', '  ')
    submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('タイトルを入力')
    choose('カードのタイトル', 'あ'.repeat(101))
    submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('100文字以内')
    expect(puts()).toHaveLength(0)
  })

  it('カードをクリックすると内容の確認だけができ、「編集」を押すまで変更できない', async () => {
    await renderApp()

    viewCard('買い物')

    expect(dialog()).toHaveAccessibleName('カードの内容')
    expect(within(dialog()!).getByText('買い物')).toBeInTheDocument()
    expect(within(dialog()!).getByText('未着手')).toBeInTheDocument()
    expect(within(dialog()!).queryByRole('textbox')).not.toBeInTheDocument()
    expect(within(dialog()!).queryByRole('combobox')).not.toBeInTheDocument()
    expect(within(dialog()!).queryByRole('button', { name: '保存' })).not.toBeInTheDocument()

    edit()
    expect(dialog()).toHaveAccessibleName('カードを更新')
  })

  it('「編集」を押すと、今の内容が入った更新モーダルになる', async () => {
    await renderApp()

    openCard('買い物')

    expect(dialog()).toHaveAccessibleName('カードを更新')
    expect(field('カードのタイトル')).toHaveValue('買い物')
    expect(field('ステータス')).toHaveValue('1')
    expect(field('メモ')).toHaveValue('')
    expect(screen.queryByLabelText('順番')).not.toBeInTheDocument()
    expect(field('優先度')).toHaveValue('')
    expect(field('期限')).toHaveValue('')
  })

  it('優先度と期限を保存して、ボードに表示する', async () => {
    const puts = await renderApp()

    openCard('設計')
    choose('優先度', '1')
    choose('期限', '2026-12-20')
    submit()

    await closed()
    // 移動していないときは、listId と position を送らない
    expect(puts()).toEqual([['/api/cards/1', { title: '設計', description: null, priority: 1, dueDate: '2026-12-20' }]])
    expect(screen.getByText('優先度 高')).toBeInTheDocument()
    expect(screen.getByText('📅 12/20')).toBeInTheDocument()
  })

  it('期限を消せる', async () => {
    const puts = await renderApp()
    openCard('設計')
    choose('期限', '2026-12-20')
    submit()
    await closed()

    openCard('設計')
    fireEvent.click(screen.getByRole('button', { name: '期限を消す' }))
    submit()

    await closed()
    expect(puts()[1]).toEqual(['/api/cards/1', { title: '設計', description: null, priority: null, dueDate: null }])
    expect(screen.queryByText('📅 12/20')).not.toBeInTheDocument()
  })

  it('ステータス・メモ・優先度・期限を、1回の呼び出しでまとめて保存する', async () => {
    const puts = await renderApp()

    openCard('設計')
    choose('ステータス', '2')
    choose('メモ', '  画面の構成を決める  ')
    choose('優先度', '2')
    choose('期限', '2026-12-20')
    submit()

    await closed()
    // 移動先のリストの末尾に入る(順番は送らない)
    expect(puts()).toEqual([
      ['/api/cards/1', { title: '設計', description: '画面の構成を決める', priority: 2, dueDate: '2026-12-20', listId: 2 }],
    ])
    expect(titles('未着手')).toEqual(['買い物'])
    expect(titles('進行中')).toEqual(['レビュー', '設計'])
    expect(screen.getByText('優先度 中')).toBeInTheDocument()
    expect(screen.getByText('画面の構成を決める')).toBeInTheDocument()
  })

  it('メモを保存し、消すこともできる', async () => {
    const puts = await renderApp()

    openCard('設計')
    choose('メモ', '詳しい内容')
    submit()
    await closed()
    expect(screen.getByText('詳しい内容')).toBeInTheDocument()

    openCard('設計')
    expect(field('メモ')).toHaveValue('詳しい内容')
    choose('メモ', '')
    submit()

    await closed()
    expect(puts().map(([, body]) => (body as { description: string | null }).description)).toEqual(['詳しい内容', null])
    expect(screen.queryByText('詳しい内容')).not.toBeInTheDocument()
  })

  it('1001文字以上のメモは保存しない', async () => {
    const puts = await renderApp()

    openCard('設計')
    choose('メモ', 'あ'.repeat(1001))
    submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('1000文字以内')
    expect(puts()).toEqual([])
    expect(dialog()).toBeInTheDocument()
  })

  it('何も変えなければ保存の API を呼ばずに閉じる', async () => {
    const puts = await renderApp()

    openCard('設計')
    submit()

    await closed()
    expect(puts()).toEqual([])
  })

  it('キャンセルすると、ボードは変わらない', async () => {
    const puts = await renderApp()

    openCard('設計')
    choose('優先度', '1')
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }))

    expect(dialog()).not.toBeInTheDocument()
    expect(puts()).toEqual([])
    expect(screen.queryByText('優先度 高')).not.toBeInTheDocument()
  })

  it.each([
    ['上限で断られた', 409, { detail: '1つのリストに追加できるカードは100枚までです' }, '100枚までです'],
    ['サーバーでエラーになった', 500, {}, '保存に失敗しました'],
  ])('%sら、ボードは保存前のままでエラーを表示し、入力は残す', async (_, status, body, message) => {
    await renderApp({ url: '/api/cards/1', response: () => json(body, status) })

    openCard('設計')
    choose('ステータス', '2')
    choose('優先度', '1')
    choose('期限', '2026-12-20')
    submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(titles('未着手')).toEqual(['設計', '買い物'])
    expect(titles('進行中')).toEqual(['レビュー'])
    expect(screen.queryByText('優先度 高', { selector: '.pri' })).not.toBeInTheDocument()
    expect(screen.queryByText('📅 12/20')).not.toBeInTheDocument()
    expect(field('優先度')).toHaveValue('1')
  })

  it('検索中の更新も、表示に反映する', async () => {
    const puts = await renderApp({ url: '/api/cards/search?keyword=x', response: () => json([board.lists[0].cards[0]]) })
    fireEvent.change(screen.getByLabelText('キーワード'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: '検索' }))
    await screen.findByText('検索結果: 1件')

    openCard('設計')
    choose('ステータス', '2')
    submit()

    await closed()
    expect(puts()).toHaveLength(1)
    expect(titles('進行中')).toEqual(['設計'])
  })
})

describe('boardWithMovedCard', () => {
  const ids = (result: Board) => result.lists.map((list) => list.cards.map((c) => [c.id, c.listId, c.position]))

  it('移動元と移動先の順番を振り直す', () => {
    expect(ids(boardWithMovedCard(board, 1, 2, 0))).toEqual([
      [[2, 1, 0]],
      [[1, 2, 0], [3, 2, 1]],
    ])
    expect(ids(boardWithMovedCard(board, 2, 1, 0))[0]).toEqual([[2, 1, 0], [1, 1, 1]])
  })
})
