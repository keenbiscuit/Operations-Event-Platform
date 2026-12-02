package com.solomondev.op_event_platform.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.oauth2.jwt.Jwt;

import com.solomondev.op_event_platform.entity.User;
import com.solomondev.op_event_platform.repository.UserRepository;

@Service
public class UserProvisioningService {
    private final CurrentUserService currentUserService;
    private final UserRepository userRepository;

    public UserProvisioningService(CurrentUserService currentUserService, UserRepository userRepository) {
        this.currentUserService = currentUserService;
        this.userRepository = userRepository;
    }

    @Transactional
    public User getOrCreateCurrentUser() {
        Jwt token = currentUserService.requireJwt();
        String subject = token.getSubject();
        if (subject == null || subject.isBlank()) {
            throw new IllegalStateException("The authenticated token has no subject");
        }

        String username = firstNonBlank(
                token.getClaimAsString("preferred_username"),
                token.getClaimAsString("name"),
                token.getClaimAsString("email"),
                subject);
        userRepository.insertOidcUserIfAbsent(username, subject);
        return userRepository.findByExternalSubject(subject)
                .orElseThrow(() -> new IllegalStateException("The authenticated user could not be provisioned"));
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                String normalized = value.trim();
                int codePointCount = normalized.codePointCount(0, normalized.length());
                if (codePointCount > 255) {
                    normalized = normalized.substring(0, normalized.offsetByCodePoints(0, 255));
                }
                return normalized;
            }
        }
        throw new IllegalStateException("The authenticated token has no usable user identity");
    }
}
