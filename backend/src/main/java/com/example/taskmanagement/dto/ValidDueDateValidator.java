package com.example.taskmanagement.dto;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.time.LocalDate;

/** {@link ValidDueDate} の確認 */
public class ValidDueDateValidator implements ConstraintValidator<ValidDueDate, LocalDate> {

    @Override
    public boolean isValid(LocalDate value, ConstraintValidatorContext context) {
        return value == null || value.getYear() >= 1 && value.getYear() <= 9999;
    }
}
