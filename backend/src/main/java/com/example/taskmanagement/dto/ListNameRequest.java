package com.example.taskmanagement.dto;

import static com.example.taskmanagement.dto.InputRules.MAX_NAME_LENGTH;
import static com.example.taskmanagement.dto.InputRules.NAME_REQUIRED;
import static com.example.taskmanagement.dto.InputRules.NAME_TOO_LONG;

import jakarta.validation.constraints.NotEmpty;
import org.hibernate.validator.constraints.CodePointLength;

/** POST /api/lists と PUT /api/lists/{id} のリクエスト */
public record ListNameRequest(
        @NotEmpty(message = NAME_REQUIRED)
        @CodePointLength(max = MAX_NAME_LENGTH, message = NAME_TOO_LONG)
        String name) {

    /** 入力チェックの前に整える。名前がない場合は、空と同じ扱いにする */
    public ListNameRequest {
        name = name == null ? "" : name.strip();
    }
}
