export const MAX_DESCRIPTION_LENGTH = 1000
const MAX_TITLE_LENGTH = 100

/** 入力に問題があればその説明を返す。なければ null */
export const validate = (title: string, description: string) => {
  if (title === '') return 'タイトルを入力してください'
  // 絵文字なども1文字と数える(サーバーと同じ数え方)
  if ([...title].length > MAX_TITLE_LENGTH) return `${MAX_TITLE_LENGTH}文字以内で入力してください`
  if ([...description].length > MAX_DESCRIPTION_LENGTH) return `メモは${MAX_DESCRIPTION_LENGTH}文字以内で入力してください`
  return null
}
