#!/bin/bash
# このアプリが使う 8080(API)と 5173(画面)を空ける。
# 停止するのは、このプロジェクトのものだと確認できた Spring Boot・Vite・Docker コンテナだけ。
# 確認できないものは停止せずに内容を表示し、終了コード 1 で終わる(起動に進んではいけない)。
# 親プロセスは確認に使うだけで、停止しない(Gradle デーモンは他のプロジェクトとも共有される)。
# 対象のポートは固定(引数では変えられない)。

set -u

for tool in lsof ps nc; do
  command -v "$tool" >/dev/null || { echo "$tool がないため確認できません" >&2; exit 1; }
done

# このスクリプトは <ルート>/.claude/skills/start-servers/scripts/ にある
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd -P) || exit 1
MAIN_CLASS=com.example.taskmanagement.Application

# 待ち受けているプロセスだけを調べる(ブラウザなど、接続しているだけの側は対象にしない)
listeners() {
  lsof -nP -t -iTCP:"$1" -sTCP:LISTEN 2>/dev/null
}

# 別のユーザーのプロセスは lsof に出ないので、接続でも確かめる
port_in_use() {
  [ -n "$(listeners "$1")" ] || nc -z 127.0.0.1 "$1" >/dev/null 2>&1 || nc -z ::1 "$1" >/dev/null 2>&1
}

wait_until_free() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    port_in_use "$1" || return 0
    sleep 1
  done
  return 1
}

args_of()    { ps -ww -o command= -p "$1" 2>/dev/null | sed 's/[[:space:]]*$//'; }
name_of()    { local comm; comm=$(ps -o comm= -p "$1" 2>/dev/null); echo "${comm##*/}"; }
parent_of()  { ps -o ppid= -p "$1" 2>/dev/null | tr -d ' '; }
uid_of()     { ps -o uid= -p "$1" 2>/dev/null | tr -d ' '; }
started_at() { ps -o lstart= -p "$1" 2>/dev/null; }
cwd_of()     { lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'; }

# 自分自身と親をたどって表示する(報告用)
show_family() {
  local pid=$1 label="対象" depth=0
  while [ -n "$pid" ] && [ "$pid" -gt 1 ] && [ "$depth" -lt 10 ]; do
    printf '    %s PID=%s %.200s\n' "$label" "$pid" "$(args_of "$pid")"
    printf '         作業フォルダー: %s\n' "$(cwd_of "$pid")"
    label="親  "
    pid=$(parent_of "$pid")
    depth=$((depth + 1))
  done
}

# 本人と親の両方が条件に合う場合だけ、種類を表示して成功する
identify() {
  local port=$1 pid=$2 args parent me vite
  me=$(id -u)
  [ "$(uid_of "$pid")" = "$me" ] || return 1
  args=$(args_of "$pid")
  parent=$(parent_of "$pid")
  [ -n "$parent" ] && [ "$parent" -gt 1 ] || return 1
  [ "$(uid_of "$parent")" = "$me" ] || return 1

  case "$port" in
    5173)
      vite="$ROOT/frontend/node_modules/.bin/vite"
      [ "$(name_of "$pid")" = node ] || return 1
      case "$args" in
        "node $vite"|"node $vite "*|*"/node $vite"|*"/node $vite "*) ;;
        *) return 1 ;;
      esac
      [ "$(cwd_of "$pid")" = "$ROOT/frontend" ] || return 1
      # 親は、このプロジェクトの frontend で実行した npm run dev
      [ "$(args_of "$parent")" = "npm run dev" ] || return 1
      [ "$(cwd_of "$parent")" = "$ROOT/frontend" ] || return 1
      echo "Vite"
      ;;
    8080)
      [ "$(name_of "$pid")" = java ] || return 1
      case "$args" in
        *" $MAIN_CLASS"|*" $MAIN_CLASS "*) ;;
        *) return 1 ;;
      esac
      # 同じクラス名でも、別の場所にあるコピーは対象にしない
      [ "$(cwd_of "$pid")" = "$ROOT/backend" ] || return 1
      # 親は Gradle デーモン(bootRun で起動した場合)
      [ "$(name_of "$parent")" = java ] || return 1
      case "$(args_of "$parent")" in
        *" org.gradle.launcher.daemon.bootstrap.GradleDaemon "*) ;;
        *) return 1 ;;
      esac
      echo "Spring Boot"
      ;;
    *) return 1 ;;
  esac
}

