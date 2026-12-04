package com.solomondev.op_event_platform.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.solomondev.op_event_platform.model.dto.CompleteProfileRequestDto;
import com.solomondev.op_event_platform.model.dto.CreateOrganizationRequestDto;
import com.solomondev.op_event_platform.model.dto.JoinRequestSummaryDto;
import com.solomondev.op_event_platform.model.dto.OnboardingResponseDto;
import com.solomondev.op_event_platform.model.dto.OrganizationSummaryDto;
import com.solomondev.op_event_platform.model.dto.ReviewJoinRequestRequestDto;
import com.solomondev.op_event_platform.service.OrganizationOnboardingService;

import jakarta.validation.Valid;

@Validated
@RestController
@RequestMapping("/api")
public class OrganizationOnboardingController {
    private final OrganizationOnboardingService onboardingService;

    public OrganizationOnboardingController(OrganizationOnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    @GetMapping("/onboarding")
    public ResponseEntity<OnboardingResponseDto> getOnboarding() {
        return ResponseEntity.ok(onboardingService.getCurrentUserOnboarding());
    }

    @PutMapping("/onboarding/profile")
    public ResponseEntity<OnboardingResponseDto> completeProfile(
            @Valid @RequestBody CompleteProfileRequestDto request) {
        return ResponseEntity.ok(onboardingService.completeCurrentUserProfile(request.displayName()));
    }

    @PostMapping("/organizations")
    public ResponseEntity<OrganizationSummaryDto> createOrganization(
            @Valid @RequestBody CreateOrganizationRequestDto request) {
        OrganizationSummaryDto organization = onboardingService.createOrganization(request.name());
        return ResponseEntity.status(HttpStatus.CREATED).body(organization);
    }

    @PostMapping("/organizations/{organizationId}/join-requests")
    public ResponseEntity<JoinRequestSummaryDto> requestToJoin(@PathVariable Long organizationId) {
        JoinRequestSummaryDto request = onboardingService.requestToJoin(organizationId);
        return ResponseEntity.status(HttpStatus.CREATED).body(request);
    }

    @GetMapping("/organizations/{organizationId}/join-requests")
    public ResponseEntity<List<JoinRequestSummaryDto>> getPendingRequests(@PathVariable Long organizationId) {
        return ResponseEntity.ok(onboardingService.getPendingRequests(organizationId));
    }

    @PatchMapping("/organizations/{organizationId}/join-requests/{requestId}")
    public ResponseEntity<JoinRequestSummaryDto> reviewRequest(
            @PathVariable Long organizationId,
            @PathVariable Long requestId,
            @Valid @RequestBody ReviewJoinRequestRequestDto request) {
        return ResponseEntity.ok(onboardingService.reviewRequest(organizationId, requestId, request.decision()));
    }
}
