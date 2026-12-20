package com.itmanager.backend.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record AllocationResponse(
        UUID id,
        UUID assetId,
        String assetTag,
        String assetModelName,
        UUID employeeId,
        String employeeName,
        String employeeEmail,
        LocalDate checkoutDate,
        LocalDate returnDate,
        String notes,
        Instant createdAt
) {
}
