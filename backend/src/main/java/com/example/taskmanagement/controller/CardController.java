package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.CardResponse;
import com.example.taskmanagement.service.BoardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cards")
public class CardController {

    private final BoardService service;

    public CardController(BoardService service) {
        this.service = service;
    }

    @GetMapping("/{id}")
    public CardResponse getCard(@PathVariable Long id) {
        return service.getCard(id);
    }
}
