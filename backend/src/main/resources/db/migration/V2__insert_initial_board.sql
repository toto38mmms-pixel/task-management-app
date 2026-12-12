-- ボード1件と初期の3リスト。Flyway は同じファイルを1回しか実行しないため、登録は初回だけ
WITH board AS (
    INSERT INTO boards (name) VALUES ('My Task Board') RETURNING id
)
INSERT INTO lists (board_id, name, position)
SELECT board.id, v.name, v.position
FROM board, (VALUES ('未着手', 0), ('進行中', 1), ('完了', 2)) AS v (name, position);
