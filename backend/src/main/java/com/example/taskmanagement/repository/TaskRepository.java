package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.Task;
import org.springframework.data.jpa.repository.JpaRepository;

/** tasks テーブルの保存・検索などの窓口 */
public interface TaskRepository extends JpaRepository<Task, Long> {
}
