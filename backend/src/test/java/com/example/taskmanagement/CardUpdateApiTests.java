package com.example.taskmanagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** テストに @Transactional を付けず、DB にコミットされた行を SQL で確認する */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
class CardUpdateApiTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void 追加したカードを消す() {
        jdbc.update("DELETE FROM cards");
    }

    @Test
    void 優先度と期限を保存する() throws Exception {
        long id = insert(listId(0), "A", 0);

        update(id, "{\"priority\": 1, \"dueDate\": \"2026-12-20\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[0].cards[0].priority").value(1))
                .andExpect(jsonPath("$.lists[0].cards[0].dueDate").value("2026-12-20"))
                .andExpect(jsonPath("$.lists[0].cards[0].title").value("A"));

        assertThat(row(id).get("priority")).hasToString("1");
        assertThat(row(id).get("due_date")).hasToString("2026-12-20");
    }

    @Test
    void nullは未設定にし期限を消すと完了チェックも外す() throws Exception {
        long id = insert(listId(0), "A", 0);
        jdbc.update("UPDATE cards SET priority = 2, due_date = DATE '2026-12-20', due_complete = true"
                + " WHERE id = ?", id);

        update(id, "{\"priority\": null, \"dueDate\": null}").andExpect(status().isOk());

        assertThat(row(id).get("priority")).isNull();
        assertThat(row(id).get("due_date")).isNull();
        assertThat(row(id).get("due_complete")).isEqualTo(false);
    }

    @Test
    void 不正な値やないカードは保存しない() throws Exception {
        long id = insert(listId(0), "A", 0);

        update(id, "{\"priority\": 4}").andExpect(status().isBadRequest());
        update(id, "{\"priority\": 0}").andExpect(status().isBadRequest());
        update(id, "{\"dueDate\": \"2026-02-30\"}").andExpect(status().isBadRequest());
        update(id, "{\"dueDate\": \"+10000-01-01\"}").andExpect(status().isBadRequest());
        update(999999, "{\"priority\": 1}").andExpect(status().isNotFound());
        update(id, "{\"priority\": 1, \"position\": 0}").andExpect(status().isBadRequest());
        update(id, "{\"priority\": 1, \"listId\": 999999}").andExpect(status().isNotFound());

        assertThat(row(id).get("priority")).isNull();
        assertThat(row(id).get("due_date")).isNull();
    }

    @Test
    void 移動と優先度と期限をまとめて保存する() throws Exception {
        long id = insert(listId(0), "A", 0);
        insert(listId(1), "B", 0);

        update(id, "{\"priority\": 2, \"dueDate\": \"2026-12-20\", \"listId\": %d, \"position\": 0}"
                .formatted(listId(1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[1].cards[0].title").value("A"))
                .andExpect(jsonPath("$.lists[1].cards[0].priority").value(2));

        assertOrder(1, "A", "B");
        assertThat(row(id).get("due_date")).hasToString("2026-12-20");
    }

    @Test
    void 移動を断るときは優先度と期限も保存しない() throws Exception {
        long id = insert(listId(0), "A", 0);
        jdbc.update("INSERT INTO cards (list_id, title, position) SELECT ?, 'カード', n - 1 "
                + "FROM generate_series(1, 100) AS n",
                listId(1));

        update(id, "{\"priority\": 1, \"dueDate\": \"2026-12-20\", \"listId\": %d}".formatted(listId(1)))
                .andExpect(status().isConflict());

        assertOrder(0, "A");
        assertThat(row(id).get("priority")).isNull();
        assertThat(row(id).get("due_date")).isNull();
    }

    /** 移動するカードを書き込んだあと、移動元の振り直しで DB がエラーになる場合 */
    @Test
    void 保存の途中で失敗したら移動も優先度も期限も元のままになる() throws Exception {
        long a = insert(listId(0), "A", 0);
        insert(listId(0), "失敗", 1);
        jdbc.execute("""
                CREATE FUNCTION fail_update() RETURNS trigger LANGUAGE plpgsql AS
                $$ BEGIN RAISE EXCEPTION '途中で失敗'; END $$""");
        jdbc.execute("CREATE TRIGGER fail_update BEFORE UPDATE ON cards"
                + " FOR EACH ROW WHEN (NEW.title = '失敗') EXECUTE FUNCTION fail_update()");
        try {
            String body = "{\"priority\": 1, \"dueDate\": \"2026-12-20\", \"listId\": %d}".formatted(listId(1));

            assertThatThrownBy(() -> update(a, body)).hasStackTraceContaining("途中で失敗");

            assertOrder(0, "A", "失敗");
            assertOrder(1);
            assertThat(row(a).get("priority")).isNull();
            assertThat(row(a).get("due_date")).isNull();
        } finally {
            jdbc.execute("DROP TRIGGER fail_update ON cards");
            jdbc.execute("DROP FUNCTION fail_update");
        }
    }

    @Test
    void 同じリスト内で並び替える() throws Exception {
        long a = insert(listId(0), "A", 0);
        insert(listId(0), "B", 1);
        long c = insert(listId(0), "C", 2);

        move(c, listId(0), 0)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[0].cards[0].title").value("C"))
                .andExpect(jsonPath("$.lists[0].cards[2].title").value("B"));
        assertOrder(0, "C", "A", "B");

        move(c, listId(0), 2);
        assertOrder(0, "A", "B", "C");
        move(a, listId(0), 1);
        assertOrder(0, "B", "A", "C");
    }

    @Test
    void 別のリストへ移動して両方の順番を振り直す() throws Exception {
        insert(listId(0), "A", 0);
        long b = insert(listId(0), "B", 1);
        insert(listId(0), "C", 2);
        insert(listId(1), "D", 0);
        insert(listId(1), "E", 1);

        move(b, listId(1), 1)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[1].cards[1].title").value("B"));
        assertOrder(0, "A", "C");
        assertOrder(1, "D", "B", "E");

        // 位置の指定がないときと、末尾より大きいときは末尾
        move(b, listId(2), null);
        assertOrder(2, "B");
        move(b, listId(1), 99);
        assertOrder(1, "D", "E", "B");
    }

    @Test
    void 移動先が100枚なら移動しないが100枚のリスト内の並び替えはできる() throws Exception {
        long id = insert(listId(0), "A", 0);
        jdbc.update("INSERT INTO cards (list_id, title, position) SELECT ?, 'カード', n - 1 "
                + "FROM generate_series(1, 100) AS n",
                listId(1));

        move(id, listId(1), 0)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("1つのリストに追加できるカードは100枚までです"));
        assertOrder(0, "A");

        long last =
                jdbc.queryForObject("SELECT id FROM cards WHERE list_id = ? AND position = 99", Long.class, listId(1));
        move(last, listId(1), 0).andExpect(status().isOk());
    }

    @Test
    void 移動先の指定が不正なら移動しない() throws Exception {
        long id = insert(listId(0), "A", 0);

        send(id + "/move", "{\"position\": 0}").andExpect(status().isBadRequest());
        move(id, listId(1), -1).andExpect(status().isBadRequest());
        move(id, 999999, 0).andExpect(status().isNotFound());
        move(999999, listId(1), 0).andExpect(status().isNotFound());

        assertOrder(0, "A");
    }

    @Test
    void メモを保存し空にすると未設定に戻す() throws Exception {
        long id = insert(listId(0), "A", 0);

        update(id, "{\"description\": \"  買うもの: 牛乳\\n卵  \"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[0].cards[0].description").value("買うもの: 牛乳\n卵"));
        assertThat(row(id).get("description")).isEqualTo("買うもの: 牛乳\n卵");

        update(id, "{\"description\": \"\"}").andExpect(status().isOk());
        assertThat(row(id).get("description")).isNull();
    }

    @Test
    void メモは1000文字まで保存でき1001文字以上は保存しない() throws Exception {
        long id = insert(listId(0), "A", 0);

        update(id, "{\"description\": \"%s\"}".formatted("あ".repeat(1000))).andExpect(status().isOk());
        update(id, "{\"description\": \"%s\"}".formatted("い".repeat(1001))).andExpect(status().isBadRequest());

        assertThat((String) row(id).get("description")).hasSize(1000).startsWith("あ");
    }

    @Test
    void タイトルを変更でき_空や101文字以上は保存しない_指定しなければ変えない() throws Exception {
        long id = insert(listId(0), "元", 0);

        update(id, "{\"title\": \"  新しい  \"}").andExpect(status().isOk());
        assertThat(row(id).get("title")).isEqualTo("新しい");

        update(id, "{\"title\": \"   \"}").andExpect(status().isBadRequest());
        update(id, "{\"title\": \"%s\"}".formatted("あ".repeat(101))).andExpect(status().isBadRequest());
        assertThat(row(id).get("title")).isEqualTo("新しい");

        update(id, "{\"description\": \"メモ\"}").andExpect(status().isOk());
        assertThat(row(id).get("title")).isEqualTo("新しい");
    }

    private ResultActions update(long id, String body) throws Exception {
        return send(String.valueOf(id), body);
    }

    private ResultActions move(long id, long listId, Integer position) throws Exception {
        return send(id + "/move", "{\"listId\": %d, \"position\": %s}".formatted(listId, position));
    }

    private ResultActions send(String path, String body) throws Exception {
        return mvc.perform(put("/api/cards/" + path).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    /** 左から index 番目のリストの ID */
    private long listId(int index) {
        return jdbc.queryForList("SELECT id FROM lists ORDER BY position", Long.class).get(index);
    }

    private long insert(long listId, String title, int position) {
        return jdbc.queryForObject("INSERT INTO cards (list_id, title, position) VALUES (?, ?, ?) RETURNING id",
                Long.class, listId, title, position);
    }

    private Map<String, Object> row(long id) {
        return jdbc.queryForMap("SELECT * FROM cards WHERE id = ?", id);
    }

    /** リスト内の並びと、position が 0 からの連番であることを確認する */
    private void assertOrder(int listIndex, String... titles) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT title, position FROM cards WHERE list_id = ? ORDER BY position", listId(listIndex));
        assertThat(rows).extracting(r -> r.get("title")).containsExactly((Object[]) titles);
        assertThat(rows).extracting(r -> r.get("position"))
                .containsExactly(IntStream.range(0, titles.length).boxed().toArray());
    }
}
