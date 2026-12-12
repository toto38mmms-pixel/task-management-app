import { useEffect, useState } from 'react'
import { fetchBoard } from './api'
import BoardView from './components/Board'
import type { Board } from './types'

export default function App() {
  const [board, setBoard] = useState<Board | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetchBoard(controller.signal)
      .then(setBoard)
      .catch(() => {
        // 画面を閉じたことによる中止はエラーにしない
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [])

  return (
    <>
      <header className="app-header">📋 My Task Board</header>
      {failed ? (
        <p className="message error" role="alert">
          ボードの取得に失敗しました。サーバーが起動しているか確認して、再読み込みしてください。
        </p>
      ) : board === null ? (
        <p className="message">読み込み中...</p>
      ) : (
        <BoardView board={board} />
      )}
    </>
  )
}
