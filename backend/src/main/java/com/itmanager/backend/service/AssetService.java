package com.itmanager.backend.service;

import com.itmanager.backend.dto.AssetRequest;
import com.itmanager.backend.dto.AssetResponse;
import com.itmanager.backend.entity.Allocation;
import com.itmanager.backend.entity.Asset;
import com.itmanager.backend.entity.AssetStatus;
import com.itmanager.backend.entity.Employee;
import com.itmanager.backend.exception.ConflictException;
import com.itmanager.backend.repository.AllocationRepository;
import com.itmanager.backend.repository.AssetRepository;
import jakarta.persistence.EntityNotFoundException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetService {

    private final AssetRepository assetRepository;
    private final AllocationRepository allocationRepository;

    public AssetService(
            AssetRepository assetRepository,
            AllocationRepository allocationRepository
    ) {
        this.assetRepository = assetRepository;
        this.allocationRepository = allocationRepository;
    }

    @Transactional(readOnly = true)
    public List<AssetResponse> getAllAssets(AssetStatus status) {
        List<Asset> assets = (status != null)
                ? assetRepository.findAllByStatusOrderByCreatedAtDesc(status)
                : assetRepository.findAllByOrderByCreatedAtDesc();

        Map<UUID, Employee> activeAssignees = new HashMap<>();
        for (Allocation allocation : allocationRepository.findAllByReturnDateIsNullOrderByCheckoutDateDesc()) {
            activeAssignees.putIfAbsent(allocation.getAsset().getId(), allocation.getEmployee());
        }

        return assets.stream()
                .map(asset -> toResponse(asset, activeAssignees.get(asset.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public AssetResponse getAssetById(UUID id) {
        Asset asset = findEntityById(id);
        Employee assignee = findActiveAssignee(id);
        return toResponse(asset, assignee);
    }

    @Transactional
    public AssetResponse createAsset(AssetRequest request) {
        String assetTag = request.assetTag().trim();
        String serialNumber = normalizeOptional(request.serialNumber());
        AssetStatus targetStatus = (request.status() != null) ? request.status() : AssetStatus.AVAILABLE;

        if (targetStatus == AssetStatus.IN_USE) {
            throw new ConflictException("New assets cannot be created as IN_USE; create as AVAILABLE and check out via Allocations");
        }
        if (assetRepository.existsByAssetTagIgnoreCase(assetTag)) {
            throw new ConflictException("An asset with tag '" + assetTag + "' already exists");
        }
        if (serialNumber != null && assetRepository.existsBySerialNumberIgnoreCase(serialNumber)) {
            throw new ConflictException("An asset with serial number '" + serialNumber + "' already exists");
        }

        Asset asset = new Asset();
        asset.setAssetTag(assetTag);
        asset.setDeviceType(request.deviceType().trim());
        asset.setModelName(request.modelName().trim());
        asset.setSerialNumber(serialNumber);
        asset.setStatus(targetStatus);
        asset.setNotes(normalizeOptional(request.notes()));

        Asset saved = assetRepository.saveAndFlush(asset);
        return toResponse(saved, null);
    }

    @Transactional
    public AssetResponse updateAsset(UUID id, AssetRequest request) {
        Asset asset = findEntityById(id);
        String assetTag = request.assetTag().trim();
        String serialNumber = normalizeOptional(request.serialNumber());
        AssetStatus targetStatus = (request.status() != null) ? request.status() : asset.getStatus();

        if (assetRepository.existsByAssetTagIgnoreCaseAndIdNot(assetTag, id)) {
            throw new ConflictException("An asset with tag '" + assetTag + "' already exists");
        }
        if (serialNumber != null && assetRepository.existsBySerialNumberIgnoreCaseAndIdNot(serialNumber, id)) {
            throw new ConflictException("An asset with serial number '" + serialNumber + "' already exists");
        }

        Employee assignee = findActiveAssignee(id);
        validateStatusTransition(assignee != null, targetStatus);

        asset.setAssetTag(assetTag);
        asset.setDeviceType(request.deviceType().trim());
        asset.setModelName(request.modelName().trim());
        asset.setSerialNumber(serialNumber);
        asset.setStatus(targetStatus);
        asset.setNotes(normalizeOptional(request.notes()));

        Asset saved = assetRepository.saveAndFlush(asset);
        return toResponse(saved, assignee);
    }

    @Transactional
    public AssetResponse updateAssetStatus(UUID id, AssetStatus newStatus) {
        Asset asset = findEntityById(id);
        Employee assignee = findActiveAssignee(id);
        validateStatusTransition(assignee != null, newStatus);

        asset.setStatus(newStatus);
        Asset saved = assetRepository.saveAndFlush(asset);
        return toResponse(saved, assignee);
    }

    @Transactional
    public void deleteAsset(UUID id) {
        Asset asset = findEntityById(id);
        if (allocationRepository.existsByAssetId(id)) {
            throw new ConflictException("Cannot delete asset with existing allocation history; set status to RETIRED instead");
        }
        assetRepository.delete(asset);
    }

    private void validateStatusTransition(boolean hasActiveAllocation, AssetStatus targetStatus) {
        if (hasActiveAllocation && targetStatus != AssetStatus.IN_USE) {
            throw new ConflictException("Asset is currently checked out; return the active allocation first");
        }
        if (!hasActiveAllocation && targetStatus == AssetStatus.IN_USE) {
            throw new ConflictException("Use the Allocations checkout action to assign an employee and mark an asset IN_USE");
        }
    }

    private Employee findActiveAssignee(UUID assetId) {
        return allocationRepository.findFirstByAssetIdAndReturnDateIsNull(assetId)
                .map(Allocation::getEmployee)
                .orElse(null);
    }

    private Asset findEntityById(UUID id) {
        return assetRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Asset not found with id: " + id));
    }

    private String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private AssetResponse toResponse(Asset asset, Employee assignee) {
        return new AssetResponse(
                asset.getId(),
                asset.getAssetTag(),
                asset.getDeviceType(),
                asset.getModelName(),
                asset.getSerialNumber(),
                asset.getStatus(),
                asset.getNotes(),
                assignee != null ? assignee.getId() : null,
                assignee != null ? assignee.getFullName() : null,
                asset.getCreatedAt(),
                asset.getUpdatedAt()
        );
    }
}
