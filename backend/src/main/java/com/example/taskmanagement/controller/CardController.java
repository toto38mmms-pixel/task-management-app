package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.CardResponse;
import com.example.taskmanagement.service.BoardService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cards")
public class CardController {

    private final BoardService service;

    public CardController(BoardService service) {
        this.service = service;
    }

    @GetMapping("/search")
    public List<CardResponse> searchCards(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Integer priority,
            @RequestParam(required = false) Long listId) {
        return service.searchCards(keyword, priority, listId);
    }

    @GetMapping("/{id}")
    public CardResponse getCard(@PathVariable Long id) {
        return service.getCard(id);
    }
}
