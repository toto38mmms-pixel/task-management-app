package com.example.taskmanagement.dto;

import static com.example.taskmanagement.dto.InputRules.LIST_ID_REQUIRED;
import static com.example.taskmanagement.dto.InputRules.POSITION_NEGATIVE;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** PUT /api/cards/{id}/move のリクエスト。position は移動先で上から何番目か(0始まり)。null は末尾 */
public record CardMoveRequest(
        @NotNull(message = LIST_ID_REQUIRED) Long listId,
        @Min(value = 0, message = POSITION_NEGATIVE) Integer position) {
}
