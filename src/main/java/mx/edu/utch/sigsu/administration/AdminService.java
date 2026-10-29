package mx.edu.utch.sigsu.administration;

import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.domain.Area;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.persistence.AreaRepository;
import mx.edu.utch.sigsu.persistence.ServiceCategoryRepository;
import mx.edu.utch.sigsu.presentation.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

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
    public Area getAreaById(Long areaId) {
        return areaRepository.findById(areaId)
                .orElseThrow(() -> new ResourceNotFoundException("Area not found with id: " + areaId));
    }

    @Transactional
    public Area createArea(String name, String description) {
        Area area = Area.builder()
                .name(name)
                .description(description)
                .build();
        return areaRepository.save(area);
    }

    @Transactional
    public ServiceCategory createCategory(String name, String description, Long areaId, boolean active) {
        Area area = getAreaById(areaId);
        ServiceCategory category = ServiceCategory.builder()
                .name(name)
                .description(description)
                .responsibleArea(area)
                .active(active)
                .build();
        return serviceCategoryRepository.save(category);
    }
}
