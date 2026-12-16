import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

const card = (id: number, title: string, position: number): Card => ({
  id, listId: 1, title, description: null, priority: null, dueDate: null, dueComplete: false, position,
})

const cards = [card(1, '設計', 0), card(2, '買い物', 1)]
const board: Board = { id: 1, name: 'ボード', lists: [{ id: 1, name: '未着手', position: 0, cards }] }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const deleted = () => json({ ...board, lists: [{ ...board.lists[0], cards: [cards[1]] }] })

async function renderApp(response = deleted, latest = () => board) {
  let loaded = false
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'DELETE') return response()
    if (url !== '/api/board') return json(cards)
    // 1回目は画面を開いたとき、2回目以降は取り直し
    const body = loaded ? latest() : board
    loaded = true
    return json(body)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('search')
  return () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE').map(([url]) => url)
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const openCard = () => click('設計')
const confirm = () => screen.queryByRole('dialog', { name: 'このカードを削除しますか?' })
const confirmClick = (name: string) => fireEvent.click(within(confirm()!).getByRole('button', { name }))

describe('カードの削除', () => {
  it('確認してから削除し、モーダルを閉じてボードから消す', async () => {
    const deletes = await renderApp()

    openCard()
    click('削除')
    expect(confirm()).toHaveTextContent('「設計」を削除します')
    expect(deletes()).toEqual([])
    confirmClick('削除する')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(deletes()).toEqual(['/api/cards/1'])
    expect(screen.queryByText('設計')).not.toBeInTheDocument()
    expect(screen.getByText('買い物')).toBeInTheDocument()
  })

  it('確認でキャンセルすると、削除せず入力を残して更新モーダルに戻る', async () => {
    const deletes = await renderApp()

    openCard()
    click('編集')
    fireEvent.change(screen.getByLabelText('メモ'), { target: { value: '書きかけ' } })
    click('削除')
    confirmClick('キャンセル')

    expect(confirm()).not.toBeInTheDocument()
    expect(screen.getByLabelText('メモ')).toHaveValue('書きかけ')
    expect(deletes()).toEqual([])
  })

  it('削除に失敗したら、カードを残してエラーを表示する', async () => {
    await renderApp(() => json({}, 500))

    openCard()
    click('削除')
    confirmClick('削除する')

    expect(await screen.findByRole('alert')).toHaveTextContent('削除に失敗しました')
    expect(confirm()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '設計' })).toBeInTheDocument()
  })

  it('すでに削除されていたカードは、画面からも消して閉じる', async () => {
    await renderApp(
      () => json({ detail: 'カードが見つかりません' }, 404),
      () => ({ ...board, lists: [{ ...board.lists[0], cards: [cards[1]] }] }),
    )

    openCard()
    click('削除')
    confirmClick('削除する')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByText('設計')).not.toBeInTheDocument()
  })

  it('検索中に削除すると、件数も減る', async () => {
    await renderApp()
    fireEvent.change(screen.getByLabelText('キーワード'), { target: { value: 'x' } })
    click('検索')
    await screen.findByText('検索結果: 2件')

    openCard()
    click('削除')
    confirmClick('削除する')

    expect(await screen.findByText('検索結果: 1件')).toBeInTheDocument()
  })

  it('ゴミ箱アイコンは、カードを開かずに確認を出し、「削除する」で削除する', async () => {
    const deletes = await renderApp()

    click('「設計」を削除')
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(confirm()).toHaveTextContent('「設計」を削除します')
    expect(deletes()).toEqual([])
    confirmClick('削除する')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(deletes()).toEqual(['/api/cards/1'])
    expect(screen.queryByText('設計')).not.toBeInTheDocument()
  })

  it('ゴミ箱アイコンの確認でキャンセルすると、何も削除しない', async () => {
    const deletes = await renderApp()

    click('「設計」を削除')
    confirmClick('キャンセル')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deletes()).toEqual([])
    expect(screen.getByRole('button', { name: '設計' })).toBeInTheDocument()
  })
})
