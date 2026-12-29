# 品質チェック

> 📎 親文書: [要件定義書](requirements.md)

2026-12-17 に、React と Spring Boot の一般的な書き方と比べて確認した結果です([#41](https://github.com/toto38mmms-pixel/task-management-app/issues/41))。
重要度「中」の指摘は直しました([#43](https://github.com/toto38mmms-pixel/task-management-app/issues/43)、4章)。下の「低」の指摘は**まだ直していません**。直すときは issue を作ります。

## 1. 静的チェック

| 対象 | 実行 | 内容 |
|---|---|---|
| フロント | `cd frontend && npm run lint` | oxlint(correctness / suspicious、React、アクセシビリティ、Vitest、import、型の情報を使うチェック)。警告も失敗にする |
| バックエンド | `cd backend && ./gradlew check` | コンパイラの警告をすべて失敗にする、Checkstyle、SpotBugs、テスト |

外したルールと理由は、[.oxlintrc.json](../frontend/.oxlintrc.json)、[checkstyle.xml](../backend/config/checkstyle/checkstyle.xml)、[exclude.xml](../backend/config/spotbugs/exclude.xml) のコメントにあります。
コードの整形ツール(フォーマッタ)と、GitHub Actions での自動実行は入れていません。

## 2. 指摘(バックエンド)

重要度: **低** = 今の使い方では困らない

| 重要度 | 指摘 | 一般的な書き方 |
|---|---|---|
| 低 | `PUT /api/cards/{id}` は、`title` の null が「変更なし」、`description` などの null が「削除」で、意味が混ざっている | PUT は全項目の置き換えにするか、部分更新は PATCH にする |
| 低 | ボードの取得 `boards.findAll().stream().findFirst()` が2か所にある。`priority` の範囲の指定も、追加・更新・検索の3か所にある | `findFirstByOrderByIdAsc()` を用意し、検証は1か所にする |
| 低 | 優先度が 1〜3 の数値のまま | enum と `AttributeConverter` |
| 低 | カード追加の 201 の応答に `Location` がない | `ResponseEntity.created(...)` |
| 低 | 検索の条件で、列名を文字列で指定している | JPA メタモデル(`Card_`)か、`@Query` |
| 低 | 上限の確認は、同時に追加すると超えることがある(1人利用なので実害は小さい。NF-18) | ロックか、DB の制約 |

## 3. 指摘(フロントエンド)

| 重要度 | 指摘 | 一般的な書き方 |
|---|---|---|
| 低 | React 18.3 を使っている | 新しいプロジェクトの標準は React 19 |
| 低 | 想定外のエラーで画面全体が真っ白になる(Error Boundary がない) | Error Boundary を置く |
| 低 | 応答の JSON や catch した値を `as` で、`data.current!` を `!` で決めつけている(lint の `no-unsafe-type-assertion` は外した) | `instanceof Error` で確認する。応答は必要に応じて検証する |
| 低 | タイトルの入力欄は、画面の表示が「タイトル」、読み上げ名が「カードのタイトル」で違う | `aria-label` をやめ、表示の文字を読み上げ名にする |
| 低 | 「⋯」メニューは、開いてもフォーカスが移らず、矢印キーで選べない | 開いたら最初の項目に移す |

## 4. 直した指摘(重要度: 中、#43)

API の応答(HTTP の状態とエラーの文言)と画面の操作は、下の「変わった点」を除いて変えていません。

| 指摘 | 対応 |
|---|---|
| 入力チェックがサービスの中の手書き | リクエストの DTO に Bean Validation を付けた。文字数は `@CodePointLength` で今と同じ数え方 |
| サービス層が HTTP の `ResponseStatusException` を投げている | 業務の例外を投げ、[ApiExceptionHandler](../backend/src/main/java/com/example/taskmanagement/controller/ApiExceptionHandler.java) で HTTP の状態に変える |
| `BoardService` が、ボードの取得とカードの操作を両方持つ | カードの操作を [CardService](../backend/src/main/java/com/example/taskmanagement/service/CardService.java) に分けた |
| `App.tsx` に、状態・通信・失敗時の処理が集中している | [useBoard](../frontend/src/hooks/useBoard.ts) と [useSearch](../frontend/src/hooks/useSearch.ts) に分けた |
| 追加と編集で、入力欄と優先度の選択肢が重複している | [CardFields](../frontend/src/components/CardFields.tsx) と [PriorityOptions](../frontend/src/components/PriorityOptions.tsx) にした |
| `saveCard` は、カードが画面にないとモーダルが保存中のままになる | モーダルを閉じて「カードが見つかりません」を表示する |

変わった点:

- 上の表の最後の行(不具合の修正)
- 移動先の `position` が負の値で、カードも存在しない場合は、404 ではなく 400 を返す(入力チェックを、カードを探す前に行うため)。画面からは、この指定は送らない

## 5. AWS デプロイ後の確認(2026-12-29、#60)

段階 `full` で実行しました。次回からは、[品質チェックのスキル](../.claude/skills/quality-check/SKILL.md)の手順で行います。

```bash
bash .claude/skills/quality-check/scripts/check.sh full
```

| 項目 | 結果 |
|---|---|
| フロントの lint・テスト(73件)・ビルド | OK |
| バックエンドの `./gradlew check`(テスト 54件) | OK |
| フロントの依存の脆弱性(`npm audit`) | 0件 |
| Terraform の整形・構文 | OK |
| シェルスクリプトの構文 | OK |
| 追跡中のファイルと履歴の秘密情報 | 見つからない |

未確認: バックエンドの依存の脆弱性(調べる道具を入れていない)、シェルスクリプトの静的チェック(shellcheck を入れていない)、AWS 上の実際の状態(EC2 と RDS は停止中)。

### 指摘(インフラ・デプロイ)

`infra/` と `deploy/` を読んで確認しました。重要度「高」「中」はありません。**まだ直していません**。

| 重要度 | 指摘 | 一般的な書き方 |
|---|---|---|
| 低 | 通信が HTTP(公開範囲は自分の IP だけ) | 独自ドメインと証明書で HTTPS にする |
| 低 | 8080 も自分の IP に開いている。画面は nginx が中継するので、8080 はなくても動く | Spring Boot は `127.0.0.1` だけで受け、公開は 80 だけにする |
| 低 | アプリが DB の管理者ユーザーで接続している | アプリ用の権限が小さいユーザーを作る |
| 低 | DB への接続は `sslmode=require`(サーバー証明書は検証しない) | `verify-full` と RDS の CA 証明書 |
| 低 | `deploy.sh` は JAR を上書きするので、失敗したときに前の版へ戻せない | 版ごとに置き、切り替える |
| 低 | 古い説明が残っている。`outputs.tf` の「配置は別の issue」「VPC の中からだけ」(実際は EC2 からだけ)、`ec2.tf` の「作り直すと DB が消える」(DB は RDS に移した) | 説明を今の構成に合わせる |
| 低 | EC2 に、使っていない `postgresql18-server` を入れている | 必要なものだけ入れる |
