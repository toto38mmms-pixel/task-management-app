package com.example.taskmanagement.dto;

/** PUT /api/cards/{id}/move のリクエスト。position は移動先で上から何番目か(0始まり)。null は末尾 */
public record CardMoveRequest(Long listId, Integer position) {
}
