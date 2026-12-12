-- 開発・動作確認用のテストデータ(Flyway では実行しない。手動で投入する)
-- カードが1件もないときだけ10件を登録する。何度実行しても重複せず、既存のカードは変更しない
INSERT INTO cards (list_id, title, description, priority, due_date, due_complete, position)
SELECT l.id, v.title, v.description, v.priority, v.due_date, v.due_complete, v.position
FROM (VALUES
    (0, 0, '要件の確認',           '受け入れ基準を読み直す',             1,    DATE '2026-12-20', false),
    (0, 1, 'DB設計を見直す',       'テーブルとER図を確認する',           2,    NULL,              false),
    (0, 2, 'APIテストを書く',      'MockMvcで検索を確認する',            2,    DATE '2026-12-18', false),
    (0, 3, '買い物メモ',           NULL,                                 NULL, NULL,              false),
    (1, 0, '検索APIの実装',        'keyword・priority・listIdで絞り込む', 1,   DATE '2026-12-15', false),
    (1, 1, '画面設計',             'ボード画面とモーダルのラフを作る',   3,    DATE '2026-12-10', false),
    (1, 2, '進捗50%の資料作成',    NULL,                                 2,    NULL,              false),
    (2, 0, '開発環境の構築',       'DockerとPostgreSQL 18を用意する',    3,    DATE '2026-12-08', true),
    (2, 1, 'issue_templateの整備', NULL,                                 NULL, NULL,              false),
    (2, 2, 'ER図の作成',           NULL,                                 1,    DATE '2026-12-07', true)
) AS v (list_index, position, title, description, priority, due_date, due_complete)
JOIN (SELECT id, row_number() OVER (ORDER BY position, id) - 1 AS list_index FROM lists) AS l
    ON l.list_index = v.list_index
WHERE NOT EXISTS (SELECT 1 FROM cards);
