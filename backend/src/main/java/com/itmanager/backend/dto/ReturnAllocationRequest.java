package com.itmanager.backend.dto;

import java.time.LocalDate;

public record ReturnAllocationRequest(
        LocalDate returnDate
) {
}
