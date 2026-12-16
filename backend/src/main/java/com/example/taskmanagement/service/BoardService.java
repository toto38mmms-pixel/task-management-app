package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.dto.BoardResponse.ListResponse;
import com.example.taskmanagement.dto.CardCreateRequest;
import com.example.taskmanagement.dto.CardMoveRequest;
import com.example.taskmanagement.dto.CardResponse;
import com.example.taskmanagement.dto.CardUpdateRequest;
import com.example.taskmanagement.entity.Board;
import com.example.taskmanagement.entity.BoardList;
import com.example.taskmanagement.entity.Card;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.BoardRepository;
import com.example.taskmanagement.repository.CardRepository;
import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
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

/** ボード・カードの読み取り、追加、更新、移動、削除 */
@Service
@Transactional(readOnly = true)
public class BoardService {

    /** 上限(NF-05、NF-06) */
    private static final int MAX_TITLE_LENGTH = 100;
    private static final int MAX_DESCRIPTION_LENGTH = 1000;
    private static final int MAX_CARDS_PER_LIST = 100;
    private static final int MAX_CARDS_PER_BOARD = 500;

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
        return CardResponse.from(findCard(id));
    }

    /**
     * メモ・優先度・期限を置き換え、listId の指定があれば移動もする。期限を消したときは、完了チェックも外す。
     * 1つのトランザクションなので、途中で失敗したら何も保存されない。
     */
    @Transactional
    public BoardResponse updateCard(Long id, CardUpdateRequest request) {
        String title = request.title() == null ? null : normalizeTitle(request.title());
        String description = normalizeDescription(request.description());
        Short priority = validatePriority(request.priority());
        LocalDate dueDate = validateDueDate(request.dueDate());
        if (request.listId() == null && request.position() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "listId を指定してください");
        }
        Card card = findCard(id);
        if (title != null) {
            card.setTitle(title);
        }
        card.setDescription(description);
        card.setPriority(priority);
        card.setDueDate(dueDate);
        if (dueDate == null) {
            card.setDueComplete(false);
        }
        if (request.listId() != null) {
            move(card, request.listId(), request.position());
        }
        return getBoard();
    }

    /** カードを指定のリストの指定の位置へ移す */
    @Transactional
    public BoardResponse moveCard(Long id, CardMoveRequest request) {
        if (request.listId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "listId を指定してください");
        }
        move(findCard(id), request.listId(), request.position());
        return getBoard();
    }

    /** カードを DB から削除し(物理削除)、同じリストの残りの順番を 0 から振り直す */
    @Transactional
    public BoardResponse deleteCard(Long id) {
        Card card = findCard(id);
        Long listId = card.getList().getId();
        cards.delete(card);
        renumber(cardsExcept(listId, id));
        return getBoard();
    }

    /** 移動して、移動元と移動先の順番を 0 から振り直す(呼び出し側のトランザクションの中で実行する) */
    private void move(Card card, Long listId, Integer position) {
        if (position != null && position < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "position は 0 以上で指定してください");
        }
        Long id = card.getId();
        BoardList source = card.getList();
        BoardList destination = lists.findById(listId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "リストが見つかりません"));
        boolean sameList = destination.getId().equals(source.getId());
        List<Card> destinationCards = cardsExcept(destination.getId(), id);
        if (!sameList && destinationCards.size() >= MAX_CARDS_PER_LIST) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "1つのリストに追加できるカードは100枚までです");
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

    /** タイトルの前後の空白を除く。空・長すぎは 400 */
    private static String normalizeTitle(String title) {
        String stripped = title == null ? "" : title.strip();
        if (stripped.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "タイトルを入力してください");
        }
        // 絵文字なども1文字と数える(DB の varchar(100) と同じ数え方)
        if (stripped.codePointCount(0, stripped.length()) > MAX_TITLE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "100文字以内で入力してください");
        }
        return stripped;
    }

    private static Short validatePriority(Short priority) {
        if (priority != null && (priority < 1 || priority > 3)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "priority は 1〜3 で指定してください");
        }
        return priority;
    }

    private static LocalDate validateDueDate(LocalDate dueDate) {
        if (dueDate != null && (dueDate.getYear() < 1 || dueDate.getYear() > 9999)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "期限の年は 1〜9999 で指定してください");
        }
        return dueDate;
    }

    /** メモの前後の空白を除く。空なら null(未設定)にし、長すぎれば 400 */
    private static String normalizeDescription(String description) {
        if (description == null || description.isBlank()) {
            return null;
        }
        String stripped = description.strip();
        if (stripped.codePointCount(0, stripped.length()) > MAX_DESCRIPTION_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "メモは1000文字以内で入力してください");
        }
        return stripped;
    }

    private Card findCard(Long id) {
        return cards.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "カードが見つかりません"));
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
        String title = normalizeTitle(request.title());
        String description = normalizeDescription(request.description());
        Short priority = validatePriority(request.priority());
        LocalDate dueDate = validateDueDate(request.dueDate());
        if (request.listId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "listId を指定してください");
        }
        BoardList list = lists.findById(request.listId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "リストが見つかりません"));
        if (cards.countByListId(list.getId()) >= MAX_CARDS_PER_LIST) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "1つのリストに追加できるカードは100枚までです");
        }
        if (cards.countByListBoardId(list.getBoard().getId()) >= MAX_CARDS_PER_BOARD) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "カードは全体で500枚までです");
        }

        Card card = new Card();
        card.setList(list);
        card.setTitle(title);
        card.setDescription(description);
        card.setPriority(priority);
        card.setDueDate(dueDate);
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
