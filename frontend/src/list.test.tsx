import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Board, Card } from './types'

const card = (id: number, title: string, position: number): Card => ({
  id, listId: 1, title, description: null, priority: null, dueDate: null, dueComplete: false, position,
})

const board: Board = {
  id: 1,
  name: 'ボード',
  lists: [
    { id: 1, name: '未着手', position: 0, cards: [card(1, '設計', 0), card(2, '買い物', 1)] },
    { id: 2, name: '完了', position: 1, cards: [] },
  ],
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const added = { ...board, lists: [...board.lists, { id: 3, name: '保留', position: 2, cards: [] }] }
const renamed = { ...board, lists: [{ ...board.lists[0], name: '作業中' }, board.lists[1]] }
const removed = { ...board, lists: [board.lists[1]] }

/** save は保存の API の応答。latest は失敗後に取り直したときのボード */
async function renderApp(save: () => Response, latest: Board = board) {
  let loaded = false
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method !== undefined) return save()
    if (url !== '/api/board') return json(board.lists[0].cards.slice(0, 1))
    const body = loaded ? latest : board
    loaded = true
    return json(body)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  await screen.findByRole('search')
  return () =>
    fetchMock.mock.calls
      .filter(([, init]) => init?.method !== undefined)
      .map(([url, init]) => [init!.method, url, init!.body])
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const openMenu = (item: string) => {
  click('「未着手」のメニュー')
  click(item)
}
const dialog = () => screen.queryByRole('dialog')
const inDialog = (name: string) => fireEvent.click(within(dialog()!).getByRole('button', { name }))

describe('リストの追加', () => {
  it('追加すると右端に表示される', async () => {
    const calls = await renderApp(() => json(added, 201))

    click('+ リストを追加')
    type('新しいリスト名', '  保留 ')
    click('追加')

    expect(await screen.findByRole('region', { name: '保留' })).toBeInTheDocument()
    expect(screen.getAllByRole('region').at(-1)).toHaveAccessibleName('保留')
    expect(calls()).toEqual([['POST', '/api/lists', '{"name":"保留"}']])
    expect(screen.queryByLabelText('新しいリスト名')).not.toBeInTheDocument()
  })

  it('空や51文字以上は送らずにエラーを表示する', async () => {
    const calls = await renderApp(() => json(added, 201))
    click('+ リストを追加')

    click('追加')
    expect(screen.getByRole('alert')).toHaveTextContent('リスト名を入力してください')
    type('新しいリスト名', 'あ'.repeat(51))
    click('追加')
    expect(screen.getByRole('alert')).toHaveTextContent('50文字以内')
    expect(calls()).toEqual([])
  })

  it('上限で断られたら、入力を残して理由を表示する', async () => {
    await renderApp(() => json({ detail: 'リストは20個までです' }, 409))

    click('+ リストを追加')
    type('新しいリスト名', '保留')
    click('追加')

    expect(await screen.findByRole('alert')).toHaveTextContent('リストは20個までです')
    expect(screen.getByLabelText('新しいリスト名')).toHaveValue('保留')
  })
})

describe('リスト名の変更', () => {
  it('保存すると画面に反映される', async () => {
    const calls = await renderApp(() => json(renamed))

    openMenu('名前を変更')
    type('リスト名', '作業中')
    inDialog('保存')

    await waitFor(() => expect(dialog()).not.toBeInTheDocument())
    expect(screen.getByRole('region', { name: '作業中' })).toBeInTheDocument()
    expect(calls()).toEqual([['PUT', '/api/lists/1', '{"name":"作業中"}']])
  })

  it('空の名前は送らず、元の名前のままにする', async () => {
    const calls = await renderApp(() => json(renamed))

    openMenu('名前を変更')
    type('リスト名', ' ')
    inDialog('保存')

    expect(screen.getByRole('alert')).toHaveTextContent('リスト名を入力してください')
    expect(screen.getByRole('region', { name: '未着手' })).toBeInTheDocument()
    expect(calls()).toEqual([])
  })

  it('保存に失敗したら、名前は変えずにエラーを表示する', async () => {
    await renderApp(() => json({}, 500))

    openMenu('名前を変更')
    type('リスト名', '作業中')
    inDialog('保存')

    expect(await screen.findByRole('alert')).toHaveTextContent('保存に失敗しました')
    expect(screen.getByRole('region', { name: '未着手' })).toBeInTheDocument()
  })
})

describe('リストの削除', () => {
  it('カードの枚数を確認してから削除する', async () => {
    const calls = await renderApp(() => json(removed))

    openMenu('削除')
    expect(dialog()).toHaveTextContent('中のカード2枚も削除されます')
    expect(calls()).toEqual([])
    inDialog('削除する')

    await waitFor(() => expect(screen.queryByRole('region', { name: '未着手' })).not.toBeInTheDocument())
    expect(screen.queryByText('設計')).not.toBeInTheDocument()
    expect(calls()).toEqual([['DELETE', '/api/lists/1', undefined]])
  })

  it('キャンセルすると削除しない', async () => {
    const calls = await renderApp(() => json(removed))

    openMenu('削除')
    inDialog('キャンセル')

    expect(dialog()).not.toBeInTheDocument()
    expect(calls()).toEqual([])
  })

  it('検索中も、隠れているカードを含めた枚数を示し、削除後は件数も減る', async () => {
    await renderApp(() => json(removed))
    type('キーワード', '設計')
    click('検索')
    await screen.findByText('検索結果: 1件')

    openMenu('削除')
    expect(dialog()).toHaveTextContent('中のカード2枚')
    inDialog('削除する')

    expect(await screen.findByText('一致するカードはありません')).toBeInTheDocument()
  })

  it('削除に失敗したら、リストを残してエラーを表示する', async () => {
    await renderApp(() => json({}, 500))

    openMenu('削除')
    inDialog('削除する')

    expect(await screen.findByRole('alert')).toHaveTextContent('削除に失敗しました')
    expect(screen.getByRole('region', { name: '未着手' })).toBeInTheDocument()
  })

  it('応答が届かなくても削除されていれば、画面も合わせる', async () => {
    await renderApp(() => json({}, 500), removed)

    openMenu('削除')
    inDialog('削除する')

    await waitFor(() => expect(dialog()).not.toBeInTheDocument())
    expect(screen.queryByRole('region', { name: '未着手' })).not.toBeInTheDocument()
  })
})
