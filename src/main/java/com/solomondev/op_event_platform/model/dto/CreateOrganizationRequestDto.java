package com.solomondev.op_event_platform.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateOrganizationRequestDto(
        @NotBlank @Size(max = 120) String name) {
}
