package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.BoardList;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** lists テーブルの保存・検索などの窓口 */
public interface BoardListRepository extends JpaRepository<BoardList, Long> {

    List<BoardList> findByBoardIdOrderByPositionAscIdAsc(Long boardId);
}
