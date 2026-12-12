package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.dto.BoardResponse.ListResponse;
import com.example.taskmanagement.dto.CardResponse;
import com.example.taskmanagement.entity.Board;
import com.example.taskmanagement.entity.Card;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.BoardRepository;
import com.example.taskmanagement.repository.CardRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** ボード・カードの読み取り */
@Service
@Transactional(readOnly = true)
public class BoardService {

    private final BoardRepository boards;
    private final BoardListRepository lists;
    private final CardRepository cards;

    public BoardService(BoardRepository boards, BoardListRepository lists, CardRepository cards) {
        this.boards = boards;
        this.lists = lists;
        this.cards = cards;
    }

    /** ボードと、position 順のリスト・カードをまとめて返す(カードのないリストも含む) */
    public BoardResponse getBoard() {
        Board board = boards.findAll().stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ボードがありません"));

        Map<Long, List<CardResponse>> cardsByList = cards.findByListBoardIdOrderByPositionAscIdAsc(board.getId())
                .stream()
                .collect(Collectors.groupingBy(
                        card -> card.getList().getId(),
                        Collectors.mapping(CardResponse::from, Collectors.toList())));

        List<ListResponse> listResponses = lists.findByBoardIdOrderByPositionAscIdAsc(board.getId()).stream()
                .map(list -> new ListResponse(
                        list.getId(),
                        list.getName(),
                        list.getPosition(),
                        cardsByList.getOrDefault(list.getId(), List.of())))
                .toList();

        return new BoardResponse(board.getId(), board.getName(), listResponses);
    }

    /** カードを ID 指定で1件返す。なければ 404 */
    public CardResponse getCard(Long id) {
        Card card = cards.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "カードが見つかりません"));
        return CardResponse.from(card);
    }
}
