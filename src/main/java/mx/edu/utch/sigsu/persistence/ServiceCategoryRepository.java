package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.ServiceCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ServiceCategoryRepository extends JpaRepository<ServiceCategory, Long> {
    List<ServiceCategory> findByActiveTrue();
    List<ServiceCategory> findByResponsibleAreaId(Long areaId);
    boolean existsByNameIgnoreCase(String name);
    Optional<ServiceCategory> findByNameIgnoreCase(String name);
}
