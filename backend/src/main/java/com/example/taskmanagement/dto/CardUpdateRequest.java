package com.example.taskmanagement.dto;

import java.time.LocalDate;

/**
 * PUT /api/cards/{id} のリクエスト。優先度と期限は置き換える(null は未設定にする)。
 * listId を指定すると移動もまとめて行う(position は CardMoveRequest と同じ)。
 */
public record CardUpdateRequest(Short priority, LocalDate dueDate, Long listId, Integer position) {
}
