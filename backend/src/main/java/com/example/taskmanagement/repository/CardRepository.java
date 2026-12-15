package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.Card;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

/** cards テーブルの保存・検索などの窓口 */
public interface CardRepository extends JpaRepository<Card, Long>, JpaSpecificationExecutor<Card> {

    /** ボード内の全カードを position 順で返す(リストごとの振り分けは呼び出し側) */
    List<Card> findByListBoardIdOrderByPositionAscIdAsc(Long boardId);

    List<Card> findByListIdOrderByPositionAscIdAsc(Long listId);

    long countByListId(Long listId);

    long countByListBoardId(Long boardId);

    /** リスト内で一番後ろのカード */
    Optional<Card> findFirstByListIdOrderByPositionDesc(Long listId);
}
