package com.example.taskmanagement.dto;

/** POST /api/lists と PUT /api/lists/{id} のリクエスト */
public record ListNameRequest(String name) {
}
