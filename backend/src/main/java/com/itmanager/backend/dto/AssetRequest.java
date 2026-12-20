package com.itmanager.backend.dto;

import com.itmanager.backend.entity.AssetStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AssetRequest(
        @NotBlank(message = "Asset tag is required")
        @Size(max = 50, message = "Asset tag must be at most 50 characters")
        String assetTag,

        @NotBlank(message = "Device type is required")
        @Size(max = 50, message = "Device type must be at most 50 characters")
        String deviceType,

        @NotBlank(message = "Model name is required")
        @Size(max = 100, message = "Model name must be at most 100 characters")
        String modelName,

        @Size(max = 100, message = "Serial number must be at most 100 characters")
        String serialNumber,

        AssetStatus status,

        @Size(max = 2000, message = "Notes must be at most 2000 characters")
        String notes
) {
}
