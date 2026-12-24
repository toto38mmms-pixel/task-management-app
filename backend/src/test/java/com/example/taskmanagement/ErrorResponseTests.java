package com.example.taskmanagement;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** エラーの応答(HTTP の状態と文言)は画面に出るので、変わらないことを確認する。どれも何も保存しない */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
class ErrorResponseTests {

    @Autowired
    MockMvc mvc;

    @Test
    void カードの追加() throws Exception {
        expect(post("/api/cards"), "{}", 400, "タイトルを入力してください");
        expect(post("/api/cards"), "{\"title\": \"A\", \"description\": \"%s\"}".formatted("あ".repeat(1001)),
                400, "メモは1000文字以内で入力してください");
        expect(post("/api/cards"), "{\"title\": \"A\", \"priority\": 4}", 400, "priority は 1〜3 で指定してください");
        expect(post("/api/cards"), "{\"title\": \"A\", \"dueDate\": \"+10000-01-01\"}",
                400, "期限の年は 1〜9999 で指定してください");
        expect(post("/api/cards"), "{\"title\": \"A\"}", 400, "listId を指定してください");
        expect(post("/api/cards"), "{\"title\": \"A\", \"listId\": 999999}", 404, "リストが見つかりません");
        // 誤りが複数あるときは、タイトル、メモ、優先度、期限、listId の順で最初の1つを返す
        expect(post("/api/cards"), "{\"title\": \" \", \"priority\": 4}", 400, "タイトルを入力してください");
        expect(post("/api/cards"), "{\"title\": \"A\", \"priority\": 4, \"dueDate\": \"+10000-01-01\"}",
                400, "priority は 1〜3 で指定してください");
    }

    @Test
    void カードの更新と移動() throws Exception {
        expect(put("/api/cards/999999"), "{\"title\": \"　\"}", 400, "タイトルを入力してください");
        expect(put("/api/cards/999999"), "{\"title\": \"%s\"}".formatted("あ".repeat(101)),
                400, "100文字以内で入力してください");
        expect(put("/api/cards/999999"), "{\"position\": -1}", 400, "listId を指定してください");
        expect(put("/api/cards/999999"), "{}", 404, "カードが見つかりません");
        expect(put("/api/cards/999999/move"), "{}", 400, "listId を指定してください");
        expect(put("/api/cards/999999/move"), "{\"listId\": 1}", 404, "カードが見つかりません");
    }

    @Test
    void リストと検索とカードの取得と削除() throws Exception {
        expect(post("/api/lists"), "{}", 400, "リスト名を入力してください");
        expect(put("/api/lists/999999"), "{\"name\": \"%s\"}".formatted("あ".repeat(51)),
                400, "50文字以内で入力してください");
        expect(put("/api/lists/999999"), "{\"name\": \"A\"}", 404, "リストが見つかりません");
        expect(get("/api/cards/search?priority=0"), "", 400, "priority は 1〜3 で指定してください");
        expect(get("/api/cards/search?priority=4"), "", 400, "priority は 1〜3 で指定してください");
        expect(get("/api/cards/999999"), "", 404, "カードが見つかりません");
        expect(delete("/api/cards/999999"), "", 404, "カードが見つかりません");
    }

    private void expect(MockHttpServletRequestBuilder request, String body, int code, String detail) throws Exception {
        mvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(code))
                .andExpect(jsonPath("$.status").value(code))
                .andExpect(jsonPath("$.detail").value(detail));
    }
}
