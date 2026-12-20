package com.itmanager.backend.service;

import com.itmanager.backend.dto.EmployeeRequest;
import com.itmanager.backend.dto.EmployeeResponse;
import com.itmanager.backend.entity.Employee;
import com.itmanager.backend.exception.ConflictException;
import com.itmanager.backend.repository.AllocationRepository;
import com.itmanager.backend.repository.EmployeeRepository;
import jakarta.persistence.EntityNotFoundException;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final AllocationRepository allocationRepository;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            AllocationRepository allocationRepository
    ) {
        this.employeeRepository = employeeRepository;
        this.allocationRepository = allocationRepository;
    }

    @Transactional(readOnly = true)
    public List<EmployeeResponse> getAllEmployees() {
        return employeeRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getEmployeeById(UUID id) {
        Employee employee = findEntityById(id);
        return toResponse(employee);
    }

    @Transactional
    public EmployeeResponse createEmployee(EmployeeRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (employeeRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An employee with email '" + normalizedEmail + "' already exists");
        }

        Employee employee = new Employee();
        employee.setFullName(request.fullName().trim());
        employee.setDepartment(normalizeOptional(request.department()));
        employee.setEmail(normalizedEmail);

        Employee saved = employeeRepository.saveAndFlush(employee);
        return toResponse(saved);
    }

    @Transactional
    public EmployeeResponse updateEmployee(UUID id, EmployeeRequest request) {
        Employee employee = findEntityById(id);
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        if (employeeRepository.existsByEmailIgnoreCaseAndIdNot(normalizedEmail, id)) {
            throw new ConflictException("An employee with email '" + normalizedEmail + "' already exists");
        }

        employee.setFullName(request.fullName().trim());
        employee.setDepartment(normalizeOptional(request.department()));
        employee.setEmail(normalizedEmail);

        Employee saved = employeeRepository.saveAndFlush(employee);
        return toResponse(saved);
    }

    @Transactional
    public void deleteEmployee(UUID id) {
        Employee employee = findEntityById(id);
        if (allocationRepository.existsByEmployeeId(id)) {
            throw new ConflictException("Cannot delete employee with existing allocations");
        }
        employeeRepository.delete(employee);
    }

    private Employee findEntityById(UUID id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Employee not found with id: " + id));
    }

    private String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private EmployeeResponse toResponse(Employee employee) {
        return new EmployeeResponse(
                employee.getId(),
                employee.getFullName(),
                employee.getDepartment(),
                employee.getEmail(),
                employee.getCreatedAt(),
                employee.getUpdatedAt()
        );
    }
}
