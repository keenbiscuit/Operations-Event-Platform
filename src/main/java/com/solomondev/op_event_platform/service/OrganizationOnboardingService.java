package com.solomondev.op_event_platform.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.solomondev.op_event_platform.entity.Org;
import com.solomondev.op_event_platform.entity.OrgMembership;
import com.solomondev.op_event_platform.entity.OrganizationJoinRequest;
import com.solomondev.op_event_platform.entity.User;
import com.solomondev.op_event_platform.entity.enums.JoinRequestStatus;
import com.solomondev.op_event_platform.model.dto.JoinRequestSummaryDto;
import com.solomondev.op_event_platform.model.dto.OnboardingResponseDto;
import com.solomondev.op_event_platform.model.dto.OrganizationSummaryDto;
import com.solomondev.op_event_platform.model.dto.ReviewJoinRequestRequestDto;
import com.solomondev.op_event_platform.model.exception.ResourceConflictException;
import com.solomondev.op_event_platform.model.exception.ResourceNotFoundException;
import com.solomondev.op_event_platform.repository.OrgMembershipRepository;
import com.solomondev.op_event_platform.repository.OrgRepository;
import com.solomondev.op_event_platform.repository.OrganizationJoinRequestRepository;

@Service
public class OrganizationOnboardingService {
    private static final String OWNER_ROLE = "OWNER";
    private static final String ADMIN_ROLE = "ADMIN";
    private static final String MEMBER_ROLE = "MEMBER";

    private final UserProvisioningService userProvisioningService;
    private final OrgRepository orgRepository;
    private final OrgMembershipRepository orgMembershipRepository;
    private final OrganizationJoinRequestRepository joinRequestRepository;

    public OrganizationOnboardingService(
            UserProvisioningService userProvisioningService,
            OrgRepository orgRepository,
            OrgMembershipRepository orgMembershipRepository,
            OrganizationJoinRequestRepository joinRequestRepository) {
        this.userProvisioningService = userProvisioningService;
        this.orgRepository = orgRepository;
        this.orgMembershipRepository = orgMembershipRepository;
        this.joinRequestRepository = joinRequestRepository;
    }

    @Transactional
    public OnboardingResponseDto getCurrentUserOnboarding() {
        return toOnboardingResponse(userProvisioningService.getOrCreateCurrentUser());
    }

    @Transactional
    public OnboardingResponseDto completeCurrentUserProfile(String displayName) {
        User user = userProvisioningService.getOrCreateCurrentUser();
        user.setUsername(displayName.trim());
        return toOnboardingResponse(user);
    }

    private OnboardingResponseDto toOnboardingResponse(User user) {
        List<OrganizationSummaryDto> organizations = orgMembershipRepository
                .findAllByUser_ExternalSubjectOrderByOrg_NameAsc(user.getExternalSubject()).stream()
                .map(membership -> new OrganizationSummaryDto(
                        membership.getOrg().getId(), membership.getOrg().getName(), membership.getUserRole()))
                .toList();
        List<JoinRequestSummaryDto> requests = joinRequestRepository
                .findAllByRequester_ExternalSubjectOrderByRequestedAtDesc(user.getExternalSubject()).stream()
                .map(this::toJoinRequestDto)
                .toList();

        boolean profileComplete = user.getUsername() != null
                && !user.getUsername().isBlank()
                && !user.getUsername().equals(user.getExternalSubject());
        String displayName = profileComplete ? user.getUsername() : "";
        return new OnboardingResponseDto(displayName, profileComplete, organizations, requests);
    }

    @Transactional
    public OrganizationSummaryDto createOrganization(String name) {
        User owner = userProvisioningService.getOrCreateCurrentUser();
        Org organization = new Org();
        organization.setName(name.trim());
        organization = orgRepository.save(organization);

        OrgMembership membership = new OrgMembership();
        membership.setOrg(organization);
        membership.setUser(owner);
        membership.setUserRole(OWNER_ROLE);
        orgMembershipRepository.save(membership);

        return new OrganizationSummaryDto(organization.getId(), organization.getName(), OWNER_ROLE);
    }

