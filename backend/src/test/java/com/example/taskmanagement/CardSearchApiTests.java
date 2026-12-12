package com.example.taskmanagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.CardRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
@Transactional
class CardSearchApiTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    BoardListRepository lists;

    @Autowired
    CardRepository cards;

    @BeforeEach
    void テストデータを投入する() throws IOException {
        runSeed();
    }

    @Test
    void テストデータは2回実行しても10件() throws IOException {
        runSeed();

        assertThat(cards.count()).isEqualTo(10);
    }

    @Test
    void 条件なしは全件をリストと位置の順に返す() throws Exception {
        mvc.perform(get("/api/cards/search"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(10))
                .andExpect(jsonPath("$[0].title").value("要件の確認"))
                .andExpect(jsonPath("$[4].title").value("検索APIの実装"))
                .andExpect(jsonPath("$[9].title").value("ER図の作成"));
    }

    @Test
    void キーワードはタイトルと説明を大文字小文字を区別せず検索する() throws Exception {
        mvc.perform(get("/api/cards/search").param("keyword", "er図"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", contains("DB設計を見直す", "ER図の作成")));
    }

    @Test
    void パーセントとアンダースコアは普通の文字として検索する() throws Exception {
        mvc.perform(get("/api/cards/search").param("keyword", "%"))
                .andExpect(jsonPath("$[*].title", contains("進捗50%の資料作成")));
        mvc.perform(get("/api/cards/search").param("keyword", "_"))
                .andExpect(jsonPath("$[*].title", contains("issue_templateの整備")));
    }

    @Test
    void 優先度とリストとキーワードはANDで絞り込む() throws Exception {
        Long inProgress = lists.findAll(Sort.by("position")).get(1).getId();

        mvc.perform(get("/api/cards/search").param("priority", "1"))
                .andExpect(jsonPath("$[*].title", contains("要件の確認", "検索APIの実装", "ER図の作成")));
        mvc.perform(get("/api/cards/search")
                        .param("keyword", "api")
                        .param("priority", "1")
                        .param("listId", inProgress.toString()))
                .andExpect(jsonPath("$[*].title", contains("検索APIの実装")));
    }

    @Test
    void 該当なしは空の配列() throws Exception {
        mvc.perform(get("/api/cards/search").param("keyword", "存在しない言葉"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mvc.perform(get("/api/cards/search").param("listId", "999999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void 不正な値は400() throws Exception {
        for (String priority : new String[] {"0", "4", "high"}) {
            mvc.perform(get("/api/cards/search").param("priority", priority))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(get("/api/cards/search").param("listId", "abc"))
                .andExpect(status().isBadRequest());
    }

    private void runSeed() throws IOException {
        jdbc.execute(Files.readString(Path.of("testdata/seed.sql")));
    }
}
