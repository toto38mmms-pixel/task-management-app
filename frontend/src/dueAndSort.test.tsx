import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { isOverdue, localDate } from './due'
import type { Board, Card } from './types'

const card = (id: number, title: string, changes: Partial<Card> = {}): Card => ({
  id, listId: 1, title, description: null, priority: null, dueDate: null, dueComplete: false, position: id - 1,
  ...changes,
})
const boardOf = (...cards: Card[]): Board => ({
  id: 1,
  name: 'ボード',
  // リスト名が「完了」でも、完了チェックがなければ期限切れになる
  lists: [{ id: 1, name: '完了', position: 0, cards }],
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const late = card(1, '設計', { dueDate: '2000-01-01' })
const other = card(2, '買い物')

/** save は保存の API の応答 */
async function renderApp(save: () => Response) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === undefined ? json(boardOf(late, other)) : save(),
  )
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('search')
  return () =>
    fetchMock.mock.calls
      .filter(([, init]) => init?.method !== undefined)
      .map(([url, init]) => [init!.method, url, init!.body])
}

const titles = () => screen.getAllByRole('listitem').map((item) => item.querySelector('.card > div')?.textContent)

describe('期限切れの判定', () => {
  it('今日より前で未完了のときだけ期限切れにする', () => {
    const due = (dueDate: string | null, dueComplete = false) =>
      isOverdue(card(1, '設計', { dueDate, dueComplete }), '2026-12-10')

    expect(due('2026-12-09')).toBe(true)
    expect(due('2026-12-10')).toBe(false)
    expect(due('2026-12-09', true)).toBe(false)
    expect(due(null)).toBe(false)
  })

  it('今日は PC の日付にする', () => {
    expect(localDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
  })
})

describe('完了チェック', () => {
  it('付けると保存して、期限切れ表示をやめる', async () => {
    const calls = await renderApp(() => json(boardOf({ ...late, dueComplete: true }, other)))
    expect(screen.getByText(/期限切れ/)).toBeInTheDocument()

    fireEvent.click(screen.getByText('設計'))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '完了' }))

    await waitFor(() => expect(within(dialog).getByRole('checkbox', { name: '完了' })).toBeChecked())
    expect(screen.queryByText(/期限切れ/)).not.toBeInTheDocument()
    expect(calls()).toEqual([['PUT', '/api/cards/1/due-complete', '{"dueComplete":true}']])
  })

  it('保存に失敗したら、チェックを付けずに理由を表示する', async () => {
    await renderApp(() => json({}, 500))

    fireEvent.click(screen.getByText('設計'))
    fireEvent.click(screen.getByRole('checkbox', { name: '完了' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(screen.getByRole('checkbox', { name: '完了' })).not.toBeChecked()
  })
})

describe('並べ替え', () => {
  const sort = (option: string) => {
    fireEvent.click(screen.getByRole('button', { name: '「完了」を並べ替え' }))
    fireEvent.click(screen.getByRole('button', { name: option }))
  }

  it('選んだ順を保存して、返ってきた順番で表示する', async () => {
    const calls = await renderApp(() => json(boardOf(other, late)))

    sort('優先度 → 期限')

    await waitFor(() => expect(titles()).toEqual(['買い物', '設計']))
    expect(calls()).toEqual([['POST', '/api/lists/1/sort', '{"by":"priorityThenDueDate"}']])
  })

  it('保存に失敗したら、順番を変えずにエラーを表示する', async () => {
    await renderApp(() => json({}, 500))

    sort('期限順')

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(titles()).toEqual(['設計', '買い物'])
  })
})
