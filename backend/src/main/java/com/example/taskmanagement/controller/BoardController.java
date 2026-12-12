package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.service.BoardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/board")
public class BoardController {

    private final BoardService service;

    public BoardController(BoardService service) {
        this.service = service;
    }

    @GetMapping
    public BoardResponse getBoard() {
        return service.getBoard();
    }
}
