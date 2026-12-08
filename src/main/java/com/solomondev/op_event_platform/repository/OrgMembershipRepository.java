package com.solomondev.op_event_platform.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.solomondev.op_event_platform.entity.OrgMembership;
import java.util.List;
import java.util.Optional;

public interface OrgMembershipRepository extends JpaRepository<OrgMembership, Long> {

    boolean existsByOrg_IdAndUser_ExternalSubject(Long organizationId, String externalSubject);

    Optional<OrgMembership> findByOrg_IdAndUser_ExternalSubject(Long organizationId, String externalSubject);

    List<OrgMembership> findAllByUser_ExternalSubjectOrderByOrg_NameAsc(String externalSubject);
}
