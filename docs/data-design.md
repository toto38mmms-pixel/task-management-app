# データ・API設計

> 📎 親文書: [要件定義書](requirements.md)
> 関連: [ユースケース](use-cases.md) / [非機能要件](non-functional-requirements.md)(上限値・SQL安全性)

DBは **SQLite**(ローカルファイル `tasks.db`)。画面とDBの間は Flask の API でやりとりする。

---

## 1. データの種類と項目

データの種類と項目

**List(リスト)**
| 項目 | 型 | 説明 |
|---|---|---|
| id | 数値/文字列 | 一意なID |
| title | 文字列 | リスト名 |
| position | 数値 | 並び順 |

**Card(カード)**
| 項目 | 型 | 説明 |
|---|---|---|
| id | 数値/文字列 | 一意なID |
| list_id | 数値/文字列 | 所属するリスト |
| title | 文字列(必須・100文字以内) | タイトル |
| description | 文字列(任意) | 詳細メモ |
| priority | 数値(任意) | 優先度(1=高, 2=中, 3=低, 未設定=なし) |
| due_date | 日付(任意) | 期限 |
| position | 数値 | リスト内の並び順 |
| created_at / updated_at | 日時 | 作成・更新日時 |

---

## 2. 関係(ER図)

関係(ER図)

```mermaid
erDiagram
    LIST ||--o{ CARD : "含む"
    LIST {
        int id PK
        string title
        int position
    }
    CARD {
        int id PK
        int list_id FK
        string title
        string description
        date due_date
        int position
        datetime created_at
        datetime updated_at
    }
```

---

## 3. API 一覧(案)

| 操作 | メソッド | URL |
|---|---|---|
| リスト+カード一覧取得 | GET | /api/board |
| カード追加 | POST | /api/cards |
| カード更新(タイトル・メモ・期限・移動) | PUT | /api/cards/{id} |
| カード削除 | DELETE | /api/cards/{id} |
| リスト追加 / 更新 / 削除 | POST / PUT / DELETE | /api/lists, /api/lists/{id} |

※ 文字数などの上限・エラー時の動作は[非機能要件](non-functional-requirements.md)と[ユースケース](use-cases.md)に従う。
