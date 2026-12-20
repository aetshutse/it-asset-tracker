package com.itmanager.backend.dto;

import com.itmanager.backend.entity.AssetStatus;
import jakarta.validation.constraints.NotNull;

public record AssetStatusUpdateRequest(
        @NotNull(message = "Status is required")
        AssetStatus status
) {
}
