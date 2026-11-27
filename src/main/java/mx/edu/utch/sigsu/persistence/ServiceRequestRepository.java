package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.ServiceRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ServiceRequestRepository extends JpaRepository<ServiceRequest, Long> {
    Optional<ServiceRequest> findByFolio(String folio);
    List<ServiceRequest> findByAreaId(Long areaId);
    List<ServiceRequest> findByStudentId(Long studentId);
    List<ServiceRequest> findByServiceCategoryId(Long categoryId);

    @Query("SELECT DISTINCT r FROM ServiceRequest r LEFT JOIN r.items i LEFT JOIN i.serviceCategory c WHERE r.area.id = :areaId OR c.responsibleArea.id = :areaId")
    List<ServiceRequest> findDistinctByAreaOrItemArea(@Param("areaId") Long areaId);
}
