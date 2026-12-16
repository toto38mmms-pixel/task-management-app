package com.example.taskmanagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/** テストに @Transactional を付けず、DB にコミットされた行を SQL で確認する */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
class CardDeleteApiTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void 追加したカードを消す() {
        jdbc.update("DELETE FROM cards");
    }

    @Test
    void 行を削除して残りの順番を振り直す() throws Exception {
        insert("A", 0);
        long b = insert("B", 1);
        insert("C", 2);

        mvc.perform(delete("/api/cards/" + b))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[0].cards.length()").value(2))
                .andExpect(jsonPath("$.lists[0].cards[1].title").value("C"));

        List<Map<String, Object>> rows = jdbc.queryForList("SELECT title, position FROM cards ORDER BY position");
        assertThat(rows).extracting(row -> row.get("title")).containsExactly("A", "C");
        assertThat(rows).extracting(row -> row.get("position")).containsExactly(0, 1);
    }

    @Test
    void ないカードは404でほかのカードは残る() throws Exception {
        insert("A", 0);

        mvc.perform(delete("/api/cards/999999")).andExpect(status().isNotFound());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM cards", Long.class)).isEqualTo(1);
    }

    private long insert(String title, int position) {
        return jdbc.queryForObject(
                "INSERT INTO cards (list_id, title, position) "
                        + "SELECT id, ?, ? FROM lists ORDER BY position LIMIT 1 RETURNING id",
                Long.class, title, position);
    }
}
