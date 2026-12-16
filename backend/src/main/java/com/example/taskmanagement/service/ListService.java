package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.BoardResponse;
import com.example.taskmanagement.entity.Board;
import com.example.taskmanagement.entity.BoardList;
import com.example.taskmanagement.repository.BoardListRepository;
import com.example.taskmanagement.repository.BoardRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** リストの追加、名前変更、削除 */
@Service
@Transactional
public class ListService {

    /** 上限(NF-04、NF-08) */
    private static final int MAX_LISTS_PER_BOARD = 20;
    private static final int MAX_NAME_LENGTH = 50;

    private final BoardRepository boards;
    private final BoardListRepository lists;
    private final BoardService boardService;

    public ListService(BoardRepository boards, BoardListRepository lists, BoardService boardService) {
        this.boards = boards;
        this.lists = lists;
        this.boardService = boardService;
    }

    /** ボードの右端にリストを追加する */
    public BoardResponse createList(String name) {
        String normalized = normalizeName(name);
        Board board = boards.findAll().stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ボードがありません"));
        List<BoardList> existing = lists.findByBoardIdOrderByPositionAscIdAsc(board.getId());
        if (existing.size() >= MAX_LISTS_PER_BOARD) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "リストは20個までです");
        }

        BoardList list = new BoardList();
        list.setBoard(board);
        list.setName(normalized);
        list.setPosition(existing.isEmpty() ? 0 : existing.getLast().getPosition() + 1);
        lists.save(list);
        return boardService.getBoard();
    }

    public BoardResponse renameList(Long id, String name) {
        String normalized = normalizeName(name);
        findList(id).setName(normalized);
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

    private BoardList findList(Long id) {
        return lists.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "リストが見つかりません"));
    }

    /** 名前の前後の空白を除く。空・長すぎは 400 */
    private static String normalizeName(String name) {
        String stripped = name == null ? "" : name.strip();
        if (stripped.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "リスト名を入力してください");
        }
        // 絵文字なども1文字と数える(DB の varchar(50) と同じ数え方)
        if (stripped.codePointCount(0, stripped.length()) > MAX_NAME_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "50文字以内で入力してください");
        }
        return stripped;
    }
}
