package com.solomondev.op_event_platform.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.solomondev.op_event_platform.entity.enums.JoinRequestStatus;
import com.solomondev.op_event_platform.model.dto.ReviewJoinRequestRequestDto;
import com.solomondev.op_event_platform.model.exception.ResourceConflictException;
import com.solomondev.op_event_platform.repository.OrgMembershipRepository;
import com.solomondev.op_event_platform.repository.OrganizationJoinRequestRepository;
import com.solomondev.op_event_platform.repository.UserRepository;

@DataJpaTest
@Testcontainers
@Import({ OrganizationOnboardingService.class, UserProvisioningService.class,
        OrganizationOnboardingServiceIntegrationTest.ContainerConfiguration.class })
class OrganizationOnboardingServiceIntegrationTest {
    @Autowired
    private OrganizationOnboardingService onboardingService;
    @Autowired
    private OrgMembershipRepository membershipRepository;
    @Autowired
    private OrganizationJoinRequestRepository joinRequestRepository;
    @Autowired
    private UserRepository userRepository;
    @MockitoBean
    private CurrentUserService currentUserService;

    @TestConfiguration(proxyBeanMethods = false)
    static class ContainerConfiguration {
        @Bean
        @ServiceConnection
        PostgreSQLContainer<?> postgresContainer() {
            return new PostgreSQLContainer<>("postgres:16-alpine");
        }
    }

    @BeforeEach
    void setOwnerIdentity() {
        useIdentity("auth0|owner", "Organization Owner");
    }

    @Test
    void provisionsOidcUserIdempotentlyWithoutLocalPassword() {
        var first = onboardingService.getCurrentUserOnboarding();
        var second = onboardingService.getCurrentUserOnboarding();

        assertEquals("Organization Owner", first.displayName());
        assertTrue(first.organizations().isEmpty());
        assertEquals(first, second);
        assertNull(userRepository.findByExternalSubject("auth0|owner").orElseThrow().getPasswordHash());
    }

    @Test
    void asksForAProfileNameWhenTheIdentityProviderSharesNoFriendlyName() {
        useIdentityWithoutProfile("auth0|new-user");

        var incomplete = onboardingService.getCurrentUserOnboarding();
        assertFalse(incomplete.profileComplete());
        assertEquals("", incomplete.displayName());

        var completed = onboardingService.completeCurrentUserProfile("  Taylor Hudson  ");

        assertTrue(completed.profileComplete());
        assertEquals("Taylor Hudson", completed.displayName());
        assertEquals("Taylor Hudson", userRepository.findByExternalSubject("auth0|new-user")
                .orElseThrow().getUsername());
    }

    @Test
    void updatesAnExistingFallbackProfileWhenEmailBecomesAvailable() {
        useIdentityWithoutProfile("auth0|returning-user");
        assertFalse(onboardingService.getCurrentUserOnboarding().profileComplete());

        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "auth0|returning-user")
                .claim("preferred_username", "google-auth-returning-user")
                .claim("email", "returning@example.com")
                .build();
        when(currentUserService.requireJwt()).thenReturn(jwt);

        var updated = onboardingService.getCurrentUserOnboarding();

        assertTrue(updated.profileComplete());
        assertEquals("returning@example.com", updated.displayName());
    }

    @Test
    void organizationCreatorBecomesOwner() {
        var organization = onboardingService.createOrganization("Operations Team");

        assertEquals("OWNER", organization.role());
        assertTrue(membershipRepository.existsByOrg_IdAndUser_ExternalSubject(
                organization.id(), "auth0|owner"));
    }

    @Test
    void pendingRequestDoesNotGrantAccessAndOwnerCanApproveIt() {
        var organization = onboardingService.createOrganization("Operations Team");
        useIdentity("auth0|new-member", "New Member");

        var request = onboardingService.requestToJoin(organization.id());
        assertEquals("PENDING", request.status());
        assertFalse(membershipRepository.existsByOrg_IdAndUser_ExternalSubject(
                organization.id(), "auth0|new-member"));

        useIdentity("auth0|owner", "Organization Owner");
        assertEquals(1, onboardingService.getPendingRequests(organization.id()).size());
        var approved = onboardingService.reviewRequest(
                organization.id(), request.id(), ReviewJoinRequestRequestDto.Decision.APPROVE);

        assertEquals("APPROVED", approved.status());
        assertTrue(membershipRepository.existsByOrg_IdAndUser_ExternalSubject(
                organization.id(), "auth0|new-member"));
        assertEquals(JoinRequestStatus.APPROVED, joinRequestRepository.findById(request.id()).orElseThrow().getStatus());
    }

    @Test
    void nonMemberCannotReviewJoinRequests() {
        var organization = onboardingService.createOrganization("Operations Team");
        useIdentity("auth0|new-member", "New Member");
        var request = onboardingService.requestToJoin(organization.id());
        useIdentity("auth0|outsider", "Outsider");

        assertThrows(AccessDeniedException.class, () -> onboardingService.reviewRequest(
                organization.id(), request.id(), ReviewJoinRequestRequestDto.Decision.APPROVE));
        assertEquals(JoinRequestStatus.PENDING, joinRequestRepository.findById(request.id()).orElseThrow().getStatus());
    }

    @Test
    void rejectionKeepsRequesterOutAndAllowsLaterResubmission() {
        var organization = onboardingService.createOrganization("Operations Team");
        useIdentity("auth0|new-member", "New Member");
        var request = onboardingService.requestToJoin(organization.id());
        useIdentity("auth0|owner", "Organization Owner");

        var rejected = onboardingService.reviewRequest(
                organization.id(), request.id(), ReviewJoinRequestRequestDto.Decision.REJECT);
        assertEquals("REJECTED", rejected.status());
        assertFalse(membershipRepository.existsByOrg_IdAndUser_ExternalSubject(
                organization.id(), "auth0|new-member"));

        useIdentity("auth0|new-member", "New Member");
        assertEquals("PENDING", onboardingService.requestToJoin(organization.id()).status());
    }

    @Test
    void duplicatePendingRequestReturnsConflict() {
        var organization = onboardingService.createOrganization("Operations Team");
        useIdentity("auth0|new-member", "New Member");
        onboardingService.requestToJoin(organization.id());

        assertThrows(ResourceConflictException.class, () -> onboardingService.requestToJoin(organization.id()));
    }

    private void useIdentityWithoutProfile(String subject) {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", subject)
                .build();
        when(currentUserService.requireJwt()).thenReturn(jwt);
    }

    private void useIdentity(String subject, String displayName) {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", subject)
                .claim("name", displayName)
                .build();
        when(currentUserService.requireJwt()).thenReturn(jwt);
    }
}
