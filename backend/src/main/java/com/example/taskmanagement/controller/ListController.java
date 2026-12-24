package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.dto.CardSortRequest;
import com.example.taskmanagement.dto.ListNameRequest;
import com.example.taskmanagement.service.ListService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** どれも保存後のボード全体を返す */
@RestController
@RequestMapping("/api/lists")
public class ListController {

    private final ListService service;

    public ListController(ListService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BoardResponse createList(@Valid @RequestBody ListNameRequest request) {
        return service.createList(request.name());
    }

    @PutMapping("/{id}")
    public BoardResponse renameList(@PathVariable Long id, @Valid @RequestBody ListNameRequest request) {
        return service.renameList(id, request.name());
    }

    @PostMapping("/{id}/sort")
    public BoardResponse sortCards(@PathVariable Long id, @Valid @RequestBody CardSortRequest request) {
        return service.sortCards(id, request.by());
    }

    @DeleteMapping("/{id}")
    public BoardResponse deleteList(@PathVariable Long id) {
        return service.deleteList(id);
    }
}
