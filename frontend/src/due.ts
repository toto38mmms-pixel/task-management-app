import type { Card } from './types'

const two = (n: number) => String(n).padStart(2, '0')

/** 利用者の PC の日付を "2026-12-05" の形で返す(toISOString は UTC の日付になるので使わない) */
export function localDate(now: Date = new Date()) {
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** 期限が今日より前で、完了していない。所属するリストは見ない */
export function isOverdue(card: Card, today: string = localDate()) {
  return card.dueDate !== null && !card.dueComplete && card.dueDate < today
}
