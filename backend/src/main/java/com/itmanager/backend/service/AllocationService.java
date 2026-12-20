package com.itmanager.backend.service;

import com.itmanager.backend.dto.AllocationResponse;
import com.itmanager.backend.dto.CheckoutRequest;
import com.itmanager.backend.dto.ReturnAllocationRequest;
import com.itmanager.backend.entity.Allocation;
import com.itmanager.backend.entity.Asset;
import com.itmanager.backend.entity.AssetStatus;
import com.itmanager.backend.entity.Employee;
import com.itmanager.backend.exception.ConflictException;
import com.itmanager.backend.repository.AllocationRepository;
import com.itmanager.backend.repository.AssetRepository;
import com.itmanager.backend.repository.EmployeeRepository;
import jakarta.persistence.EntityNotFoundException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AllocationService {

    private static final ZoneId SAST_ZONE = ZoneId.of("Africa/Johannesburg");

    private final AllocationRepository allocationRepository;
    private final AssetRepository assetRepository;
    private final EmployeeRepository employeeRepository;

    public AllocationService(
            AllocationRepository allocationRepository,
            AssetRepository assetRepository,
            EmployeeRepository employeeRepository
    ) {
        this.allocationRepository = allocationRepository;
        this.assetRepository = assetRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<AllocationResponse> getAllocations(boolean activeOnly) {
        List<Allocation> allocations = activeOnly
                ? allocationRepository.findAllByReturnDateIsNullOrderByCheckoutDateDesc()
                : allocationRepository.findAllByOrderByCreatedAtDesc();

        return allocations.stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AllocationResponse getAllocationById(UUID id) {
        Allocation allocation = allocationRepository.findWithDetailsById(id)
                .orElseThrow(() -> new EntityNotFoundException("Allocation not found with id: " + id));
        return toResponse(allocation);
    }

    @Transactional
    public AllocationResponse checkoutAsset(CheckoutRequest request) {
        Asset asset = assetRepository.findById(request.assetId())
                .orElseThrow(() -> new EntityNotFoundException("Asset not found with id: " + request.assetId()));

        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new EntityNotFoundException("Employee not found with id: " + request.employeeId()));

        if (asset.getStatus() != AssetStatus.AVAILABLE
                || allocationRepository.existsByAssetIdAndReturnDateIsNull(asset.getId())) {
            throw new ConflictException(
                    "Asset '" + asset.getAssetTag() + "' is not available for checkout (current status: " + asset.getStatus() + ")"
            );
        }

        Allocation allocation = new Allocation();
        allocation.setAsset(asset);
        allocation.setEmployee(employee);
        allocation.setCheckoutDate(request.checkoutDate());
        allocation.setNotes(normalizeOptional(request.notes()));

        asset.setStatus(AssetStatus.IN_USE);
        assetRepository.save(asset);
        Allocation saved = allocationRepository.saveAndFlush(allocation);

        return toResponse(saved);
    }

    @Transactional
    public AllocationResponse returnAsset(UUID allocationId, ReturnAllocationRequest request) {
        Allocation allocation = allocationRepository.findWithDetailsById(allocationId)
                .orElseThrow(() -> new EntityNotFoundException("Allocation not found with id: " + allocationId));

        if (allocation.getReturnDate() != null) {
            throw new ConflictException("Allocation was already returned on " + allocation.getReturnDate());
        }

        LocalDate resolvedReturnDate = (request != null && request.returnDate() != null)
                ? request.returnDate()
                : LocalDate.now(SAST_ZONE);

        if (resolvedReturnDate.isBefore(allocation.getCheckoutDate())) {
            throw new IllegalArgumentException(
                    "Return date (" + resolvedReturnDate + ") cannot be earlier than checkout date (" + allocation.getCheckoutDate() + ")"
            );
        }

        allocation.setReturnDate(resolvedReturnDate);
        Asset asset = allocation.getAsset();
        asset.setStatus(AssetStatus.AVAILABLE);

        assetRepository.save(asset);
        Allocation saved = allocationRepository.saveAndFlush(allocation);

        return toResponse(saved);
    }

    private String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private AllocationResponse toResponse(Allocation allocation) {
        Asset asset = allocation.getAsset();
        Employee employee = allocation.getEmployee();
        return new AllocationResponse(
                allocation.getId(),
                asset.getId(),
                asset.getAssetTag(),
                asset.getModelName(),
                employee.getId(),
                employee.getFullName(),
                employee.getEmail(),
                allocation.getCheckoutDate(),
                allocation.getReturnDate(),
                allocation.getNotes(),
                allocation.getCreatedAt()
        );
    }
}
