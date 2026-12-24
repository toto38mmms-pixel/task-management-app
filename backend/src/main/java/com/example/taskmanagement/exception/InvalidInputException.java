package com.example.taskmanagement.exception;

/** 保存されている内容と合わない指定(400) */
public class InvalidInputException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public InvalidInputException(String message) {
        super(message);
    }
}