# 停止を指示できた場合だけ 0。停止しなかった・できなかった場合は 1
stop_process() {
  local port=$1 pid=$2 kind started
  started=$(started_at "$pid")
  if ! kind=$(identify "$port" "$pid"); then
    echo "$port: このプロジェクトのものと確認できません(停止しません) PID=$pid"
    show_family "$pid"
    return 1
  fi
  echo "$port: このプロジェクトの $kind を停止します PID=$pid"
  show_family "$pid"
  # 表示している間に別のプロセスへ入れ替わっていないかを、停止の直前にもう一度確認する
  if [ "$(started_at "$pid")" != "$started" ] || ! identify "$port" "$pid" >/dev/null; then
    echo "$port: 状態が変わったため停止しません PID=$pid"
    return 1
  fi
  if ! kill "$pid"; then
    echo "$port: 停止の指示に失敗しました PID=$pid" >&2
    return 1
  fi
}

# そのポートを公開しているコンテナのうち、このプロジェクトの compose のものだけを停止する。
# 確認できないこと・停止しないコンテナが1つでもあれば 1
stop_containers() {
  local port=$1 ids id info dir file running result=0
  if ! ids=$(docker ps -q --filter "publish=$port" 2>/dev/null); then
    echo "$port: Docker に問い合わせできないため、コンテナが使っているか確認できません"
    return 1
  fi
  for id in $ids; do
    if ! info=$(docker inspect -f '{{.Name}} ({{.Config.Image}})' "$id") ||
       ! dir=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$id") ||
       ! file=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.config_files"}}' "$id"); then
      echo "$port: コンテナの情報を確認できません(停止しません) ID=$id"
      result=1
      continue
    fi
    if [ "$dir" != "$ROOT" ] || [ "$file" != "$ROOT/compose.yaml" ]; then
      echo "$port: 別のコンテナが使っています(停止しません) ${info#/} ID=$id 作成元=${dir:-不明}"
      result=1
      continue
    fi
    echo "$port: このプロジェクトのコンテナを停止します ${info#/} ID=$id"
    if ! docker stop "$id" >/dev/null; then
      echo "$port: コンテナの停止に失敗しました ID=$id" >&2
      result=1
    elif ! running=$(docker inspect -f '{{.State.Running}}' "$id") || [ "$running" != false ]; then
      echo "$port: コンテナが停止したことを確認できません ID=$id" >&2
      result=1
    else
      echo "$port: コンテナが停止したことを確認しました ID=$id"
      # Docker がポートを手放すまで少し時間がかかる
      wait_until_free "$port" || true
    fi
  done
  return $result
}

main() {
  local status=0 port pid
  for port in 8080 5173; do
    if ! port_in_use "$port"; then
      echo "$port: 空いています"
      continue
    fi

    stop_containers "$port" || status=1
    for pid in $(listeners "$port"); do
      stop_process "$port" "$pid" || status=1
    done

    if wait_until_free "$port"; then
      echo "$port: 空きました"
    else
      echo "$port: 使用中のままです" >&2
      lsof -nP -iTCP:"$port" -sTCP:LISTEN >&2 || echo "$port: 使っているものを特定できません" >&2
      status=1
    fi
  done
  if [ "$status" -ne 0 ]; then
    echo "確認できない、または停止していないものがあります。起動せず、上の内容を利用者に報告してください" >&2
  fi
  return $status
}

# 直接実行した場合だけ停止処理を行う(source した場合は関数を読み込むだけ)
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  main
fi
