package com.solomondev.op_event_platform.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.solomondev.op_event_platform.entity.OrganizationJoinRequest;
import com.solomondev.op_event_platform.entity.enums.JoinRequestStatus;

public interface OrganizationJoinRequestRepository extends JpaRepository<OrganizationJoinRequest, Long> {

    @Modifying
    @Query(value = """
            INSERT INTO organization_join_requests (org_id, requester_user_id, status, requested_at)
            VALUES (:organizationId, :userId, 'PENDING', CURRENT_TIMESTAMP)
            ON CONFLICT (org_id, requester_user_id) WHERE status = 'PENDING' DO NOTHING
            """, nativeQuery = true)
    int insertPendingIfAbsent(
            @Param("organizationId") Long organizationId,
            @Param("userId") Long userId);

    Optional<OrganizationJoinRequest> findByOrganization_IdAndRequester_ExternalSubjectAndStatus(
            Long organizationId, String subject, JoinRequestStatus status);

    Optional<OrganizationJoinRequest> findByIdAndOrganization_Id(Long id, Long organizationId);

    List<OrganizationJoinRequest> findByOrganization_IdAndStatusOrderByRequestedAtAsc(
            Long organizationId, JoinRequestStatus status);

    List<OrganizationJoinRequest> findAllByRequester_ExternalSubjectOrderByRequestedAtDesc(String subject);
}
