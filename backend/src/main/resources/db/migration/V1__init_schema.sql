CREATE TABLE employees (
    id VARCHAR(36) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    department VARCHAR(50) NULL,
    email VARCHAR(100) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_employees PRIMARY KEY (id),
    CONSTRAINT uq_employees_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE assets (
    id VARCHAR(36) NOT NULL,
    asset_tag VARCHAR(50) NOT NULL,
    device_type VARCHAR(50) NOT NULL,
    model_name VARCHAR(100) NOT NULL,
    serial_number VARCHAR(100) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    notes TEXT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_assets PRIMARY KEY (id),
    CONSTRAINT uq_assets_asset_tag UNIQUE (asset_tag),
    CONSTRAINT uq_assets_serial_number UNIQUE (serial_number),
    CONSTRAINT chk_assets_status CHECK (status IN ('AVAILABLE', 'IN_USE', 'MAINTENANCE', 'RETIRED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE allocations (
    id VARCHAR(36) NOT NULL,
    asset_id VARCHAR(36) NOT NULL,
    employee_id VARCHAR(36) NOT NULL,
    checkout_date DATE NOT NULL,
    return_date DATE NULL,
    notes VARCHAR(255) NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_allocations PRIMARY KEY (id),
    CONSTRAINT fk_allocations_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE RESTRICT,
    CONSTRAINT fk_allocations_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT,
    CONSTRAINT chk_allocations_dates CHECK (return_date IS NULL OR return_date >= checkout_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_assets_status ON assets(status);
CREATE INDEX idx_allocations_asset_return ON allocations(asset_id, return_date);
CREATE INDEX idx_allocations_employee_id ON allocations(employee_id);
