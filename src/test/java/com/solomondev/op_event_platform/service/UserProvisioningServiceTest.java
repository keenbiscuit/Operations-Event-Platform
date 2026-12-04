package com.solomondev.op_event_platform.service;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import com.solomondev.op_event_platform.entity.User;
import com.solomondev.op_event_platform.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class UserProvisioningServiceTest {
    @Mock
    private CurrentUserService currentUserService;
    @Mock
    private UserRepository userRepository;
    @InjectMocks
    private UserProvisioningService userProvisioningService;

    @Test
    void prefersEmailOverProviderSpecificUsernames() {
        Jwt token = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "google-oauth2|user-123")
                .claim("preferred_username", "google-auth-user-123")
                .claim("email", "taylor@example.com")
                .build();
        User user = new User();
        user.setExternalSubject("google-oauth2|user-123");
        user.setUsername("taylor@example.com");
        when(currentUserService.requireJwt()).thenReturn(token);
        when(userRepository.findByExternalSubject("google-oauth2|user-123")).thenReturn(Optional.of(user));

        userProvisioningService.getOrCreateCurrentUser();

        verify(userRepository).upsertOidcUserProfile("taylor@example.com", "google-oauth2|user-123");
    }

    @Test
    void mapsTheValidatedTokenSubjectToAnIdempotentlyProvisionedLocalUser() {
        Jwt token = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "auth0|user-123")
                .claim("name", "Taylor Operator")
                .build();
        User user = new User();
        user.setExternalSubject("auth0|user-123");
        user.setUsername("Taylor Operator");
        when(currentUserService.requireJwt()).thenReturn(token);
        when(userRepository.findByExternalSubject("auth0|user-123")).thenReturn(Optional.of(user));

        User result = userProvisioningService.getOrCreateCurrentUser();

        assertSame(user, result);
        verify(userRepository).upsertOidcUserProfile("Taylor Operator", "auth0|user-123");
    }
}
