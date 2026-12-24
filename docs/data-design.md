# データ・API設計

> 📎 親文書: [要件定義書](requirements.md)
> 関連: [ユースケース](use-cases.md) / [非機能要件](non-functional-requirements.md)(上限値・SQL安全性)

DBは **PostgreSQL**。画面とDBの間は Spring Boot の REST API でやりとりする。

---

## 1. データの種類と項目

データの種類と項目

テーブル定義は Flyway で管理する(`backend/src/main/resources/db/migration`)。

**Board(ボード)** … `boards` テーブル。データは1件(複数ボードの操作は対象外)
| 項目 | 型 | 説明 |
|---|---|---|
| id | bigint(自動採番) | 一意なID |
| name | varchar(100)(必須) | ボード名 |
| created_at / updated_at | timestamptz | 作成・更新日時 |

**List(リスト)** … `lists` テーブル。Java のクラス名は `BoardList`
| 項目 | 型 | 説明 |
|---|---|---|
| id | bigint(自動採番) | 一意なID |
| board_id | bigint(外部キー・必須) | 所属するボード |
| name | varchar(50)(必須) | リスト名 |
| position | integer | 並び順 |
| created_at / updated_at | timestamptz | 作成・更新日時 |

**Card(カード)**
| 項目 | 型 | 説明 |
|---|---|---|
| id | bigint(自動採番) | 一意なID |
| list_id | bigint(外部キー) | 所属するリスト |
| title | varchar(100)(必須) | タイトル |
| description | varchar(1000)(任意) | 詳細メモ |
| priority | smallint(任意) | 優先度(1=高, 2=中, 3=低, 未設定=NULL) |
| due_date | date(任意) | 期限 |
| due_complete | boolean(必須・初期値 false) | 期限の完了チェック |
| position | integer | リスト内の並び順 |
| created_at / updated_at | timestamptz | 作成・更新日時 |

- マイグレーションは `V1__create_board_list_card.sql`(テーブルと、`lists.board_id`・`cards.list_id` のインデックス)と `V2__insert_initial_board.sql`(初期データ)の2つ
- position は 0 から始まる整数で、移動や並べ替えのたびに振り直す
- リストを削除すると、中のカードも削除する(ON DELETE CASCADE)
- 初回のみ、ボード1件と「未着手」「進行中」「完了」の3リストを登録する

---

## 2. 関係(ER図)

関係(ER図)

