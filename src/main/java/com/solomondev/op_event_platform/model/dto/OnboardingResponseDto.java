package com.solomondev.op_event_platform.model.dto;

import java.util.List;

public record OnboardingResponseDto(
        String displayName,
        boolean profileComplete,
        List<OrganizationSummaryDto> organizations,
        List<JoinRequestSummaryDto> joinRequests) {
}
