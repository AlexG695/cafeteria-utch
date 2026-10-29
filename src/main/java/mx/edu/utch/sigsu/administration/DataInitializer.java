package mx.edu.utch.sigsu.administration;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import mx.edu.utch.sigsu.domain.Administrator;
import mx.edu.utch.sigsu.domain.Area;
import mx.edu.utch.sigsu.domain.AreaManager;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.persistence.AdministratorRepository;
import mx.edu.utch.sigsu.persistence.AreaManagerRepository;
import mx.edu.utch.sigsu.persistence.AreaRepository;
import mx.edu.utch.sigsu.persistence.ServiceCategoryRepository;
import mx.edu.utch.sigsu.persistence.StudentRepository;
import mx.edu.utch.sigsu.persistence.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final AreaRepository areaRepository;
    private final ServiceCategoryRepository serviceCategoryRepository;
    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final AreaManagerRepository areaManagerRepository;
    private final AdministratorRepository administratorRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0 || areaRepository.count() > 0) {
            log.info("Database already contains records. Skipping automatic data initialization.");
            return;
        }

        log.info("Starting automatic database seeding for SIGSU...");

        // 1. Areas
        Area studentServices = Area.builder()
                .name("Student Services")
                .description("Academic registry, certificates, student procedures and records")
                .build();
        studentServices = areaRepository.save(studentServices);

        Area financeScholarships = Area.builder()
                .name("Finance and Scholarships")
                .description("Financial administration, tuition, and student scholarships")
                .build();
        areaRepository.save(financeScholarships);

        // 2. Service Categories
        ServiceCategory cat1 = ServiceCategory.builder()
                .name("Enrollment Verification")
                .description("Official document verifying active enrollment in current academic term")
                .active(true)
                .responsibleArea(studentServices)
                .build();
        serviceCategoryRepository.save(cat1);

        ServiceCategory cat2 = ServiceCategory.builder()
                .name("Official Study Certificate")
                .description("Certified academic transcripts and study certificates for scholarship and transfer purposes")
                .active(true)
                .responsibleArea(studentServices)
                .build();
        serviceCategoryRepository.save(cat2);

        ServiceCategory cat3 = ServiceCategory.builder()
                .name("Legacy Archive Request")
                .description("Historical records and legacy archive retrieval (currently discontinued)")
                .active(false)
                .responsibleArea(studentServices)
                .build();
        serviceCategoryRepository.save(cat3);

        // 3. Default Users
        String encodedPassword = passwordEncoder.encode("Sigsu2026*");

        // Student
        Student student = new Student();
        student.setFullName("Jose Alejandro Garcia Alvidrez");
        student.setEmail("alex.garcia@utch.edu.mx");
        student.setPasswordHash(encodedPassword);
        student.setActive(true);
        student.setStudentIdNumber("22041055");
        studentRepository.save(student);

        // Area Manager
        AreaManager areaManager = new AreaManager();
        areaManager.setFullName("Dania Marquez Perez");
        areaManager.setEmail("dania.marquez@utch.edu.mx");
        areaManager.setPasswordHash(encodedPassword);
        areaManager.setActive(true);
        areaManager.setEmployeeNumber("EMP-9042");
        areaManager.setArea(studentServices);
        areaManagerRepository.save(areaManager);

        // Administrator
        Administrator admin = new Administrator();
        admin.setFullName("Alan Adrian Ramos Ortega");
        admin.setEmail("alan.ramos@utch.edu.mx");
        admin.setPasswordHash(encodedPassword);
        admin.setActive(true);
        administratorRepository.save(admin);

        log.info("SIGSU database seeding completed successfully. Users, areas, and categories created.");
    }
}
