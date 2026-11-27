package mx.edu.utch.sigsu.administration;

import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.domain.Area;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.persistence.AreaRepository;
import mx.edu.utch.sigsu.persistence.ServiceCategoryRepository;
import mx.edu.utch.sigsu.presentation.BadRequestException;
import mx.edu.utch.sigsu.presentation.ResourceNotFoundException;
import mx.edu.utch.sigsu.presentation.dto.AreaResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.CreateAreaDTO;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceCategoryDTO;
import mx.edu.utch.sigsu.presentation.dto.ServiceCategoryResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateServiceCategoryDTO;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final AreaRepository areaRepository;
    private final ServiceCategoryRepository serviceCategoryRepository;

    @Transactional(readOnly = true)
    public List<Area> getAllAreas() {
        return areaRepository.findAll();
    }

    @Transactional(readOnly = true)
    public List<AreaResponseDTO> getAllAreaDTOs() {
        return getAllAreas().stream()
                .map(this::toAreaResponseDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Area getAreaById(Long areaId) {
        return areaRepository.findById(areaId)
                .orElseThrow(() -> new ResourceNotFoundException("Area not found with id: " + areaId));
    }

    @Transactional
    public Area createArea(String name, String description) {
        if (areaRepository.findByName(name).isPresent()) {
            throw new BadRequestException("Area already exists with name: " + name);
        }
        Area area = Area.builder()
                .name(name)
                .description(description)
                .build();
        return areaRepository.save(area);
    }

    @Transactional
    public AreaResponseDTO createAreaDTO(CreateAreaDTO dto) {
        Area saved = createArea(dto.getName(), dto.getDescription());
        return toAreaResponseDTO(saved);
    }

    @Transactional(readOnly = true)
    public List<ServiceCategoryResponseDTO> getAllCategories() {
        return serviceCategoryRepository.findAll().stream()
                .map(this::toCategoryResponseDTO)
                .collect(Collectors.toList());
    }

    @Transactional
    public ServiceCategory createCategory(String name, String description, Long areaId, boolean active) {
        return createCategory(name, description, areaId, active, BigDecimal.ZERO, null);
    }

    @Transactional
    public ServiceCategory createCategory(String name, String description, Long areaId, boolean active, String imageUrl) {
        return createCategory(name, description, areaId, active, BigDecimal.ZERO, imageUrl);
    }

    @Transactional
    public ServiceCategory createCategory(
            String name,
            String description,
            Long areaId,
            boolean active,
            BigDecimal price,
            String imageUrl
    ) {
        Area area = getAreaById(areaId);
        String normalizedImageUrl = (imageUrl != null && !imageUrl.isBlank()) ? imageUrl.trim() : null;
        BigDecimal normalizedPrice = normalizePrice(price);
        ServiceCategory category = ServiceCategory.builder()
                .name(name)
                .description(description)
                .responsibleArea(area)
                .active(active)
                .price(normalizedPrice)
                .imageUrl(normalizedImageUrl)
                .build();
        return serviceCategoryRepository.save(category);
    }

    @Transactional
    public ServiceCategoryResponseDTO createCategoryDTO(CreateServiceCategoryDTO dto) {
        boolean active = dto.getActive() != null ? Boolean.TRUE.equals(dto.getActive()) : true;
        ServiceCategory saved = createCategory(
                dto.getName(),
                dto.getDescription(),
                dto.getAreaId(),
                active,
                dto.getPrice(),
                dto.getImageUrl()
        );
        return toCategoryResponseDTO(saved);
    }

    @Transactional
    public ServiceCategoryResponseDTO updateCategoryDTO(Long categoryId, UpdateServiceCategoryDTO dto) {
        ServiceCategory category = serviceCategoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Service category not found with id: " + categoryId));
        Area area = getAreaById(dto.getAreaId());

        String normalizedDescription = (dto.getDescription() != null && !dto.getDescription().isBlank())
                ? dto.getDescription().trim()
                : null;
        String normalizedImageUrl = (dto.getImageUrl() != null && !dto.getImageUrl().isBlank())
                ? dto.getImageUrl().trim()
                : null;

        category.setName(dto.getName().trim());
        category.setDescription(normalizedDescription);
        category.setResponsibleArea(area);
        category.setActive(Boolean.TRUE.equals(dto.getActive()));
        category.setPrice(normalizePrice(dto.getPrice()));
        category.setImageUrl(normalizedImageUrl);

        ServiceCategory updated = serviceCategoryRepository.save(category);
        return toCategoryResponseDTO(updated);
    }

    private BigDecimal normalizePrice(BigDecimal price) {
        return (price != null ? price : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    private AreaResponseDTO toAreaResponseDTO(Area area) {
        return AreaResponseDTO.builder()
                .id(area.getId())
                .name(area.getName())
                .description(area.getDescription())
                .build();
    }

    private ServiceCategoryResponseDTO toCategoryResponseDTO(ServiceCategory category) {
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
