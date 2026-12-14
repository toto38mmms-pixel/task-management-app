import type { KeyboardEvent } from 'react'

/** 日本語の変換を確定する Enter では、フォームを送信しない */
export function ignoreImeEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault()
}
