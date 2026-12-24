package com.example.taskmanagement.dto;

import static com.example.taskmanagement.dto.InputRules.DUE_COMPLETE_REQUIRED;

import jakarta.validation.constraints.NotNull;

/** PUT /api/cards/{id}/due-complete のリクエスト */
public record DueCompleteRequest(@NotNull(message = DUE_COMPLETE_REQUIRED) Boolean dueComplete) {
}
