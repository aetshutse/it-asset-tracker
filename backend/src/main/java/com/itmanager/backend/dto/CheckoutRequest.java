package com.itmanager.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;

public record CheckoutRequest(
        @NotNull(message = "Asset is required")
        UUID assetId,

        @NotNull(message = "Employee is required")
        UUID employeeId,

        @NotNull(message = "Checkout date is required")
        LocalDate checkoutDate,

        @Size(max = 255, message = "Notes must be at most 255 characters")
        String notes
) {
}
