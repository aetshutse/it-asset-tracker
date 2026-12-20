package com.itmanager.backend.repository;

import com.itmanager.backend.entity.Asset;
import com.itmanager.backend.entity.AssetStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetRepository extends JpaRepository<Asset, UUID> {

    List<Asset> findAllByOrderByCreatedAtDesc();

    List<Asset> findAllByStatusOrderByCreatedAtDesc(AssetStatus status);

    boolean existsByAssetTagIgnoreCase(String assetTag);

    boolean existsByAssetTagIgnoreCaseAndIdNot(String assetTag, UUID id);

    boolean existsBySerialNumberIgnoreCase(String serialNumber);

    boolean existsBySerialNumberIgnoreCaseAndIdNot(String serialNumber, UUID id);
}
