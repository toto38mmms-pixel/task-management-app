package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.Board;
import org.springframework.data.jpa.repository.JpaRepository;

/** boards テーブルの保存・検索などの窓口 */
public interface BoardRepository extends JpaRepository<Board, Long> {
}
