package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.entity.Board;
import com.example.taskmanagement.entity.BoardList;
import com.example.taskmanagement.entity.Card;
import com.example.taskmanagement.exception.LimitExceededException;
import com.example.taskmanagement.exception.NotFoundException;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.BoardRepository;
import com.example.taskmanagement.repository.CardRepository;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** リストの追加、名前変更、削除、中のカードの並べ替え */
@Service
@Transactional
public class ListService {

    /** 上限(NF-04、NF-08) */
    private static final int MAX_LISTS_PER_BOARD = 20;

    private final BoardRepository boards;
    private final BoardListRepository lists;
    private final CardRepository cards;
    private final BoardService boardService;

    public ListService(BoardRepository boards, BoardListRepository lists, CardRepository cards,
            BoardService boardService) {
        this.boards = boards;
        this.lists = lists;
        this.cards = cards;
        this.boardService = boardService;
    }

    /** ボードの右端にリストを追加する */
    public BoardResponse createList(String name) {
        Board board = boards.findAll().stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("ボードがありません"));
        List<BoardList> existing = lists.findByBoardIdOrderByPositionAscIdAsc(board.getId());
        if (existing.size() >= MAX_LISTS_PER_BOARD) {
            throw new LimitExceededException("リストは20個までです");
        }

        BoardList list = new BoardList();
        list.setBoard(board);
        list.setName(name);
        list.setPosition(existing.isEmpty() ? 0 : existing.getLast().getPosition() + 1);
        lists.save(list);
        return boardService.getBoard();
    }

    public BoardResponse renameList(Long id, String name) {
        findList(id).setName(name);
        return boardService.getBoard();
    }

    /** リストを削除し(中のカードは DB の ON DELETE CASCADE で消える)、残りの順番を 0 から振り直す */
    public BoardResponse deleteList(Long id) {
        BoardList list = findList(id);
        Long boardId = list.getBoard().getId();
        lists.delete(list);
        List<BoardList> rest = lists.findByBoardIdOrderByPositionAscIdAsc(boardId);
        for (int i = 0; i < rest.size(); i++) {
            rest.get(i).setPosition(i);
        }
        return boardService.getBoard();
    }

    /**
     * リスト内のカードを並べ替えて、順番を 0 から振り直す。優先度は高い順、期限は近い順で、未設定は末尾。
     * 同じ順位のカードは、今の順番を保つ。
     */
    public BoardResponse sortCards(Long id, String by) {
        findList(id);
        Comparator<Card> priority =
                Comparator.comparing(Card::getPriority, Comparator.nullsLast(Comparator.naturalOrder()));
        Comparator<Card> dueDate =
                Comparator.comparing(Card::getDueDate, Comparator.nullsLast(Comparator.naturalOrder()));
        Comparator<Card> order = switch (by) {
            case "priority" -> priority;
            case "dueDate" -> dueDate;
            case "priorityThenDueDate" -> priority.thenComparing(dueDate);
            default -> throw new IllegalArgumentException(by);
        };

        List<Card> sorted = new ArrayList<>(cards.findByListIdOrderByPositionAscIdAsc(id));
        sorted.sort(order);
        for (int i = 0; i < sorted.size(); i++) {
            sorted.get(i).setPosition(i);
        }
        return boardService.getBoard();
    }

    private BoardList findList(Long id) {
        return lists.findById(id)
                .orElseThrow(() -> new NotFoundException("リストが見つかりません"));
    }
}
