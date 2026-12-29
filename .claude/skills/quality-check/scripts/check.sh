#!/usr/bin/env bash
# 品質チェック。使い方: check.sh [quick|pr|deploy|full](省略すると pr)
set -uo pipefail

STAGE="${1:-pr}"
case "$STAGE" in quick | pr | deploy | full) ;; *) echo "使い方: $0 [quick|pr|deploy|full]" >&2; exit 2 ;; esac

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
cd "$ROOT" || exit 2
export PATH="$PATH:/usr/local/bin:$HOME/.local/bin"
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT
FAILED=0

# run <項目名> <コマンド...>
run() {
  local name="$1"
  shift
  if "$@" >"$LOG" 2>&1; then
    echo "OK  $name"
  else
    echo "NG  $name"
    tail -30 "$LOG" | sed 's/^/    /'
    FAILED=1
  fi
}
in_dir() { (cd "$1" && shift && "$@"); }

# 値を画面に出さないように、ファイル名と件数だけを表示する
SECRET='AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY|[a-z0-9-]+\.[a-z0-9]+\.[a-z0-9-]+\.rds\.amazonaws\.com'
secret_files() {
  local hit
  hit="$(git ls-files --cached --others --exclude-standard |
    grep -E '(^|/)(\.env(\..*)?|.*\.tfstate.*|.*\.tfvars|.*\.tfplan|.*\.pem|id_rsa|id_ed25519|taskapp_ed25519)$' |
    grep -vE '(^|/)\.env\.example$')"
  [ -z "$hit" ] || { echo "$hit"; return 1; }
}
secret_text() {
  git grep -lE --untracked "$SECRET"
  [ $? -eq 1 ] # 1 = 見つからない
}
secret_history() {
  local n
  n="$(git log -p --all | grep -cE "$SECRET")"
  [ "$n" = 0 ] || { echo "履歴に ${n} 行あります"; return 1; }
}
shell_syntax() {
  local f rc=0
  while IFS= read -r f; do
    bash -n "$f" || rc=1
  done < <(git ls-files --cached --others --exclude-standard '*.sh')
  return $rc
}
changed() {
  { git diff --name-only main; git ls-files --others --exclude-standard; } | grep -q "^$1/"
}

echo "== 品質チェック: $STAGE"

if [ "$STAGE" = quick ]; then
  ran=0
  if changed frontend; then
    run "フロント lint" in_dir frontend npm run lint
    run "フロント テスト" in_dir frontend npm test
    ran=1
  fi
  if changed backend; then
    run "バックエンド テスト" in_dir backend ./gradlew test
    ran=1
  fi
  [ "$ran" = 1 ] || echo "frontend/ と backend/ に変更はありません"
  exit "$FAILED"
fi

run "秘密情報のファイルがない" secret_files
run "秘密情報の文字列がない" secret_text
run "フロント lint" in_dir frontend npm run lint
run "フロント テスト" in_dir frontend npm test
run "フロント ビルド" in_dir frontend npm run build
run "バックエンド 静的チェックとテスト" in_dir backend ./gradlew check --rerun-tasks
run "Terraform の整形" terraform -chdir=infra fmt -check
run "Terraform の構文" terraform -chdir=infra validate -no-color
run "シェルスクリプトの構文" shell_syntax

if [ "$STAGE" = deploy ]; then
  run "ブランチが main" test "$(git branch --show-current)" = main
  run "未コミットの変更がない" test -z "$(git status --porcelain)"
fi

if [ "$STAGE" = full ]; then
  run "フロントの依存の脆弱性" in_dir frontend npm audit
  run "履歴に秘密情報がない" secret_history
fi

exit "$FAILED"
