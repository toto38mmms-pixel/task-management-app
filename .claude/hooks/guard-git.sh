#!/bin/bash
# Claude Code の PreToolUse フック。開発ルール(CLAUDE.md)に反するコマンドを実行前に止める。
# 終了コード 2 で拒否、0 で通過。

deny() {
  echo "開発ルール違反のため中止しました: $1 (CLAUDE.md を参照)" >&2
  exit 2
}

[ -x /usr/bin/jq ] || deny "jq がないためコマンドを検査できません"
command_line=$(/usr/bin/jq -r '.tool_input.command // empty') || deny "コマンドを読み取れません"
command_line=${command_line//$'\\\n'/ }

branch=$(git -C "${CLAUDE_PROJECT_DIR:-.}" symbolic-ref --quiet --short HEAD 2>/dev/null)

git_re="^git([[:space:]]+(-[Cc][[:space:]]+(\"[^\"]*\"|'[^']*'|[^[:space:]]+)|--[^[:space:]]+))*[[:space:]]+(commit|push)([[:space:]].*)?$"
main_re="([[:space:]]|:|refs/heads/)[\"']?main[\"']?([[:space:]]|$)"
force_re="[[:space:]](--force[^[:space:]]*|-[a-zA-Z]*f[a-zA-Z]*|--mirror|--all|\+[^[:space:]]+)([[:space:]]|$)"

# ; & | ( ) で区切り、コマンドを1つずつ調べる
while IFS= read -r part; do
  # 先頭の空白と VAR=値 を取り除く
  part=$(printf '%s' "$part" | sed -E 's/^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*//')

  if [[ $part =~ ^gh[[:space:]]+pr[[:space:]]+merge([[:space:]]|$) ]]; then
    deny "PR のマージはユーザーが行います"
  fi

  [[ $part =~ $git_re ]] || continue
  subcommand=${BASH_REMATCH[4]}
  args=${BASH_REMATCH[5]}

  [[ $args =~ [[:space:]]--no-verify([[:space:]]|$) ]] && deny "--no-verify は使えません"

  if [ "$subcommand" = commit ]; then
    [ "$branch" = main ] && deny "main への直接コミットは禁止です。issue 番号を付けたブランチを作ってください"
  else
    [ "$branch" = main ] && deny "main ブランチからの push は禁止です"
    [[ $args =~ $force_re ]] && deny "force push と一括 push は禁止です"
    [[ $args =~ $main_re ]] && deny "main への直接 push は禁止です。PR を作ってください"
  fi
done < <(printf '%s\n' "$command_line" | tr ';&|()' '\n\n\n\n\n')

exit 0
