package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.dto.CardCreateRequest;
import com.example.taskmanagement.dto.CardMoveRequest;
import com.example.taskmanagement.dto.CardResponse;
import com.example.taskmanagement.dto.CardUpdateRequest;
import com.example.taskmanagement.entity.BoardList;
import com.example.taskmanagement.entity.Card;
import com.example.taskmanagement.exception.InvalidInputException;
import com.example.taskmanagement.exception.LimitExceededException;
import com.example.taskmanagement.exception.NotFoundException;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.CardRepository;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** カードの読み取り、検索、追加、更新、移動、削除(入力の確認はリクエストの DTO で行う) */
@Service
@Transactional(readOnly = true)
public class CardService {

    /** 上限(NF-05、NF-06) */
    private static final int MAX_CARDS_PER_LIST = 100;
    private static final int MAX_CARDS_PER_BOARD = 500;

    private final BoardListRepository lists;
    private final CardRepository cards;
    private final BoardService boardService;

    public CardService(BoardListRepository lists, CardRepository cards, BoardService boardService) {
        this.lists = lists;
        this.cards = cards;
        this.boardService = boardService;
    }

    /** カードを ID 指定で1件返す。なければ 404 */
    public CardResponse getCard(Long id) {
        return CardResponse.from(findCard(id));
    }

    /**
     * メモ・優先度・期限を置き換え、listId の指定があれば移動もする。期限を消したときは、完了チェックも外す。
     * 1つのトランザクションなので、途中で失敗したら何も保存されない。
     */
    @Transactional
    public BoardResponse updateCard(Long id, CardUpdateRequest request) {
        Card card = findCard(id);
        if (request.title() != null) {
            card.setTitle(request.title());
        }
        card.setDescription(request.description());
        card.setPriority(request.priority());
        card.setDueDate(request.dueDate());
        if (request.dueDate() == null) {
            card.setDueComplete(false);
        }
        if (request.listId() != null) {
            move(card, request.listId(), request.position());
        }
        return boardService.getBoard();
    }

    /** 期限の完了チェックを付け外しする。期限のないカードには付けられない */
    @Transactional
    public BoardResponse setDueComplete(Long id, boolean dueComplete) {
        Card card = findCard(id);
        if (dueComplete && card.getDueDate() == null) {
            throw new InvalidInputException("期限のないカードは完了にできません");
        }
        card.setDueComplete(dueComplete);
        return boardService.getBoard();
    }

    /** カードを指定のリストの指定の位置へ移す */
    @Transactional
    public BoardResponse moveCard(Long id, CardMoveRequest request) {
        move(findCard(id), request.listId(), request.position());
        return boardService.getBoard();
    }

    /** カードを DB から削除し(物理削除)、同じリストの残りの順番を 0 から振り直す */
    @Transactional
    public BoardResponse deleteCard(Long id) {
        Card card = findCard(id);
        Long listId = card.getList().getId();
        cards.delete(card);
        renumber(cardsExcept(listId, id));
        return boardService.getBoard();
    }

    /** 移動して、移動元と移動先の順番を 0 から振り直す(呼び出し側のトランザクションの中で実行する) */
    private void move(Card card, Long listId, Integer position) {
        Long id = card.getId();
        BoardList source = card.getList();
        BoardList destination = lists.findById(listId)
                .orElseThrow(() -> new NotFoundException("リストが見つかりません"));
        boolean sameList = destination.getId().equals(source.getId());
        List<Card> destinationCards = cardsExcept(destination.getId(), id);
        if (!sameList && destinationCards.size() >= MAX_CARDS_PER_LIST) {
            throw new LimitExceededException("1つのリストに追加できるカードは100枚までです");
        }

        // 末尾より大きい位置は末尾にする
        int index = position == null
                ? destinationCards.size()
                : Math.min(position, destinationCards.size());
        destinationCards.add(index, card);
        card.setList(destination);
        renumber(destinationCards);
        if (!sameList) {
            renumber(cardsExcept(source.getId(), id));
        }
    }

    private Card findCard(Long id) {
        return cards.findById(id)
                .orElseThrow(() -> new NotFoundException("カードが見つかりません"));
    }

    /** リスト内のカードを順番どおりに返す(指定のカードは除く) */
    private List<Card> cardsExcept(Long listId, Long cardId) {
        return cards.findByListIdOrderByPositionAscIdAsc(listId).stream()
                .filter(card -> !card.getId().equals(cardId))
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private static void renumber(List<Card> ordered) {
        for (int i = 0; i < ordered.size(); i++) {
            ordered.get(i).setPosition(i);
        }
    }

    /** 指定されたリストの末尾にカードを追加する */
    @Transactional
    public CardResponse createCard(CardCreateRequest request) {
        BoardList list = lists.findById(request.listId())
                .orElseThrow(() -> new NotFoundException("リストが見つかりません"));
        if (cards.countByListId(list.getId()) >= MAX_CARDS_PER_LIST) {
            throw new LimitExceededException("1つのリストに追加できるカードは100枚までです");
        }
        if (cards.countByListBoardId(list.getBoard().getId()) >= MAX_CARDS_PER_BOARD) {
            throw new LimitExceededException("カードは全体で500枚までです");
        }

        Card card = new Card();
        card.setList(list);
        card.setTitle(request.title());
        card.setDescription(request.description());
        card.setPriority(request.priority());
        card.setDueDate(request.dueDate());
        card.setPosition(cards.findFirstByListIdOrderByPositionDesc(list.getId())
                .map(last -> last.getPosition() + 1)
                .orElse(0));
        return CardResponse.from(cards.save(card));
    }

    /**
     * 指定された条件をすべて満たすカードを、リストの順・カードの順で返す。
     * null(keyword は空白だけの場合も)の条件は使わない。
     */
    public List<CardResponse> searchCards(String keyword, Integer priority, Long listId) {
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
