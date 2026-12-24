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
async function renderApp(after: Board, response: () => Response = lost, initial: Board = before) {
  let saved = initial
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

  it('追加: 追加先のリストが削除されていたら、画面から消して理由を表示する', async () => {
    await renderApp({ ...before, lists: [] }, () => json({ detail: 'リストが見つかりません' }, 404))

    click('+ カード追加')
    type('牛乳を買う')
    click('追加')

    expect(await screen.findByRole('alert')).toHaveTextContent('リストが見つかりません')
    expect(screen.queryByRole('region', { name: '未着手' })).not.toBeInTheDocument()
  })

  it('完了チェック: カードがすでに削除されていたら、画面から消してモーダルを閉じる', async () => {
    const dated = { ...card(1, '設計', 0), dueDate: '2026-12-01' }
    await renderApp(boardOf(), () => json({ detail: 'カードが見つかりません' }, 404), boardOf(dated))

    click(/^設計/)
    fireEvent.click(screen.getByRole('checkbox', { name: '完了' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('alert')).toHaveTextContent('カードが見つかりません')
    expect(screen.queryByRole('button', { name: /^設計/ })).not.toBeInTheDocument()
  })

  it('リストの追加: DB に保存されていたリストを画面にも出し、エラーを表示する', async () => {
    const added = { id: 2, name: '保留', position: 1, cards: [] }
    await renderApp({ ...before, lists: [...before.lists, added] })

    click('+ リストを追加')
    fireEvent.change(screen.getByLabelText('新しいリスト名'), { target: { value: '保留' } })
    click('追加')

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(screen.getByRole('region', { name: '保留' })).toBeInTheDocument()
  })
})
