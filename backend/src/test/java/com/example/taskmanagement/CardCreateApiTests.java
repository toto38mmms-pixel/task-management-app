package com.example.taskmanagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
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
class CardCreateApiTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void 追加したカードを消す() {
        jdbc.update("DELETE FROM cards");
    }

    @Test
    void 追加したカードはDBに保存されリストの末尾に並ぶ() throws Exception {
        long listId = listId(0);

        create(listId, "  牛乳を買う  ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.listId").value(listId))
                .andExpect(jsonPath("$.title").value("牛乳を買う"))
                .andExpect(jsonPath("$.position").value(0))
                .andExpect(jsonPath("$.dueComplete").value(false));
        create(listId, "掃除").andExpect(jsonPath("$.position").value(1));

        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT title, position FROM cards WHERE list_id = ? ORDER BY position", listId);
        assertThat(rows).extracting(row -> row.get("title")).containsExactly("牛乳を買う", "掃除");
        assertThat(rows).extracting(row -> row.get("position")).containsExactly(0, 1);

        mvc.perform(get("/api/board"))
                .andExpect(jsonPath("$.lists[0].cards[0].title").value("牛乳を買う"))
                .andExpect(jsonPath("$.lists[0].cards[1].title").value("掃除"));
    }

    @Test
    void タイトルは100文字まで保存できる() throws Exception {
        create(listId(0), "あ".repeat(100)).andExpect(status().isCreated());
        // 絵文字は Java では2つ分の長さになるが、1文字と数える
        create(listId(0), "😀".repeat(100)).andExpect(status().isCreated());

        assertThat(cardCount()).isEqualTo(2);
    }

    @Test
    void 空や101文字以上のタイトルは追加しない() throws Exception {
        for (String title : new String[] {"", "   ", "　"}) {
            create(listId(0), title)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("タイトルを入力してください"));
        }
        create(listId(0), "あ".repeat(101))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("100文字以内で入力してください"));
        send("{\"listId\": %d}".formatted(listId(0))).andExpect(status().isBadRequest());

        assertThat(cardCount()).isZero();
    }

    @Test
    void リストの指定がないか存在しなければ追加しない() throws Exception {
        send("{\"title\": \"タスク\"}").andExpect(status().isBadRequest());
        create(999999, "タスク").andExpect(status().isNotFound());

        assertThat(cardCount()).isZero();
    }

    @Test
    void 一つのリストは100枚まで() throws Exception {
        insertCards(listId(0), 100);

        create(listId(0), "101枚目")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("1つのリストに追加できるカードは100枚までです"));
        create(listId(1), "別のリストには追加できる").andExpect(status().isCreated());
    }

    @Test
    void 全体で500枚まで() throws Exception {
        // 1リスト100枚の上限を超えるが、全体の上限だけを確かめるために直接入れる
        insertCards(listId(0), 500);

        create(listId(1), "501枚目")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("カードは全体で500枚までです"));
    }

    @Test
    void メモを付けて追加できる() throws Exception {
        send("{\"listId\": %d, \"title\": \"A\", \"description\": \"  詳しい内容  \"}".formatted(listId(0)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.description").value("詳しい内容"));
        send("{\"listId\": %d, \"title\": \"B\", \"description\": \"  \"}".formatted(listId(0)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.description").doesNotExist());

        assertThat(jdbc.queryForList("SELECT description FROM cards ORDER BY id", String.class))
                .containsExactly("詳しい内容", null);
    }

    @Test
    void 長すぎるメモは追加しない() throws Exception {
        send("{\"listId\": %d, \"title\": \"A\", \"description\": \"%s\"}".formatted(listId(0), "あ".repeat(1001)))
                .andExpect(status().isBadRequest());

        assertThat(cardCount()).isZero();
    }

    @Test
    void 優先度と期限を指定して追加できる_範囲外は保存しない() throws Exception {
        long listId = listId(0);

        send("{\"listId\": %d, \"title\": \"A\", \"priority\": 1, \"dueDate\": \"2026-12-31\"}".formatted(listId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.priority").value(1))
                .andExpect(jsonPath("$.dueDate").value("2026-12-31"));
        send("{\"listId\": %d, \"title\": \"B\", \"priority\": 4}".formatted(listId))
                .andExpect(status().isBadRequest());
        send("{\"listId\": %d, \"title\": \"C\", \"dueDate\": \"+10000-01-01\"}".formatted(listId))
                .andExpect(status().isBadRequest());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM cards", Integer.class)).isEqualTo(1);
    }

    private ResultActions create(long listId, String title) throws Exception {
        return send("{\"listId\": %d, \"title\": \"%s\"}".formatted(listId, title));
    }

    private ResultActions send(String body) throws Exception {
        return mvc.perform(post("/api/cards").contentType(MediaType.APPLICATION_JSON).content(body));
    }

    /** 左から index 番目のリストの ID */
    private long listId(int index) {
        return jdbc.queryForList("SELECT id FROM lists ORDER BY position", Long.class).get(index);
    }

    private int cardCount() {
        return jdbc.queryForObject("SELECT count(*) FROM cards", Integer.class);
    }

    private void insertCards(long listId, int count) {
        jdbc.update("INSERT INTO cards (list_id, title, position) SELECT ?, 'カード', n FROM generate_series(1, ?) AS n",
                listId, count);
    }
}
