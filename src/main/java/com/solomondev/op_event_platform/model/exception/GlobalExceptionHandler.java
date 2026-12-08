package com.solomondev.op_event_platform.model.exception;

import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.security.access.AccessDeniedException;
import jakarta.validation.ConstraintViolationException;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;

@RestControllerAdvice
public class GlobalExceptionHandler {

        @ExceptionHandler(AccessDeniedException.class)
        public ResponseEntity<ApiError> handleAccessDenied(AccessDeniedException exception) {
                ApiError apiError = new ApiError(
                                HttpStatus.FORBIDDEN.value(),
                                HttpStatus.FORBIDDEN.getReasonPhrase(),
                                exception.getMessage());
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(apiError);
        }

        @ExceptionHandler(ResourceConflictException.class)
        public ResponseEntity<ApiError> handleConflict(ResourceConflictException exception) {
                ApiError apiError = new ApiError(
                                HttpStatus.CONFLICT.value(),
                                HttpStatus.CONFLICT.getReasonPhrase(),
                                exception.getMessage());
                return ResponseEntity.status(HttpStatus.CONFLICT).body(apiError);
        }

        @ExceptionHandler(MethodArgumentNotValidException.class)
        public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException exception) {
                FieldError fieldError = exception.getBindingResult().getFieldError();

                String message = fieldError != null
                                ? fieldError.getField() + ": " +
                                                fieldError.getDefaultMessage()
                                : "Request validation failed";

                ApiError apiError = new ApiError(
                                HttpStatus.BAD_REQUEST.value(),
                                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                                message

                );

                return ResponseEntity.badRequest().body(apiError);
        }

        @ExceptionHandler(ConstraintViolationException.class)
        public ResponseEntity<ApiError> handleConstraintViolation(ConstraintViolationException exception) {
                ApiError apiError = new ApiError(
                                HttpStatus.BAD_REQUEST.value(),
                                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                                exception.getMessage());
                return ResponseEntity.badRequest().body(apiError);
        }

        @ExceptionHandler(ResourceNotFoundException.class)
        public ResponseEntity<ApiError> handleResourceNotFoundException(ResourceNotFoundException exception) {

                ApiError apiError = new ApiError(
                                HttpStatus.NOT_FOUND.value(),
                                HttpStatus.NOT_FOUND.getReasonPhrase(),
                                exception.getMessage());

                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(apiError);
        }

        @ExceptionHandler(InvalidAlertStateException.class)
        public ResponseEntity<ApiError> handleInvalidAlertStateException(InvalidAlertStateException exception) {

                ApiError apiError = new ApiError(
                                HttpStatus.BAD_REQUEST.value(),
                                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                                exception.getMessage());

                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(apiError);
        }

}
