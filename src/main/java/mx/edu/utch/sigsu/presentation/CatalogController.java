package mx.edu.utch.sigsu.presentation;

import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.catalog.CatalogService;
import mx.edu.utch.sigsu.presentation.dto.ServiceCategoryResponseDTO;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/catalog")
@RequiredArgsConstructor
public class CatalogController {

    private final CatalogService catalogService;

    @GetMapping("/categories")
    public ResponseEntity<List<ServiceCategoryResponseDTO>> getActiveCategories() {
        return ResponseEntity.ok(catalogService.getActiveCategories());
    }
}
