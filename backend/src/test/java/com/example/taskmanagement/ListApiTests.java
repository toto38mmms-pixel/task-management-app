package com.example.taskmanagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** テストに @Transactional を付けず、DB にコミットされた行を SQL で確認する */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
// 初期の3リストも書き換えるので、他のテストと DB を共有しない
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class ListApiTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void 初期状態に戻す() {
        jdbc.update("DELETE FROM lists");
        jdbc.update("INSERT INTO lists (board_id, name, position) "
                + "SELECT b.id, v.name, v.position FROM boards b, "
                + "(VALUES ('未着手', 0), ('進行中', 1), ('完了', 2)) AS v (name, position)");
    }

    @Test
    void 追加したリストは右端に保存される() throws Exception {
        send(post("/api/lists"), "  保留  ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.lists[3].name").value("保留"))
                .andExpect(jsonPath("$.lists[3].position").value(3));

        assertThat(names()).containsExactly("未着手", "進行中", "完了", "保留");
    }

    @Test
    void 名前を変更できる() throws Exception {
        send(put("/api/lists/" + listId(1)), "作業中")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[1].name").value("作業中"));

        assertThat(names()).containsExactly("未着手", "作業中", "完了");
    }

    @Test
    void 空や51文字以上の名前は保存しない() throws Exception {
        for (String name : new String[] {"", "  ", "　", "あ".repeat(51)}) {
            send(post("/api/lists"), name).andExpect(status().isBadRequest());
            send(put("/api/lists/" + listId(0)), name).andExpect(status().isBadRequest());
        }
        assertThat(names()).containsExactly("未着手", "進行中", "完了");

        // 絵文字も1文字と数える
        send(post("/api/lists"), "😀".repeat(50)).andExpect(status().isCreated());
    }

    @Test
    void リストは20個まで() throws Exception {
        for (int i = 4; i <= 20; i++) {
            send(post("/api/lists"), "リスト" + i).andExpect(status().isCreated());
        }

        send(post("/api/lists"), "21個目")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("リストは20個までです"));
        assertThat(names()).hasSize(20);
    }

    @Test
    void 削除すると中のカードも消えて順番が振り直される() throws Exception {
        long target = listId(0);
        insertCard(target);
        insertCard(target);
        insertCard(listId(1));

        mvc.perform(delete("/api/lists/" + target))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists.length()").value(2))
                .andExpect(jsonPath("$.lists[0].cards.length()").value(1));

        assertThat(names()).containsExactly("進行中", "完了");
        assertThat(jdbc.queryForList("SELECT position FROM lists ORDER BY position", Integer.class))
                .containsExactly(0, 1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cards", Integer.class)).isEqualTo(1);
    }

    @Test
    void ないリストは404() throws Exception {
        send(put("/api/lists/999999"), "名前").andExpect(status().isNotFound());
        mvc.perform(delete("/api/lists/999999")).andExpect(status().isNotFound());
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String name) throws Exception {
        return mvc.perform(request.contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"%s\"}".formatted(name)));
    }

    private List<String> names() {
        return jdbc.queryForList("SELECT name FROM lists ORDER BY position", String.class);
    }

    private long listId(int index) {
        return jdbc.queryForList("SELECT id FROM lists ORDER BY position", Long.class).get(index);
    }

    private void insertCard(long listId) {
        jdbc.update("INSERT INTO cards (list_id, title, position) VALUES (?, 'カード', 0)", listId);
    }
}
