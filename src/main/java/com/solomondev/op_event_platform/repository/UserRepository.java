package com.solomondev.op_event_platform.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.solomondev.op_event_platform.entity.User;
import java.util.Optional;

public interface UserRepository extends JpaRepository <User, Long> {

    Optional<User> findByExternalSubject(String externalSubject);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            INSERT INTO users (username, external_subject)
            VALUES (:username, :subject)
            ON CONFLICT (external_subject) DO UPDATE SET username = CASE WHEN :username = :subject THEN users.username ELSE EXCLUDED.username END
            """, nativeQuery = true)
    int upsertOidcUserProfile(@Param("username") String username, @Param("subject") String subject);

}
