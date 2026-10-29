package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.Area;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AreaRepository extends JpaRepository<Area, Long> {
    Optional<Area> findByName(String name);
}
