package com.example.taskmanagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** テストに @Transactional を付けず、DB にコミットされた行を SQL で確認する */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
class DueAndSortApiTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void 追加したカードを消す() {
        jdbc.update("DELETE FROM cards");
    }

    @Test
    void 完了チェックを付け外しできる() throws Exception {
        long id = insert("A", 0, null, "2026-12-01");

        send(put("/api/cards/" + id + "/due-complete"), "{\"dueComplete\": true}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[0].cards[0].dueComplete").value(true));
        assertThat(dueComplete(id)).isTrue();

        send(put("/api/cards/" + id + "/due-complete"), "{\"dueComplete\": false}").andExpect(status().isOk());
        assertThat(dueComplete(id)).isFalse();
    }

    @Test
    void 完了チェックの誤った指定は保存しない() throws Exception {
        long id = insert("A", 0, null, null);

        send(put("/api/cards/" + id + "/due-complete"), "{\"dueComplete\": true}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("期限のないカードは完了にできません"));
        send(put("/api/cards/" + id + "/due-complete"), "{}").andExpect(status().isBadRequest());
        send(put("/api/cards/999999/due-complete"), "{\"dueComplete\": true}").andExpect(status().isNotFound());
        assertThat(dueComplete(id)).isFalse();
    }

    @Test
    void 優先度順は高い順で未設定は末尾になり同順位は元の順() throws Exception {
        insertSamples();

        sort("priority").andExpect(status().isOk()).andExpect(jsonPath("$.lists[0].cards[0].title").value("B"));

        assertThat(titles()).containsExactly("B", "D", "C", "A", "E");
        assertThat(positions()).containsExactly(0, 1, 2, 3, 4);
    }

    @Test
    void 期限順は近い順で未設定は末尾になる() throws Exception {
        insertSamples();

        sort("dueDate").andExpect(status().isOk());

        assertThat(titles()).containsExactly("D", "C", "A", "B", "E");
    }

    @Test
    void 優先度が同じカードは期限順になる() throws Exception {
        insertSamples();

        sort("priorityThenDueDate").andExpect(status().isOk());

        assertThat(titles()).containsExactly("D", "B", "C", "A", "E");
    }

    @Test
    void 並べ替えの誤った指定は順番を変えない() throws Exception {
        insertSamples();

        sort("title").andExpect(status().isBadRequest());
        send(post("/api/lists/" + listId() + "/sort"), "{}").andExpect(status().isBadRequest());
        send(post("/api/lists/999999/sort"), "{\"by\": \"priority\"}").andExpect(status().isNotFound());

        assertThat(titles()).containsExactly("A", "B", "C", "D", "E");
    }

    private void insertSamples() {
        insert("A", 0, 3, "2026-12-20");
        insert("B", 1, 1, null);
        insert("C", 2, 2, "2026-12-10");
        insert("D", 3, 1, "2026-12-05");
        insert("E", 4, null, null);
    }

    private long insert(String title, int position, Integer priority, String dueDate) {
        return jdbc.queryForObject(
                "INSERT INTO cards (list_id, title, position, priority, due_date) "
                        + "VALUES (?, ?, ?, ?, CAST(? AS date)) RETURNING id",
                Long.class, listId(), title, position, priority, dueDate);
    }

    private long listId() {
        return jdbc.queryForObject("SELECT id FROM lists ORDER BY position LIMIT 1", Long.class);
    }

    private ResultActions sort(String by) throws Exception {
        return send(post("/api/lists/" + listId() + "/sort"), "{\"by\": \"" + by + "\"}");
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String body) throws Exception {
        return mvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private Boolean dueComplete(long id) {
        return jdbc.queryForObject("SELECT due_complete FROM cards WHERE id = ?", Boolean.class, id);
    }

    private List<String> titles() {
        return jdbc.queryForList("SELECT title FROM cards ORDER BY position", String.class);
    }

    private List<Integer> positions() {
        return jdbc.queryForList("SELECT position FROM cards ORDER BY position", Integer.class);
    }
}
