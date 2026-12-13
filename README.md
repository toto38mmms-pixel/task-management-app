# task-management-app
Trello風タスク管理アプリ（スクール課題）

## 開発の流れ

issue を作る → `<種類>/<issue番号>-<内容>` のブランチを切る → PR を作る → マージする。
main への直接 push はできません。詳しいルールは [CLAUDE.md](CLAUDE.md) を参照してください。

## 起動方法

必要なもの: Java 25、Node.js 20以上、Docker Desktop。`.env.example` を `.env` にコピーして `DB_PASSWORD` を設定しておきます。

```bash
docker compose up -d                      # DB(リポジトリ直下)
cd backend && ./gradlew bootRun           # ターミナル1: API
cd frontend && npm install && npm run dev # ターミナル2: 画面
```

ブラウザで http://127.0.0.1:5173 を開きます。

## テストデータの投入

DB を起動し、アプリを1回起動してテーブルを作ったあと、リポジトリ直下で実行します。
カードが1件もないときだけ10件を登録します。

```bash
docker compose up -d
docker compose exec -T db psql -U taskmanagement -d taskmanagement < backend/testdata/seed.sql
```

検索の例:

```bash
curl -G http://127.0.0.1:8080/api/cards/search --data-urlencode "keyword=設計"
curl "http://127.0.0.1:8080/api/cards/search?priority=1"
```
