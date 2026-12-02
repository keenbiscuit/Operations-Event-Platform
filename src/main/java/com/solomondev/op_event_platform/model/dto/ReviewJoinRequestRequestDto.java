package com.solomondev.op_event_platform.model.dto;

import jakarta.validation.constraints.NotNull;

public record ReviewJoinRequestRequestDto(@NotNull Decision decision) {
    public enum Decision {
        APPROVE,
        REJECT
    }
}
