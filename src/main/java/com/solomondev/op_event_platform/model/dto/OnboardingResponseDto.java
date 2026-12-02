package com.solomondev.op_event_platform.model.dto;

import java.util.List;

public record OnboardingResponseDto(
        String displayName,
        List<OrganizationSummaryDto> organizations,
        List<JoinRequestSummaryDto> joinRequests) {
}
