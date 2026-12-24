package com.example.taskmanagement.dto;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** 期限の年が 1〜9999(null は未設定なので許可する) */
@Documented
@Constraint(validatedBy = ValidDueDateValidator.class)
@Target({ElementType.FIELD, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface ValidDueDate {

    String message() default "期限の年は 1〜9999 で指定してください";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
