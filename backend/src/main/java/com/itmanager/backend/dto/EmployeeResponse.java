package com.itmanager.backend.dto;

import java.time.Instant;
import java.util.UUID;

public record EmployeeResponse(
        UUID id,
        String fullName,
        String department,
        String email,
        Instant createdAt,
        Instant updatedAt
) {
}
