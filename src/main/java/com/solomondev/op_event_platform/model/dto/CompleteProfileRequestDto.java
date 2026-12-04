package com.solomondev.op_event_platform.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CompleteProfileRequestDto(
        @NotBlank @Size(max = 255) String displayName) {
}
