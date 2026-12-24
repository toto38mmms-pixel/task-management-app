package com.example.taskmanagement.dto;

import static com.example.taskmanagement.dto.InputRules.DESCRIPTION_TOO_LONG;
import static com.example.taskmanagement.dto.InputRules.LIST_ID_REQUIRED;
import static com.example.taskmanagement.dto.InputRules.MAX_DESCRIPTION_LENGTH;
import static com.example.taskmanagement.dto.InputRules.MAX_TITLE_LENGTH;
import static com.example.taskmanagement.dto.InputRules.POSITION_NEGATIVE;
import static com.example.taskmanagement.dto.InputRules.PRIORITY_OUT_OF_RANGE;
import static com.example.taskmanagement.dto.InputRules.TITLE_REQUIRED;
import static com.example.taskmanagement.dto.InputRules.TITLE_TOO_LONG;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import org.hibernate.validator.constraints.CodePointLength;

/**
 * PUT /api/cards/{id} のリクエスト。メモ・優先度・期限は置き換える(null は未設定にする)。
 * title は null なら変更しない(指定したら置き換える)。
 * listId を指定すると移動もまとめて行う(position は CardMoveRequest と同じ)。
 */
public record CardUpdateRequest(
        @Size(min = 1, message = TITLE_REQUIRED)
        @CodePointLength(max = MAX_TITLE_LENGTH, message = TITLE_TOO_LONG)
        String title,
        @CodePointLength(max = MAX_DESCRIPTION_LENGTH, message = DESCRIPTION_TOO_LONG) String description,
        @Min(value = 1, message = PRIORITY_OUT_OF_RANGE)
        @Max(value = 3, message = PRIORITY_OUT_OF_RANGE)
        Short priority,
        @ValidDueDate LocalDate dueDate,
        Long listId,
        @Min(value = 0, message = POSITION_NEGATIVE) Integer position) {

    /** 入力チェックの前に整える */
    public CardUpdateRequest {
        title = InputRules.strip(title);
        description = InputRules.stripToNull(description);
    }

    /** position だけの指定はできない */
    @AssertTrue(message = LIST_ID_REQUIRED)
    public boolean isListIdPresent() {
        return listId != null || position == null;
    }
}
