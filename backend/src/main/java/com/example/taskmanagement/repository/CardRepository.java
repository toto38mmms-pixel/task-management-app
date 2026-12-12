package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.Card;
import org.springframework.data.jpa.repository.JpaRepository;

/** cards テーブルの保存・検索などの窓口 */
public interface CardRepository extends JpaRepository<Card, Long> {
}
