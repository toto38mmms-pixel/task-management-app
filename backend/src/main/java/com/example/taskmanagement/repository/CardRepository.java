package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.Card;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** cards テーブルの保存・検索などの窓口 */
public interface CardRepository extends JpaRepository<Card, Long> {

    /** ボード内の全カードを position 順で返す(リストごとの振り分けは呼び出し側) */
    List<Card> findByListBoardIdOrderByPositionAscIdAsc(Long boardId);
}
