package com.example.taskmanagement;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.taskmanagement.entity.BoardList;
import com.example.taskmanagement.entity.Card;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.BoardRepository;
import com.example.taskmanagement.repository.CardRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Import(TestDatabaseConfig.class)
@Transactional
class BoardSchemaTests {

    @Autowired
    BoardRepository boards;

    @Autowired
    BoardListRepository lists;

    @Autowired
    CardRepository cards;

    @Autowired
    EntityManager entityManager;

    @Test
    void 初期データはボード1件と3リスト() {
        assertThat(boards.count()).isEqualTo(1);
        assertThat(lists.findAll(Sort.by("position")))
                .extracting(BoardList::getName)
                .containsExactly("未着手", "進行中", "完了");
    }

    @Test
    void カードを保存すると期限の完了チェックは外れている() {
        Long id = cards.save(newCard()).getId();
        entityManager.flush();
        entityManager.clear();

        Card saved = cards.findById(id).orElseThrow();

        assertThat(saved.isDueComplete()).isFalse();
        assertThat(saved.getPriority()).isNull();
    }

    @Test
    void リストを削除すると中のカードも削除される() {
        Card card = cards.save(newCard());
        Long listId = card.getList().getId();
        entityManager.flush();
        entityManager.clear();

        lists.deleteById(listId);
        entityManager.flush();
        entityManager.clear();

        assertThat(cards.count()).isZero();
    }

    private Card newCard() {
        Card card = new Card();
        card.setList(lists.findAll(Sort.by("position")).getFirst());
        card.setTitle("テスト");
        card.setPosition(0);
        return card;
    }
}
