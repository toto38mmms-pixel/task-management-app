package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.dto.BoardResponse.ListResponse;
import com.example.taskmanagement.dto.CardResponse;
import com.example.taskmanagement.entity.Board;
import com.example.taskmanagement.entity.Card;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.BoardRepository;
import com.example.taskmanagement.repository.CardRepository;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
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

    /**
     * 指定された条件をすべて満たすカードを、リストの順・カードの順で返す。
     * null(keyword は空白だけの場合も)の条件は使わない。
     */
    public List<CardResponse> searchCards(String keyword, Integer priority, Long listId) {
        if (priority != null && (priority < 1 || priority > 3)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "priority は 1〜3 で指定してください");
        }

        Specification<Card> condition = (card, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (keyword != null && !keyword.isBlank()) {
                String pattern = "%" + escapeLike(keyword.toLowerCase(Locale.ROOT)) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(card.get("title")), pattern, '\\'),
                        cb.like(cb.lower(card.get("description")), pattern, '\\')));
            }
            if (priority != null) {
                predicates.add(cb.equal(card.get("priority"), priority.shortValue()));
            }
            if (listId != null) {
                predicates.add(cb.equal(card.get("list").get("id"), listId));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return cards.findAll(condition, Sort.by("list.position", "list.id", "position", "id")).stream()
                .map(CardResponse::from)
                .toList();
    }

    /** LIKE の特殊文字(\ % _)を普通の文字として扱えるようにする */
    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