```mermaid
erDiagram
    BOARD ||--o{ LIST : "含む"
    LIST ||--o{ CARD : "含む"
    BOARD {
        bigint id PK
        varchar name
        timestamptz created_at
        timestamptz updated_at
    }
    LIST {
        bigint id PK
        bigint board_id FK
        varchar name
        integer position
        timestamptz created_at
        timestamptz updated_at
    }
    CARD {
        bigint id PK
        bigint list_id FK
        varchar title
        varchar description
        smallint priority
        date due_date
        boolean due_complete
        integer position
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 3. API 一覧

| 操作 | メソッド | URL |
|---|---|---|
| ボード+リスト+カード一覧取得 | GET | /api/board |
| カード1件取得 | GET | /api/cards/{id} |
| カード検索 | GET | /api/cards/search?keyword=&priority=&listId= |
| カード追加 | POST | /api/cards |
| カード更新(タイトル・メモ・優先度・期限・移動) | PUT | /api/cards/{id} |
| 期限の完了チェック | PUT | /api/cards/{id}/due-complete |
| カード移動(リストと位置の変更) | PUT | /api/cards/{id}/move |
| リスト内のカードの並べ替え | POST | /api/lists/{id}/sort |
| カード削除 | DELETE | /api/cards/{id} |
| リスト追加 / 更新 / 削除 | POST / PUT / DELETE | /api/lists, /api/lists/{id} |

**ボード全体の応答**(`GET /api/board` と、「ボード全体を返す」API に共通。値が未設定の項目も省略せず `null` を返す)

```json
{"id": 1, "name": "My Task Board", "lists": [
  {"id": 1, "name": "未着手", "position": 0, "cards": [
    {"id": 1, "listId": 1, "title": "牛乳を買う", "description": null, "priority": 2,
     "dueDate": "2026-12-20", "dueComplete": false, "position": 0}
  ]}
]}
```

カード1件の取得・追加はこの `cards` の要素1つを、検索はその配列を返す。

**リストの追加・名前変更・削除**(本文は JSON `{"name": "保留"}`。削除は本文なし)

- 追加は `POST /api/lists`(201、右端に入る)、名前変更は `PUT /api/lists/{id}`、削除は `DELETE /api/lists/{id}`。いずれも保存後のボード全体を返す
- 名前の前後の空白は取り除く。削除すると中のカードも削除し、残りのリストの順番を 0 から振り直す

| 状態 | 条件 |
|---|---|
| 400 | 名前が空・51文字以上 |
| 404 | リストがない |
| 409 | 追加時にリストが20個(NF-04) |

**カードの取得と削除**: `GET /api/cards/{id}` はカード1件を返す。`DELETE /api/cards/{id}` はカードを物理削除して同じリストの順番を振り直し、ボード全体を返す。カードがなければ、どちらも 404

**カード検索**の条件(すべて省略可能。複数指定は AND。省略時は全件)

| パラメータ | 内容 |
|---|---|
| keyword | タイトルか説明の部分一致(大文字・小文字を区別しない。`%` `_` は普通の文字) |
| priority | 1=高, 2=中, 3=低。それ以外は 400 |
| listId | 所属するリストの ID。数字でなければ 400 |

該当がなければ空の配列を返す。結果はリストの順、リスト内の順に並ぶ。

**カード追加**(本文は JSON `{"listId": 1, "title": "牛乳を買う", "description": "低脂肪", "priority": 2, "dueDate": "2026-12-20"}`。`description`・`priority`・`dueDate` は省略できる)

- 指定したリストの末尾に保存し、201 と保存したカードを返す。タイトルとメモの前後の空白は取り除き、空のメモは未設定にする
- エラーの理由は応答の `detail` に入る

| 状態 | 条件 |
|---|---|
| 400 | タイトルが空・101文字以上、メモが1001文字以上、`priority` が1〜3以外、期限の年が1〜9999以外、`listId` がない |
| 404 | リストがない |
| 409 | リスト内が100枚、または全体が500枚(NF-05) |

**カード更新** `PUT /api/cards/{id}`(本文は JSON `{"title": "牛乳を買う", "description": "低脂肪", "priority": 1, "dueDate": "2026-12-20", "listId": 2, "position": 0}`)

- `title` は指定したときだけ置き換える(省略または null は変更しない)
- `description`・`priority`・`dueDate` は置き換える。省略または null は未設定にする。期限を消すと完了チェックも外す
- `listId` を指定すると移動もする。移動しない場合は `listId` と `position` を省略する
- 全体を1つのトランザクションで保存し、途中で失敗したら何も保存しない
- 200 と更新後のボード全体(`GET /api/board` と同じ形)を返す

**期限の完了チェック** `PUT /api/cards/{id}/due-complete`(本文は JSON `{"dueComplete": true}`)

- 完了チェックだけを変え、200 と保存後のボード全体を返す
- `dueComplete` がない場合と、期限のないカードを完了にする場合は 400。カードがなければ 404

**並べ替え** `POST /api/lists/{id}/sort`(本文は JSON `{"by": "priority"}`)

- `by` は `priority`(優先度順)、`dueDate`(期限順)、`priorityThenDueDate`(優先度 → 期限)のどれか。それ以外は 400。リストがなければ 404
- 未設定は末尾、同じ順位は今の順番を保つ。順番を 0 から振り直して保存し、200 とボード全体を返す

**カード移動** `PUT /api/cards/{id}/move`(本文は JSON `{"listId": 2, "position": 0}`)

- `position` は移動先で上から何番目か(0始まり)。省略時と末尾より大きい場合は末尾
- 移動元と移動先の順番を 0 から振り直し、200 と移動後のボード全体を返す

更新と移動のエラー

| 状態 | 条件 |
|---|---|
| 400 | (更新)タイトルが空・101文字以上、メモが1001文字以上。`priority` が1〜3以外、期限の年が1〜9999以外、`position` が負、`listId` がない(移動、または `position` だけ指定) |
| 404 | カードまたはリストがない |
| 409 | 別のリストへの移動で、移動先が100枚 |

※ 文字数などの上限・エラー時の動作は[非機能要件](non-functional-requirements.md)と[ユースケース](use-cases.md)に従う。
