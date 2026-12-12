package com.example.taskmanagement.dto;

import java.util.List;

/** GET /api/board のレスポンス(ボード > リスト > カード) */
public record BoardResponse(Long id, String name, List<ListResponse> lists) {

    public record ListResponse(Long id, String name, int position, List<CardResponse> cards) {
    }
}
