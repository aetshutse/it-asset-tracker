package com.itmanager.backend.controller;

import com.itmanager.backend.dto.AssetRequest;
import com.itmanager.backend.dto.AssetResponse;
import com.itmanager.backend.dto.AssetStatusUpdateRequest;
import com.itmanager.backend.entity.AssetStatus;
import com.itmanager.backend.service.AssetService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/assets")
@Tag(name = "Assets", description = "IT hardware asset inventory and lifecycle status")
public class AssetController {

    private final AssetService assetService;

    public AssetController(AssetService assetService) {
        this.assetService = assetService;
    }

    @GetMapping
    @Operation(summary = "List all assets, optionally filtered by lifecycle status")
    public List<AssetResponse> getAllAssets(@RequestParam(required = false) AssetStatus status) {
        return assetService.getAllAssets(status);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a single asset by ID")
    public AssetResponse getAssetById(@PathVariable UUID id) {
        return assetService.getAssetById(id);
    }

    @PostMapping
    @Operation(summary = "Create a new asset")
    public ResponseEntity<AssetResponse> createAsset(@Valid @RequestBody AssetRequest request) {
        AssetResponse created = assetService.createAsset(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing asset")
    public AssetResponse updateAsset(
            @PathVariable UUID id,
            @Valid @RequestBody AssetRequest request
    ) {
        return assetService.updateAsset(id, request);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update an asset's lifecycle status")
    public AssetResponse updateAssetStatus(
            @PathVariable UUID id,
            @Valid @RequestBody AssetStatusUpdateRequest request
    ) {
        return assetService.updateAssetStatus(id, request.status());
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an asset if it has no allocation history")
    public ResponseEntity<Void> deleteAsset(@PathVariable UUID id) {
        assetService.deleteAsset(id);
        return ResponseEntity.noContent().build();
    }
}
