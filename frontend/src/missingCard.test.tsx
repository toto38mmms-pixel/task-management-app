import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import App from './App'
import type { Board } from './types'

const card = { id: 1, listId: 1, title: '設計', description: null, priority: null, dueDate: null, dueComplete: false, position: 0 }
const board: Board = { id: 1, name: 'ボード', lists: [{ id: 1, name: '未着手', position: 0, cards: [card] }] }
const json = (body: unknown) => new Response(JSON.stringify(body))
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

it('開いているカードが画面からなくなってから保存すると、モーダルを閉じて理由を表示する', async () => {
  // リスト名の変更の応答を遅らせて、カードを開いている間に、ボードからそのカードがなくなる状況を作る
  let respond: (response: Response) => void = () => undefined
  const fetchMock = vi.fn((url: string) =>
    url === '/api/board'
      ? Promise.resolve(json(board))
      : new Promise<Response>((resolve) => {
          respond = resolve
        }),
  )
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('search')

  click('「未着手」のメニュー')
  click('名前を変更')
  fireEvent.change(screen.getByLabelText('リスト名'), { target: { value: '作業中' } })
  click('保存')
  click(/^設計/)
  click('編集')
  respond(json({ ...board, lists: [{ ...board.lists[0], name: '作業中', cards: [] }] }))
  await screen.findByRole('region', { name: '作業中' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'リスト名を変更' })).not.toBeInTheDocument())

  click('保存')

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByRole('alert')).toHaveTextContent('カードが見つかりません')
  // 保存の API は呼ばない(呼んだのはボードの取得と、リスト名の変更だけ)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
