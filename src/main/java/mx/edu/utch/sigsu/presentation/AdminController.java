package mx.edu.utch.sigsu.presentation;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.administration.AdminService;
import mx.edu.utch.sigsu.presentation.dto.AreaResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.CreateAreaDTO;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceCategoryDTO;
import mx.edu.utch.sigsu.presentation.dto.ServiceCategoryResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateServiceCategoryDTO;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/areas")
    public ResponseEntity<List<AreaResponseDTO>> getAllAreas() {
        return ResponseEntity.ok(adminService.getAllAreaDTOs());
    }

    @PostMapping("/areas")
    public ResponseEntity<AreaResponseDTO> createArea(@Valid @RequestBody CreateAreaDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createAreaDTO(dto));
    }

    @GetMapping("/categories")
    public ResponseEntity<List<ServiceCategoryResponseDTO>> getAllCategories() {
        return ResponseEntity.ok(adminService.getAllCategories());
    }

    @PostMapping("/categories")
    public ResponseEntity<ServiceCategoryResponseDTO> createCategory(@Valid @RequestBody CreateServiceCategoryDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createCategoryDTO(dto));
    }

    @PutMapping("/categories/{id}")
    public ResponseEntity<ServiceCategoryResponseDTO> updateCategory(
            @PathVariable Long id,
            @Valid @RequestBody UpdateServiceCategoryDTO dto
    ) {
        return ResponseEntity.ok(adminService.updateCategoryDTO(id, dto));
    }
}
