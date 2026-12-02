package com.solomondev.op_event_platform.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.solomondev.op_event_platform.entity.User;
import java.util.Optional;

public interface UserRepository extends JpaRepository <User, Long> {

    Optional<User> findByExternalSubject(String externalSubject);

    @Modifying
    @Query(value = """
            INSERT INTO users (username, external_subject)
            VALUES (:username, :subject)
            ON CONFLICT (external_subject) DO NOTHING
            """, nativeQuery = true)
    int insertOidcUserIfAbsent(@Param("username") String username, @Param("subject") String subject);

}
