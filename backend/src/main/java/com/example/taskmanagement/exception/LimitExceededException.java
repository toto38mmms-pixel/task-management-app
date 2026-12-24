package com.example.taskmanagement.exception;

/** 枚数や個数の上限を超える */
public class LimitExceededException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public LimitExceededException(String message) {
        super(message);
    }
}
