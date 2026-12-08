package com.solomondev.op_event_platform.controller;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.solomondev.op_event_platform.model.dto.OnboardingResponseDto;
import com.solomondev.op_event_platform.model.dto.OrganizationSummaryDto;
import com.solomondev.op_event_platform.model.exception.GlobalExceptionHandler;
import com.solomondev.op_event_platform.model.exception.ResourceConflictException;
import com.solomondev.op_event_platform.service.OrganizationOnboardingService;

@WebMvcTest(OrganizationOnboardingController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
@TestPropertySource(properties = "spring.security.oauth2.resourceserver.jwt.issuer-uri=https://issuer.example.test")
class OrganizationOnboardingControllerTest {
    @Autowired
    private MockMvc mockMvc;
    @MockitoBean
    private OrganizationOnboardingService onboardingService;
    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void completesProfileWithAValidatedDisplayName() throws Exception {
        when(onboardingService.completeCurrentUserProfile("Taylor Hudson"))
                .thenReturn(new OnboardingResponseDto(
                        "Taylor Hudson", true, java.util.List.of(), java.util.List.of()));

        mockMvc.perform(put("/api/onboarding/profile")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"displayName":"Taylor Hudson"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Taylor Hudson"))
                .andExpect(jsonPath("$.profileComplete").value(true));

        verify(onboardingService).completeCurrentUserProfile("Taylor Hudson");
    }

    @Test
    void rejectsBlankProfileName() throws Exception {
        mockMvc.perform(put("/api/onboarding/profile")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"displayName":"  "}
                                """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(onboardingService);
    }

    @Test
    void createsOrganizationAndReturnsCreatedRepresentation() throws Exception {
        when(onboardingService.createOrganization("Operations Team"))
                .thenReturn(new OrganizationSummaryDto(7L, "Operations Team", "OWNER"));

        mockMvc.perform(post("/api/organizations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Operations Team"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.role").value("OWNER"));

        verify(onboardingService).createOrganization("Operations Team");
    }

    @Test
    void rejectsBlankOrganizationName() throws Exception {
        mockMvc.perform(post("/api/organizations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"   "}
                                """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(onboardingService);
    }

    @Test
    void mapsUnauthorizedOrganizationReviewToForbidden() throws Exception {
        when(onboardingService.getPendingRequests(7L))
                .thenThrow(new AccessDeniedException("Only organization owners or admins may review requests"));

        mockMvc.perform(get("/api/organizations/7/join-requests"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void mapsDuplicateJoinRequestToConflict() throws Exception {
        when(onboardingService.requestToJoin(7L))
                .thenThrow(new ResourceConflictException("A pending request already exists for this organization"));

        mockMvc.perform(post("/api/organizations/7/join-requests"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }
}
