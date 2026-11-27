package mx.edu.utch.sigsu.catalog;

import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.persistence.ServiceCategoryRepository;
import mx.edu.utch.sigsu.presentation.ResourceNotFoundException;
import mx.edu.utch.sigsu.presentation.dto.ServiceCategoryResponseDTO;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CatalogService {

    private final ServiceCategoryRepository serviceCategoryRepository;

    @Transactional(readOnly = true)
    public List<ServiceCategoryResponseDTO> getActiveCategories() {
        return serviceCategoryRepository.findByActiveTrue()
                .stream()
                .map(this::toResponseDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ServiceCategory getCategoryEntityById(Long id) {
        return serviceCategoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service category not found with id: " + id));
    }

    private ServiceCategoryResponseDTO toResponseDTO(ServiceCategory category) {
        return ServiceCategoryResponseDTO.builder()
                .id(category.getId())
                .name(category.getName())
                .description(category.getDescription())
                .active(category.getActive())
                .price(category.getPrice())
                .areaId(category.getResponsibleArea() != null ? category.getResponsibleArea().getId() : null)
                .responsibleAreaName(category.getResponsibleArea() != null ? category.getResponsibleArea().getName() : null)
                .imageUrl(category.getImageUrl())
                .build();
    }
}
