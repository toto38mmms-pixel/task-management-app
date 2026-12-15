package com.example.taskmanagement.dto;

/** POST /api/cards のリクエスト(入力の確認は BoardService で行う) */
public record CardCreateRequest(Long listId, String title, String description) {
}
