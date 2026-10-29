package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.ServiceRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ServiceRequestRepository extends JpaRepository<ServiceRequest, Long> {
    Optional<ServiceRequest> findByFolio(String folio);
    List<ServiceRequest> findByAreaId(Long areaId);
    List<ServiceRequest> findByStudentId(Long studentId);
}
