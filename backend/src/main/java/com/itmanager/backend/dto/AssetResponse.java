package com.itmanager.backend.dto;

import com.itmanager.backend.entity.AssetStatus;
import java.time.Instant;
import java.util.UUID;

public record AssetResponse(
        UUID id,
        String assetTag,
        String deviceType,
        String modelName,
        String serialNumber,
        AssetStatus status,
        String notes,
        UUID assignedEmployeeId,
        String assignedEmployeeName,
        Instant createdAt,
        Instant updatedAt
) {
}
