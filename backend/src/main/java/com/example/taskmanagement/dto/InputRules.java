package com.example.taskmanagement.dto;

/** 入力の上限(NF-04〜NF-06)と、エラーの文言、確認する前の整え方 */
public final class InputRules {

    static final int MAX_TITLE_LENGTH = 100;
    static final int MAX_DESCRIPTION_LENGTH = 1000;
    static final int MAX_NAME_LENGTH = 50;

    static final String TITLE_REQUIRED = "タイトルを入力してください";
    static final String TITLE_TOO_LONG = "100文字以内で入力してください";
    static final String DESCRIPTION_TOO_LONG = "メモは1000文字以内で入力してください";
    static final String NAME_REQUIRED = "リスト名を入力してください";
    static final String NAME_TOO_LONG = "50文字以内で入力してください";
    static final String LIST_ID_REQUIRED = "listId を指定してください";
    static final String POSITION_NEGATIVE = "position は 0 以上で指定してください";
    static final String DUE_COMPLETE_REQUIRED = "dueComplete を指定してください";
    static final String SORT_BY_INVALID = "by は priority、dueDate、priorityThenDueDate のどれかを指定してください";
    public static final String PRIORITY_OUT_OF_RANGE = "priority は 1〜3 で指定してください";

    private InputRules() {
    }

    /** 前後の空白(全角も含む)を除く。null は null のまま */
    static String strip(String value) {
        return value == null ? null : value.strip();
    }

    /** 前後の空白を除き、空なら null(未設定)にする */
    static String stripToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
