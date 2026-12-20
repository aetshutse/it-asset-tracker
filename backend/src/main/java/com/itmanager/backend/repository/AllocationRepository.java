package com.itmanager.backend.repository;

import com.itmanager.backend.entity.Allocation;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AllocationRepository extends JpaRepository<Allocation, UUID> {

    @EntityGraph(attributePaths = {"asset", "employee"})
    List<Allocation> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"asset", "employee"})
    List<Allocation> findAllByReturnDateIsNullOrderByCheckoutDateDesc();

    @EntityGraph(attributePaths = {"asset", "employee"})
    Optional<Allocation> findWithDetailsById(UUID id);

    boolean existsByAssetId(UUID assetId);

    boolean existsByEmployeeId(UUID employeeId);

    boolean existsByAssetIdAndReturnDateIsNull(UUID assetId);
}
