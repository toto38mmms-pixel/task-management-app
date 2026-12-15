package com.example.taskmanagement.dto;

import java.time.LocalDate;

/**
 * PUT /api/cards/{id} のリクエスト。メモ・優先度・期限は置き換える(null は未設定にする)。
 * listId を指定すると移動もまとめて行う(position は CardMoveRequest と同じ)。
 */
public record CardUpdateRequest(
        String description, Short priority, LocalDate dueDate, Long listId, Integer position) {
}
