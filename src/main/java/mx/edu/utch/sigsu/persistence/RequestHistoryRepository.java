package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.RequestHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RequestHistoryRepository extends JpaRepository<RequestHistory, Long> {
    List<RequestHistory> findByServiceRequestIdOrderByChangedAtAsc(Long requestId);
    boolean existsByServiceRequestId(Long requestId);
}
