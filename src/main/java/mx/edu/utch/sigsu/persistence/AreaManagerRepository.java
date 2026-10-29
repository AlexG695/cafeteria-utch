package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.AreaManager;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AreaManagerRepository extends JpaRepository<AreaManager, Long> {
    Optional<AreaManager> findByEmployeeNumber(String employeeNumber);
    Optional<AreaManager> findByEmail(String email);
}
