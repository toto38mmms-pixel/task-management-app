package com.example.taskmanagement.dto;

import com.example.taskmanagement.entity.Card;
import java.time.LocalDate;

/** カード1件の API レスポンス */
public record CardResponse(
        Long id,
        Long listId,
        String title,
        String description,
        Short priority,
        LocalDate dueDate,
        boolean dueComplete,
        int position) {

    public static CardResponse from(Card card) {
        return new CardResponse(
                card.getId(),
                card.getList().getId(),
                card.getTitle(),
                card.getDescription(),
                card.getPriority(),
                card.getDueDate(),
                card.isDueComplete(),
                card.getPosition());
    }
}
