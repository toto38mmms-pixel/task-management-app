# task-management-app

Trello風タスク管理アプリ(スクール課題)。
タスクを「カード」として作り、「リスト(列)」で進捗を管理する、1人用の Web アプリです(ローカルで動かすほか、AWS にも配置できます)。

## 実装状況(2026-12-25 時点)

| 機能 | 状況 |
|---|---|
| ボード表示(未着手・進行中・完了の3リスト) | 実装済み |
| カードの優先度・期限・メモの表示 | 実装済み |
| キーワード・優先度・リストでの検索 | 実装済み |
| カードの追加(各リストの「+ カード追加」で登録モーダル。リスト・メモ・優先度・期限も指定可) | 実装済み |
| カードの更新(クリックで内容を確認し、「編集」を押すと変更できる。タイトル・ステータス・メモ・優先度・期限。順番はドラッグ&ドロップ) | 実装済み |
| ドラッグ&ドロップでの並び替え・移動 | 実装済み |
| カードの削除(カード右上のゴミ箱アイコンか、カードを開いて「削除」から。確認ダイアログあり。DB から物理削除) | 実装済み |
| データ保持と保存失敗時の動作確認 | 確認済み([受け入れ基準](docs/acceptance-criteria.md)) |
| 期限の完了チェックと期限切れ表示、優先度順・期限順の並べ替え | 実装済み |
| リストの追加・名前変更・削除(右端の「+ リストを追加」と、各リストの「⋯」メニュー。削除は確認ダイアログあり) | 実装済み |
| バックアップと復元の手順(NF-11) | [記載済み](#バックアップと復元) |

## 技術構成

```
ブラウザ  ⇄  React + Vite(127.0.0.1:5173)  ⇄  Spring Boot(127.0.0.1:8080)  ⇄  PostgreSQL(127.0.0.1:5432)
```

| 領域 | 技術 |
|---|---|
| フロントエンド | React 18、TypeScript、Vite |
| バックエンド | Java 25、Spring Boot 4.2、Spring Data JPA、Flyway、Gradle |
| データベース | PostgreSQL 18(Docker) |
| テスト | JUnit + Testcontainers、Vitest + React Testing Library |

詳しいバージョンは[技術スタック](docs/tech-stack.md)を参照してください。

## AWS への配置

Terraform で EC2 と RDS を作り、`deploy/deploy.sh` でアプリを配置します。接続できるのは自分の IP からだけです。
構成と手順は[インフラ構成](docs/infrastructure.md)を参照してください。

## ディレクトリ構成

```
.
├── backend/          # API(Spring Boot)
│   ├── src/main/     #   ソースコード、DB のマイグレーション(db/migration)
│   ├── src/test/     #   テスト
│   └── testdata/     #   動作確認用のデータ
├── frontend/         # 画面(React)
├── infra/            # AWS の環境(Terraform)
├── deploy/           # AWS へのアプリの配置
├── docs/             # 要件定義などの文書
├── mock/             # 画面のモック(HTML/CSS/JS)
├── compose.yaml      # 開発用の PostgreSQL
└── .env.example      # 環境変数の見本
```

## セットアップ

### 必要なもの

| ソフト | 必要なバージョン | 動作確認済み |
|---|---|---|
| Java | 25 | 25.0.5 |
| Node.js | 22.22.2 以上の22系、24.15.0 以上の24系、または 26 以上 | 26.15.0 |
| Docker Desktop | 指定なし | Docker 29.10.1 |

### 初回の準備

`.env.example` を `.env` にコピーして、`DB_PASSWORD` を設定します(`.env` はコミットしません)。

```bash
cp .env.example .env
cd frontend && npm ci
```

## 起動方法

```bash
docker compose up -d                  # DB(リポジトリ直下)
cd backend && ./gradlew bootRun       # ターミナル1: API(8080)
cd frontend && npm run dev            # ターミナル2: 画面(5173)
```

ブラウザで http://127.0.0.1:5173 を開きます。
画面からの `/api` は 8080 に中継するため、ポート番号は変えないでください。

## テストデータの投入

DB を起動し、アプリを1回起動してテーブルを作ったあと、リポジトリ直下で実行します。
カードが1件もないときだけ10件を登録します。

```bash
docker compose exec -T db psql -U taskmanagement -d taskmanagement < backend/testdata/seed.sql
```

## 追加したカードが DB にあるかの確認

画面でカードを追加したあと、DB を起動した状態で、リポジトリ直下で実行します。新しい順に5件を表示します。

```bash
docker compose exec -T db psql -U taskmanagement -d taskmanagement -c \
  "SELECT c.id, l.name AS list, c.title, c.position, c.created_at FROM cards c JOIN lists l ON l.id = c.list_id ORDER BY c.id DESC LIMIT 5"
```

`created_at` は UTC(日本時間より9時間前)で表示されます。

## バックアップと復元

データはすべて PostgreSQL にあります。コマンドは、DB を起動した状態で、リポジトリ直下で実行します。

### バックアップ

```bash
mkdir -p backups
docker compose exec -T db pg_dump -U taskmanagement -d taskmanagement -Fc > backups/taskmanagement-$(date +%Y%m%d-%H%M%S).dump
```

`backups/` には自分のカードの内容が入るため、Git の管理から外しています。大事なバックアップは、PC の外にもコピーしてください。
`docker compose down -v` はデータを保存しているボリュームも削除するので、実行する前にバックアップを取ってください。

### 復元

**今のデータは、バックアップを取った時点の内容に置き換わります。** 必要なら、先に今のデータのバックアップを取ってください。

1. バックエンドを停止する(`./gradlew bootRun` のターミナルで Ctrl+C)。DB は起動したままにする
2. 復元する(ファイル名は、復元したいものに置き換える)

```bash
docker compose exec -T db pg_restore -U taskmanagement -d taskmanagement \
  --clean --if-exists --single-transaction < backups/taskmanagement-YYYYMMDD-HHMMSS.dump
```

3. バックエンドを起動する

`--single-transaction` を付けているので、途中で失敗した場合は何も変わりません。
別の PC など、空の DB にも同じ手順で復元できます(先に `docker compose up -d` で DB を起動します)。

## テスト

バックエンドのテストは、使い捨ての PostgreSQL を使うため、Docker Desktop の起動が必要です。開発用の DB には触れません。

```bash
cd backend && ./gradlew test   # バックエンド
cd frontend && npm test        # フロントエンド
cd frontend && npm run build   # 型の確認と本番用ビルド
cd frontend && npm run lint    # 静的チェック(型の情報も使う)
cd backend && ./gradlew check  # テストと静的チェック(コンパイラの警告、Checkstyle、SpotBugs)
```

## API

現在は読み取り・検索と、カードの追加・更新・移動・削除、リストの追加・名前変更・削除ができます。

| メソッドとパス | 内容 |
|---|---|
| `GET /api/board` | ボード全体(リストとカード) |
| `GET /api/cards/{id}` | カード1件 |
| `GET /api/cards/search` | カードの検索。`keyword`(タイトル・説明)、`priority`(1=高、2=中、3=低)、`listId` を指定 |
| `POST /api/cards` | カードの追加。本文(JSON)に `listId` と `title` を指定 |
| `PUT /api/cards/{id}` | タイトル・メモ・優先度・期限の更新。`listId` と `position` を指定すると移動もまとめて保存 |
| `PUT /api/cards/{id}/move` | カードの移動。本文(JSON)に `listId` と `position` を指定 |
| `DELETE /api/cards/{id}` | カードの削除(物理削除)。削除後のボード全体を返す |
| `PUT /api/cards/{id}/due-complete` | 期限の完了チェック。本文(JSON)に `dueComplete` を指定 |
| `POST /api/lists/{id}/sort` | リスト内のカードの並べ替え。本文(JSON)に `by`(`priority` / `dueDate` / `priorityThenDueDate`)を指定 |
| `POST /api/lists` | リストの追加。本文(JSON)に `name` を指定 |
| `PUT /api/lists/{id}` | リスト名の変更。本文(JSON)に `name` を指定 |
| `DELETE /api/lists/{id}` | リストと中のカードの削除 |

```bash
curl -G http://127.0.0.1:8080/api/cards/search --data-urlencode "keyword=設計"
curl "http://127.0.0.1:8080/api/cards/search?priority=1"
```

## ドキュメント

| 文書 | 内容 |
|---|---|
| [要件定義書](docs/requirements.md) | 目的、機能一覧、スコープ、技術選定 |
| [ユースケース](docs/use-cases.md) | 操作の手順と例外 |
| [画面設計](docs/screens.md) | 画面一覧、画面遷移、ラフ図 |
| [データ・API設計](docs/data-design.md) | データ項目、ER図、API一覧(予定を含む) |
| [非機能要件](docs/non-functional-requirements.md) | 性能・容量・セキュリティなどの基準 |
| [受け入れ基準](docs/acceptance-criteria.md) | 完成チェックリスト |
| [開発の進め方](docs/development-plan.md) | 作業の順番 |
| [技術スタック](docs/tech-stack.md) | 使用バージョン |
| [品質チェック](docs/quality-check.md) | 静的チェックの内容と、直していない指摘 |
| [インフラ構成](docs/infrastructure.md) | AWS の構成図、主な設定、配置の手順 |

## 開発の流れ

issue を作る → `<種類>/<issue番号>-<内容>` のブランチを切る → PR を作る → マージする。
main への直接 push はできません。詳しいルールは [CLAUDE.md](CLAUDE.md) を参照してください。
