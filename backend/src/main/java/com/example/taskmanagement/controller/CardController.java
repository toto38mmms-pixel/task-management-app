package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.dto.CardCreateRequest;
import com.example.taskmanagement.dto.CardMoveRequest;
import com.example.taskmanagement.dto.CardResponse;
import com.example.taskmanagement.dto.CardUpdateRequest;
import com.example.taskmanagement.dto.DueCompleteRequest;
import com.example.taskmanagement.dto.InputRules;
import com.example.taskmanagement.service.CardService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cards")
public class CardController {

    private final CardService service;

    public CardController(CardService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CardResponse createCard(@Valid @RequestBody CardCreateRequest request) {
        return service.createCard(request);
    }

    /** 移動も指定できるので、更新後のボード全体を返す */
    @PutMapping("/{id}")
    public BoardResponse updateCard(@PathVariable Long id, @Valid @RequestBody CardUpdateRequest request) {
        return service.updateCard(id, request);
    }

    /** 移動で他のカードの順番も変わるので、移動後のボード全体を返す */
    @PutMapping("/{id}/move")
    public BoardResponse moveCard(@PathVariable Long id, @Valid @RequestBody CardMoveRequest request) {
        return service.moveCard(id, request);
    }

    @PutMapping("/{id}/due-complete")
    public BoardResponse setDueComplete(@PathVariable Long id, @Valid @RequestBody DueCompleteRequest request) {
        return service.setDueComplete(id, request.dueComplete());
    }

    /** 残りのカードの順番が変わるので、削除後のボード全体を返す */
    @DeleteMapping("/{id}")
    public BoardResponse deleteCard(@PathVariable Long id) {
        return service.deleteCard(id);
    }

    @GetMapping("/search")
    public List<CardResponse> searchCards(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false)
            @Min(value = 1, message = InputRules.PRIORITY_OUT_OF_RANGE)
            @Max(value = 3, message = InputRules.PRIORITY_OUT_OF_RANGE)
            Integer priority,
            @RequestParam(required = false) Long listId) {
        return service.searchCards(keyword, priority, listId);
    }

    @GetMapping("/{id}")
    public CardResponse getCard(@PathVariable Long id) {
        return service.getCard(id);
    }
}
