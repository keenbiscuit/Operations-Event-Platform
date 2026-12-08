package com.solomondev.op_event_platform.model.dto;

import java.time.LocalDateTime;

public record JoinRequestSummaryDto(
        Long id,
        Long organizationId,
        String organizationName,
        String requesterName,
        String status,
        LocalDateTime requestedAt,
        LocalDateTime reviewedAt) {
}
