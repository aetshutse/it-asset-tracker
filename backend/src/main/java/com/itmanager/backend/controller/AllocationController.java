package com.itmanager.backend.controller;

import com.itmanager.backend.dto.AllocationResponse;
import com.itmanager.backend.dto.CheckoutRequest;
import com.itmanager.backend.dto.ReturnAllocationRequest;
import com.itmanager.backend.service.AllocationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/allocations")
@Tag(name = "Allocations", description = "Asset checkout, return, and custody history")
public class AllocationController {

    private final AllocationService allocationService;

    public AllocationController(AllocationService allocationService) {
        this.allocationService = allocationService;
    }

    @GetMapping
    @Operation(summary = "List allocations, optionally filtered to active checkouts only")
    public List<AllocationResponse> getAllocations(
            @RequestParam(defaultValue = "false") boolean activeOnly
    ) {
        return allocationService.getAllocations(activeOnly);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a single allocation by ID")
    public AllocationResponse getAllocationById(@PathVariable UUID id) {
        return allocationService.getAllocationById(id);
    }

    @PostMapping("/checkout")
    @Operation(summary = "Check out an AVAILABLE asset to an employee")
    public ResponseEntity<AllocationResponse> checkoutAsset(@Valid @RequestBody CheckoutRequest request) {
        AllocationResponse created = allocationService.checkoutAsset(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{id}/return")
    @Operation(summary = "Return an active allocation and restore the asset to AVAILABLE")
    public AllocationResponse returnAsset(
            @PathVariable UUID id,
            @RequestBody(required = false) ReturnAllocationRequest request
    ) {
        return allocationService.returnAsset(id, request);
    }
}
