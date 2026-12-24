package com.example.taskmanagement.dto;

import static com.example.taskmanagement.dto.InputRules.DESCRIPTION_TOO_LONG;
import static com.example.taskmanagement.dto.InputRules.LIST_ID_REQUIRED;
import static com.example.taskmanagement.dto.InputRules.MAX_DESCRIPTION_LENGTH;
import static com.example.taskmanagement.dto.InputRules.MAX_TITLE_LENGTH;
import static com.example.taskmanagement.dto.InputRules.PRIORITY_OUT_OF_RANGE;
import static com.example.taskmanagement.dto.InputRules.TITLE_REQUIRED;
import static com.example.taskmanagement.dto.InputRules.TITLE_TOO_LONG;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import org.hibernate.validator.constraints.CodePointLength;

/** POST /api/cards のリクエスト。priority・dueDate は任意 */
public record CardCreateRequest(
        @NotNull(message = LIST_ID_REQUIRED) Long listId,
        // 絵文字なども1文字と数える(DB の varchar と同じ数え方)
        @NotEmpty(message = TITLE_REQUIRED)
        @CodePointLength(max = MAX_TITLE_LENGTH, message = TITLE_TOO_LONG)
        String title,
        @CodePointLength(max = MAX_DESCRIPTION_LENGTH, message = DESCRIPTION_TOO_LONG) String description,
        @Min(value = 1, message = PRIORITY_OUT_OF_RANGE)
        @Max(value = 3, message = PRIORITY_OUT_OF_RANGE)
        Short priority,
        @ValidDueDate LocalDate dueDate) {

    /** 入力チェックの前に整える。タイトルがない場合は、空と同じ扱いにする */
    public CardCreateRequest {
        title = title == null ? "" : title.strip();
        description = InputRules.stripToNull(description);
    }
}
