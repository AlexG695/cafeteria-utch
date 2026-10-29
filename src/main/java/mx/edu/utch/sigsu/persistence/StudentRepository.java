package mx.edu.utch.sigsu.persistence;

import mx.edu.utch.sigsu.domain.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {
    Optional<Student> findByStudentIdNumber(String studentIdNumber);
    Optional<Student> findByEmail(String email);
}
