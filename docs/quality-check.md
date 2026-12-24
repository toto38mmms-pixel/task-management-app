# 品質チェック

> 📎 親文書: [要件定義書](requirements.md)

2026-12-17 に、React と Spring Boot の一般的な書き方と比べて確認した結果です([#41](https://github.com/toto38mmms-pixel/task-management-app/issues/41))。
下の指摘は**まだ直していません**。直すときは issue を作ります。

## 1. 静的チェック

| 対象 | 実行 | 内容 |
|---|---|---|
| フロント | `cd frontend && npm run lint` | oxlint(correctness / suspicious、React、アクセシビリティ、Vitest、import、型の情報を使うチェック)。警告も失敗にする |
| バックエンド | `cd backend && ./gradlew check` | コンパイラの警告をすべて失敗にする、Checkstyle、SpotBugs、テスト |

外したルールと理由は、[.oxlintrc.json](../frontend/.oxlintrc.json)、[checkstyle.xml](../backend/config/checkstyle/checkstyle.xml)、[exclude.xml](../backend/config/spotbugs/exclude.xml) のコメントにあります。
コードの整形ツール(フォーマッタ)と、GitHub Actions での自動実行は入れていません。

## 2. 指摘(バックエンド)

重要度: **中** = 早めに直すと、今後の変更が楽になる / **低** = 今の使い方では困らない

| 重要度 | 指摘 | 一般的な書き方 |
|---|---|---|
| 中 | 入力チェックがサービスの中の手書き([BoardService](../backend/src/main/java/com/example/taskmanagement/service/BoardService.java)、[ListService](../backend/src/main/java/com/example/taskmanagement/service/ListService.java)) | Bean Validation(`@Valid`、`@NotBlank`、`@Min` / `@Max`)。文字数は、今と同じ数え方の `@CodePointLength` |
| 中 | サービス層が HTTP の `ResponseStatusException` を投げている | 業務の例外を投げ、`@RestControllerAdvice` で HTTP の状態に変える |
| 中 | `BoardService` が、ボードの取得とカードの操作を両方持つ | `CardService` に分ける |
| 低 | `PUT /api/cards/{id}` は、`title` の null が「変更なし」、`description` などの null が「削除」で、意味が混ざっている | PUT は全項目の置き換えにするか、部分更新は PATCH にする |
| 低 | ボードの取得 `boards.findAll().stream().findFirst()` が2か所にある。`priority` の検証も重複 | `findFirstByOrderByIdAsc()` を用意し、検証は1か所にする |
| 低 | 優先度が 1〜3 の数値のまま | enum と `AttributeConverter` |
| 低 | カード追加の 201 の応答に `Location` がない | `ResponseEntity.created(...)` |
| 低 | 検索の条件で、列名を文字列で指定している | JPA メタモデル(`Card_`)か、`@Query` |
| 低 | 上限の確認は、同時に追加すると超えることがある(1人利用なので実害は小さい。NF-18) | ロックか、DB の制約 |

## 3. 指摘(フロントエンド)

| 重要度 | 指摘 | 一般的な書き方 |
|---|---|---|
| 中 | [App.tsx](../frontend/src/App.tsx) に、状態・通信・失敗時の処理が集中している | カスタムフック(`useBoard`、`useSearch`)に分けるか、TanStack Query を使う |
| 中 | [追加](../frontend/src/components/AddCard.tsx)と[編集](../frontend/src/components/EditCard.tsx)で、入力欄が重複している。優先度の選択肢は、検索フォームを含めて3か所 | 共通の部品にし、選択肢は `PRIORITY` から作る |
| 中 | [App.tsx](../frontend/src/App.tsx) の `saveCard` は、カードが画面にないと何もせずに戻る。その場合、モーダルが保存中のままになる(通常の操作では起きない想定) | モーダルを閉じて、理由を表示する |
| 低 | React 18.3 を使っている | 新しいプロジェクトの標準は React 19 |
| 低 | 想定外のエラーで画面全体が真っ白になる(Error Boundary がない) | Error Boundary を置く |
| 低 | 応答の JSON や catch した値を `as` で、`data.current!` を `!` で決めつけている(lint の `no-unsafe-type-assertion` は外した) | `instanceof Error` で確認する。応答は必要に応じて検証する |
| 低 | タイトルの入力欄は、画面の表示が「タイトル」、読み上げ名が「カードのタイトル」で違う | `aria-label` をやめ、表示の文字を読み上げ名にする |
| 低 | 「⋯」メニューは、開いてもフォーカスが移らず、矢印キーで選べない | 開いたら最初の項目に移す |
