package com.example.taskmanagement.exception;

/** 指定されたものがない */
public class NotFoundException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public NotFoundException(String message) {
        super(message);
    }
}
