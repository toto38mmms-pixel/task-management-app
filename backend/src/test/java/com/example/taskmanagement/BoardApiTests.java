package com.example.taskmanagement;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.taskmanagement.entity.BoardList;
import com.example.taskmanagement.entity.Card;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.CardRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Sort;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabaseConfig.class)
@Transactional
class BoardApiTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    BoardListRepository lists;

    @Autowired
    CardRepository cards;

    @Test
    void ボード取得はカードのないリストも位置順に返す() throws Exception {
        mvc.perform(get("/api/board"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("My Task Board"))
                .andExpect(jsonPath("$.lists.length()").value(3))
                .andExpect(jsonPath("$.lists[0].name").value("未着手"))
                .andExpect(jsonPath("$.lists[1].name").value("進行中"))
                .andExpect(jsonPath("$.lists[2].name").value("完了"))
                .andExpect(jsonPath("$.lists[0].cards").isEmpty());
    }

    @Test
    void カードはリストごとにposition順で返る() throws Exception {
        BoardList first = firstList();
        saveCard(first, "二番目", 1);
        saveCard(first, "一番目", 0);

        mvc.perform(get("/api/board"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[0].cards.length()").value(2))
                .andExpect(jsonPath("$.lists[0].cards[0].title").value("一番目"))
                .andExpect(jsonPath("$.lists[0].cards[1].title").value("二番目"))
                .andExpect(jsonPath("$.lists[1].cards").isEmpty());
    }

    @Test
    void カードをID指定で1件取得できる() throws Exception {
        BoardList first = firstList();
        Card card = saveCard(first, "ID指定", 0);
        card.setPriority((short) 1);
        card.setDueDate(LocalDate.of(2026, 12, 20));
        cards.flush();

        mvc.perform(get("/api/cards/" + card.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(card.getId()))
                .andExpect(jsonPath("$.listId").value(first.getId()))
                .andExpect(jsonPath("$.title").value("ID指定"))
                .andExpect(jsonPath("$.priority").value(1))
                .andExpect(jsonPath("$.dueDate").value("2026-12-20"))
                .andExpect(jsonPath("$.dueComplete").value(false));
    }

    @Test
    void 存在しないカードIDは404() throws Exception {
        mvc.perform(get("/api/cards/999999")).andExpect(status().isNotFound());
    }

    @Test
    void IDが数字でなければ400() throws Exception {
        mvc.perform(get("/api/cards/abc")).andExpect(status().isBadRequest());
    }

    private BoardList firstList() {
        return lists.findAll(Sort.by("position")).getFirst();
    }

    private Card saveCard(BoardList list, String title, int position) {
        Card card = new Card();
        card.setList(list);
        card.setTitle(title);
        card.setPosition(position);
        return cards.saveAndFlush(card);
    }
}
