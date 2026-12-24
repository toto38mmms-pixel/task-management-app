import { useEffect, useState } from 'react'
import {
  createCard,
  createList,
  deleteCard,
  deleteList,
  fetchBoard,
  moveCard,
  renameList,
  setDueComplete,
  sortCards,
  updateCard,
  type NewCard,
  type SortBy,
} from '../api'
import { boardWithAddedCard, boardWithMovedCard, locateCard } from '../board'
import type { CardChanges } from '../components/EditCard'
import type { Board, Card } from '../types'

/** ボードの取得と保存。保存に失敗したときは、画面を DB の内容に合わせる */
export function useBoard() {
  const [board, setBoard] = useState<Board | null>(null)
  // 最初の取得に失敗した
  const [failed, setFailed] = useState(false)
  // ドラッグや並べ替えで、順番を保存している間
  const [moving, setMoving] = useState(false)
  // ボードの上に出すエラー
  const [error, setError] = useState<string | null>(null)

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

  const clearError = () => setError(null)

  // 保存に失敗しても、DB には保存されていることがある(応答だけ届かなかった場合)ので、ボードを取り直して合わせる。
  // 取り直せなければ画面はそのままにして null を返す
  const reloadBoard = async () => {
    const latest = await fetchBoard().catch(() => null)
    if (latest !== null) setBoard(latest)
    return latest
  }

  // 保存に成功してから画面に足す(失敗したときに画面と DB がずれないように)。追加したカードを返す
  const addCard = async (input: NewCard): Promise<Card> => {
    clearError()
    let card: Card
    try {
      card = await createCard(input)
    } catch (e) {
      const latest = await reloadBoard()
      // 追加先のリストがもう DB にないと入力画面ごと消えることがあるので、理由をボードの上にも出す
      if (latest !== null && !latest.lists.some((list) => list.id === input.listId)) setError((e as Error).message)
      throw e
    }
    setBoard((current) => current && boardWithAddedCard(current, card))
    return card
  }

  // 先に画面を動かし、保存に失敗したら DB の並びに合わせる(取り直せなければ元の位置に戻す)
  const moveByDrag = async (cardId: number, listId: number, position: number) => {
    const from = board && locateCard(board, cardId)
    if (!from) return
    clearError()
    setMoving(true)
    setBoard((current) => current && boardWithMovedCard(current, cardId, listId, position))
    try {
      // DB に保存された並びを、そのまま画面に反映する
      setBoard(await moveCard(cardId, listId, position))
    } catch (e) {
      if ((await reloadBoard()) === null) {
        setBoard((current) => current && boardWithMovedCard(current, cardId, from.listId, from.index))
      }
      setError((e as Error).message)
    } finally {
      setMoving(false)
    }
  }

  // 更新モーダルの保存。まとめて保存できてから画面に反映する(失敗したら DB の内容に合わせ、入力は残す)。
  // 例外を投げずに終わったら、呼び出し側はモーダルを閉じる
  const saveCard = async (cardId: number, changes: CardChanges) => {
    clearError()
    const before = board && locateCard(board, cardId)
    if (!before) {
      // 開いている間にカードがなくなった
      setError('カードが見つかりません')
      return
    }
    const { listId, title, description, priority, dueDate } = changes
    const moved = listId !== before.listId
    const { card } = before
    const unchanged =
      !moved &&
      title === card.title &&
      description === card.description &&
      priority === card.priority &&
      dueDate === card.dueDate
    if (unchanged) return
    try {
      setBoard(await updateCard(cardId, { title, description, priority, dueDate, ...(moved && { listId }) }))
    } catch (e) {
      const latest = await reloadBoard()
      if (latest === null || locateCard(latest, cardId) !== null) throw e
      // カードがもう DB にないので、理由をボードの上に出す
      setError((e as Error).message)
    }
  }

  // 並べ替えはサーバーで行い、保存された順番を画面に反映する
  const sortList = async (listId: number, by: SortBy) => {
    clearError()
    setMoving(true)
    try {
      setBoard(await sortCards(listId, by))
    } catch (e) {
      await reloadBoard()
      setError((e as Error).message)
    } finally {
      setMoving(false)
    }
  }

  // 保存に成功してから画面に反映する。失敗したら DB の内容に合わせ、呼び出し側に理由を返す。
  // カードがもう DB になければ false を返すので、呼び出し側はモーダルを閉じる
  const completeCard = async (cardId: number, dueComplete: boolean) => {
    clearError()
    try {
      setBoard(await setDueComplete(cardId, dueComplete))
    } catch (e) {
      const latest = await reloadBoard()
      if (latest === null || locateCard(latest, cardId) !== null) throw e
      setError((e as Error).message)
      return false
    }
    return true
  }

  // 削除に成功してから画面から消す
  const removeCard = async (cardId: number) => {
    clearError()
    let next: Board
    try {
      next = await deleteCard(cardId)
    } catch (e) {
      // すでに DB にない場合(別のタブで削除、削除後の応答が届かなかった)は、最新のボードに合わせる
      const latest = await fetchBoard().catch(() => null)
      if (latest === null || locateCard(latest, cardId) !== null) throw e
      next = latest
    }
    setBoard(next)
  }

  const addList = async (name: string) => {
    clearError()
    try {
      setBoard(await createList(name))
    } catch (e) {
      await reloadBoard()
      throw e
    }
  }

  const changeListName = async (listId: number, name: string) => {
    clearError()
    try {
      setBoard(await renameList(listId, name))
    } catch (e) {
      const latest = await reloadBoard()
      if (latest === null || latest.lists.some((list) => list.id === listId)) throw e
      // リストがもう DB にないので、理由をボードの上に出す
      setError((e as Error).message)
    }
  }

  // 削除したリストにあったカードの ID を返す
  const removeList = async (listId: number) => {
    clearError()
    const cardIds = board?.lists.find((list) => list.id === listId)?.cards.map((card) => card.id) ?? []
    let next: Board
    try {
      next = await deleteList(listId)
    } catch (e) {
      const latest = await reloadBoard()
      if (latest === null || latest.lists.some((list) => list.id === listId)) throw e
      next = latest
    }
    setBoard(next)
    return cardIds
  }

  return {
    board,
    failed,
    moving,
    error,
    clearError,
    addCard,
    moveByDrag,
    saveCard,
    sortList,
    completeCard,
    removeCard,
    addList,
    changeListName,
    removeList,
  }
}
