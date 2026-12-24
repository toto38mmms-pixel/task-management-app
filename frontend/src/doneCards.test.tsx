import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

const card = (id: number, title: string, dueComplete = false): Card => ({
  id, listId: 1, title, description: null, priority: null, dueDate: '2026-12-01', dueComplete, position: id - 1,
})
const open = card(1, '設計')
const done = card(2, '買い物', true)
const boardOf = (...cards: Card[]): Board => ({
  id: 1, name: 'ボード', lists: [{ id: 1, name: '未着手', position: 0, cards }],
})
const json = (body: unknown) => new Response(JSON.stringify(body))

/** saved は完了チェックを保存したあとのボード */
async function renderApp(initial: Board, saved: Board = initial) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method !== undefined) return json(saved)
    return json(url.startsWith('/api/cards/search') ? [done] : initial)
  }))
  render(<App />)
  await screen.findByRole('search')
}

const toggle = () => screen.getByRole('button', { name: /完了 \(1\)/ })

describe('完了にしたカード', () => {
  it('最初は隠れていて、開くと見え、もう一度押すと隠れる', async () => {
    await renderApp(boardOf(open, done))

    expect(screen.getByText('設計')).toBeInTheDocument()
    expect(screen.queryByText('買い物')).not.toBeInTheDocument()

    fireEvent.click(toggle())
    expect(screen.getByText('買い物')).toBeInTheDocument()

    fireEvent.click(toggle())
    expect(screen.queryByText('買い物')).not.toBeInTheDocument()
  })

  it('チェックを付けると完了に移り、外すと戻る', async () => {
    await renderApp(boardOf(open), boardOf({ ...open, dueComplete: true }))
    expect(screen.queryByRole('button', { name: /完了 \(/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('設計'))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '完了' }))

    expect(await screen.findByRole('button', { name: /完了 \(1\)/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('検索中は、条件に合う完了カードを開いて表示する', async () => {
    await renderApp(boardOf(open, done))

    fireEvent.change(screen.getByLabelText('キーワード'), { target: { value: '買い物' } })
    fireEvent.click(screen.getByRole('button', { name: '検索' }))

    expect(await screen.findByText('検索結果: 1件')).toBeInTheDocument()
    expect(screen.getByText('買い物')).toBeInTheDocument()
  })
})
