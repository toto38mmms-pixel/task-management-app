package com.example.taskmanagement.dto;

import static com.example.taskmanagement.dto.InputRules.SORT_BY_INVALID;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** POST /api/lists/{id}/sort のリクエスト */
public record CardSortRequest(
        @NotNull(message = SORT_BY_INVALID)
        @Pattern(regexp = "priority|dueDate|priorityThenDueDate", message = SORT_BY_INVALID)
        String by) {
}
