import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

const card = (id: number, title: string, position: number): Card => ({
  id, listId: 1, title, description: null, priority: null, dueDate: null, dueComplete: false, position,
})

const boardOf = (...cards: Card[]): Board => ({
  id: 1,
  name: 'ボード',
  lists: [{ id: 1, name: '未着手', position: 0, cards }],
})
const before = boardOf(card(1, '設計', 0))
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const lost = () => {
  throw new TypeError('Failed to fetch')
}

/** 保存の呼び出しは response で失敗させる。そのとき DB の内容は after になっている */
async function renderApp(after: Board, response: () => Response = lost) {
  let saved = before
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === undefined) return json(saved)
    saved = after
    return response()
  }))
  render(<App />)
  await screen.findByRole('search')
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const type = (value: string) => fireEvent.change(screen.getByLabelText('カードのタイトル'), { target: { value } })
const list = () => within(screen.getByRole('region', { name: '未着手' }))

describe('保存の応答を受け取れなかった場合', () => {
  it('追加: DB に保存されていたカードを画面にも出し、エラーを表示する', async () => {
    await renderApp(boardOf(card(1, '設計', 0), card(2, '牛乳を買う', 1)))

    click('+ カード追加')
    type('牛乳を買う')
    click('追加')

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(list().getByRole('button', { name: '牛乳を買う' })).toBeInTheDocument()
  })

  it('成功の応答が壊れていても、同じ扱いにする', async () => {
    await renderApp(boardOf(card(1, '設計', 0), card(2, '牛乳を買う', 1)), () => new Response('<html>'))

    click('+ カード追加')
    type('牛乳を買う')
    click('追加')

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(list().getByRole('button', { name: '牛乳を買う' })).toBeInTheDocument()
  })

  it('更新: DB に保存されていた内容を画面に反映し、エラーを表示する', async () => {
    await renderApp(boardOf(card(1, '詳細設計', 0)))

    click('設計')
    click('編集')
    type('詳細設計')
    click('保存')

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(list().getByRole('button', { name: '詳細設計' })).toBeInTheDocument()
  })

  it('更新: カードがすでに削除されていたら、画面から消してモーダルを閉じる', async () => {
    await renderApp(boardOf(), () => json({ detail: 'カードが見つかりません' }, 404))

    click('設計')
    click('編集')
    type('詳細設計')
    click('保存')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('alert')).toHaveTextContent('カードが見つかりません')
    expect(screen.queryByRole('button', { name: '設計' })).not.toBeInTheDocument()
  })
})
