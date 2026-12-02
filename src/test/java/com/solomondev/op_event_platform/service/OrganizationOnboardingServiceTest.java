package com.solomondev.op_event_platform.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import com.solomondev.op_event_platform.entity.Org;
import com.solomondev.op_event_platform.entity.OrgMembership;
import com.solomondev.op_event_platform.entity.OrganizationJoinRequest;
import com.solomondev.op_event_platform.entity.User;
import com.solomondev.op_event_platform.entity.enums.JoinRequestStatus;
import com.solomondev.op_event_platform.model.dto.ReviewJoinRequestRequestDto;
import com.solomondev.op_event_platform.repository.OrgMembershipRepository;
import com.solomondev.op_event_platform.repository.OrgRepository;
import com.solomondev.op_event_platform.repository.OrganizationJoinRequestRepository;

@ExtendWith(MockitoExtension.class)
class OrganizationOnboardingServiceTest {
    @Mock
    private UserProvisioningService userProvisioningService;
    @Mock
    private OrgRepository orgRepository;
    @Mock
    private OrgMembershipRepository membershipRepository;
    @Mock
    private OrganizationJoinRequestRepository joinRequestRepository;
    @InjectMocks
    private OrganizationOnboardingService onboardingService;

    @Test
    void joinRequestRemainsPendingUntilAnOwnerApprovesIt() {
        User requester = user(2L, "auth0|requester", "Requester");
        Org organization = organization(7L, "Operations Team");
        OrganizationJoinRequest pending = joinRequest(13L, organization, requester);
        when(userProvisioningService.getOrCreateCurrentUser()).thenReturn(requester);
        when(orgRepository.findById(7L)).thenReturn(Optional.of(organization));
        when(membershipRepository.existsByOrg_IdAndUser_ExternalSubject(7L, "auth0|requester"))
                .thenReturn(false);
        when(joinRequestRepository.insertPendingIfAbsent(7L, 2L)).thenReturn(1);
        when(joinRequestRepository.findByOrganization_IdAndRequester_ExternalSubjectAndStatus(
                7L, "auth0|requester", JoinRequestStatus.PENDING)).thenReturn(Optional.of(pending));

        var response = onboardingService.requestToJoin(7L);

        assertEquals("PENDING", response.status());
        verify(joinRequestRepository).insertPendingIfAbsent(7L, 2L);
        verify(membershipRepository, never()).save(any());
    }

    @Test
    void approvalCreatesMembershipAndRecordsReviewer() {
        User owner = user(1L, "auth0|owner", "Owner");
        User requester = user(2L, "auth0|requester", "Requester");
        Org organization = organization(7L, "Operations Team");
        OrganizationJoinRequest pending = joinRequest(13L, organization, requester);
        OrgMembership ownerMembership = membership(organization, owner, "OWNER");
        when(userProvisioningService.getOrCreateCurrentUser()).thenReturn(owner);
        when(membershipRepository.findByOrg_IdAndUser_ExternalSubject(7L, "auth0|owner"))
                .thenReturn(Optional.of(ownerMembership));
        when(joinRequestRepository.findByIdAndOrganization_Id(13L, 7L)).thenReturn(Optional.of(pending));
        when(membershipRepository.existsByOrg_IdAndUser_ExternalSubject(7L, "auth0|requester"))
                .thenReturn(false);
        when(joinRequestRepository.save(pending)).thenReturn(pending);

        var response = onboardingService.reviewRequest(
                7L, 13L, ReviewJoinRequestRequestDto.Decision.APPROVE);

        assertEquals("APPROVED", response.status());
        assertEquals(JoinRequestStatus.APPROVED, pending.getStatus());
        assertEquals(owner, pending.getReviewedBy());
        verify(membershipRepository).save(any(OrgMembership.class));
    }

    @Test
    void memberCannotApproveAnotherUsersJoinRequest() {
        User member = user(3L, "auth0|member", "Member");
        Org organization = organization(7L, "Operations Team");
        when(userProvisioningService.getOrCreateCurrentUser()).thenReturn(member);
        when(membershipRepository.findByOrg_IdAndUser_ExternalSubject(7L, "auth0|member"))
                .thenReturn(Optional.of(membership(organization, member, "MEMBER")));

        assertThrows(AccessDeniedException.class, () -> onboardingService.reviewRequest(
                7L, 13L, ReviewJoinRequestRequestDto.Decision.APPROVE));
        verify(joinRequestRepository, never()).findByIdAndOrganization_Id(13L, 7L);
    }

    private User user(Long id, String subject, String username) {
        User user = new User();
        user.setId(id);
        user.setExternalSubject(subject);
        user.setUsername(username);
        return user;
    }

    private Org organization(Long id, String name) {
        Org organization = new Org();
        organization.setId(id);
        organization.setName(name);
        return organization;
    }

    private OrgMembership membership(Org organization, User user, String role) {
        OrgMembership membership = new OrgMembership();
        membership.setOrg(organization);
        membership.setUser(user);
        membership.setUserRole(role);
        return membership;
    }

    private OrganizationJoinRequest joinRequest(Long id, Org organization, User requester) {
        OrganizationJoinRequest request = new OrganizationJoinRequest();
        request.setId(id);
        request.setOrganization(organization);
        request.setRequester(requester);
        request.setStatus(JoinRequestStatus.PENDING);
        request.setRequestedAt(LocalDateTime.of(2026, 12, 1, 12, 0));
        return request;
    }
}