    @Transactional
    public JoinRequestSummaryDto requestToJoin(Long organizationId) {
        User requester = userProvisioningService.getOrCreateCurrentUser();
        Org organization = orgRepository.findById(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found"));

        if (orgMembershipRepository.existsByOrg_IdAndUser_ExternalSubject(
                organizationId, requester.getExternalSubject())) {
            throw new ResourceConflictException("You are already a member of this organization");
        }

        int inserted = joinRequestRepository.insertPendingIfAbsent(organizationId, requester.getId());
        if (inserted == 0) {
            throw new ResourceConflictException("A pending request already exists for this organization");
        }

        OrganizationJoinRequest request = joinRequestRepository
                .findByOrganization_IdAndRequester_ExternalSubjectAndStatus(
                        organizationId, requester.getExternalSubject(), JoinRequestStatus.PENDING)
                .orElseThrow(() -> new IllegalStateException("The join request could not be loaded"));
        return toJoinRequestDto(request);
    }

    @Transactional
    public List<JoinRequestSummaryDto> getPendingRequests(Long organizationId) {
        requireOrganizationManager(organizationId);
        return joinRequestRepository
                .findByOrganization_IdAndStatusOrderByRequestedAtAsc(organizationId, JoinRequestStatus.PENDING)
                .stream()
                .map(this::toJoinRequestDto)
                .toList();
    }

    @Transactional
    public JoinRequestSummaryDto reviewRequest(
            Long organizationId, Long requestId, ReviewJoinRequestRequestDto.Decision decision) {
        User reviewer = requireOrganizationManager(organizationId);
        OrganizationJoinRequest request = joinRequestRepository
                .findByIdAndOrganization_Id(requestId, organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Join request not found"));

        if (request.getStatus() != JoinRequestStatus.PENDING) {
            throw new ResourceConflictException("This join request has already been reviewed");
        }

        if (decision == ReviewJoinRequestRequestDto.Decision.APPROVE) {
            String requesterSubject = request.getRequester().getExternalSubject();
            if (orgMembershipRepository.existsByOrg_IdAndUser_ExternalSubject(organizationId, requesterSubject)) {
                throw new ResourceConflictException("The requester is already a member of this organization");
            }

            OrgMembership membership = new OrgMembership();
            membership.setOrg(request.getOrganization());
            membership.setUser(request.getRequester());
            membership.setUserRole(MEMBER_ROLE);
            orgMembershipRepository.save(membership);
            request.setStatus(JoinRequestStatus.APPROVED);
        } else {
            request.setStatus(JoinRequestStatus.REJECTED);
        }

        request.setReviewedAt(LocalDateTime.now());
        request.setReviewedBy(reviewer);
        return toJoinRequestDto(joinRequestRepository.save(request));
    }

    private User requireOrganizationManager(Long organizationId) {
        User currentUser = userProvisioningService.getOrCreateCurrentUser();
        OrgMembership membership = orgMembershipRepository
                .findByOrg_IdAndUser_ExternalSubject(organizationId, currentUser.getExternalSubject())
                .orElseThrow(() -> new AccessDeniedException("Only organization owners or admins may review requests"));
        if (!OWNER_ROLE.equals(membership.getUserRole()) && !ADMIN_ROLE.equals(membership.getUserRole())) {
            throw new AccessDeniedException("Only organization owners or admins may review requests");
        }
        return currentUser;
    }

    private JoinRequestSummaryDto toJoinRequestDto(OrganizationJoinRequest request) {
        return new JoinRequestSummaryDto(
                request.getId(),
                request.getOrganization().getId(),
                request.getOrganization().getName(),
                request.getRequester().getUsername(),
                request.getStatus().name(),
                request.getRequestedAt(),
                request.getReviewedAt());
    }
}
