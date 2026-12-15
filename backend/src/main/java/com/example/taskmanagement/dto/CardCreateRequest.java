package com.example.taskmanagement.dto;

import java.time.LocalDate;

/** POST /api/cards のリクエスト(入力の確認は BoardService で行う)。priority・dueDate は任意 */
public record CardCreateRequest(
        Long listId, String title, String description, Short priority, LocalDate dueDate) {
}
