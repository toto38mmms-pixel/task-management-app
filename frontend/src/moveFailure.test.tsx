import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board } from './types'

// jsdom ではドラッグを再現できないので、ボードを「1枚目を進行中へ移す」ボタン付きの表示に置き換える
vi.mock('./components/Board', () => ({
  default: ({ board, onMoveCard }: { board: Board; onMoveCard: (id: number, listId: number, position: number) => void }) => (
    <>
      <button type="button" onClick={() => onMoveCard(1, 2, 0)}>移動</button>
      {board.lists.map((list) => (
        <section key={list.id} aria-label={list.name}>
          {list.cards.map((card) => card.title).join()}
        </section>
      ))}
    </>
  ),
}))

const design = { id: 1, listId: 1, title: '設計', description: null, priority: null, dueDate: null, dueComplete: false, position: 0 }
const boardWith = (listId: number): Board => ({
  id: 1,
  name: 'ボード',
  lists: [1, 2].map((id) => ({
    id,
    name: id === 1 ? '未着手' : '進行中',
    position: id - 1,
    cards: id === listId ? [{ ...design, listId }] : [],
  })),
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** 移動は失敗させる。そのあとのボード取得は reload の結果を返す */
async function move(reload: () => Response) {
  let loaded = false
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') return json({}, 500)
    if (loaded) return reload()
    loaded = true
    return json(boardWith(1))
  }))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: '移動' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
}

const list = (name: string) => within(screen.getByRole('region', { name }))

describe('移動の保存に失敗した場合', () => {
  it('DB で移動されていたら、その並びを表示する', async () => {
    await move(() => json(boardWith(2)))

    expect(list('進行中').getByText('設計')).toBeInTheDocument()
  })

  it('ボードも取り直せなければ、元の位置に戻す', async () => {
    await move(() => json({}, 500))

    expect(list('未着手').getByText('設計')).toBeInTheDocument()
  })
})
