/** カードの追加・編集の入力欄の値(入力中はすべて文字列。listId だけ数値) */
export type CardFormValues = {
  title: string
  listId: number
  description: string
  priority: string
  dueDate: string
}

/** 保存する内容にする。前後の空白を除き、空の項目は null(未設定) */
export function toCardInput({ title, listId, description, priority, dueDate }: CardFormValues) {
  const memo = description.trim()
  return {
    listId,
    title: title.trim(),
    description: memo === '' ? null : memo,
    priority: priority === '' ? null : Number(priority),
    dueDate: dueDate === '' ? null : dueDate,
  }
}
