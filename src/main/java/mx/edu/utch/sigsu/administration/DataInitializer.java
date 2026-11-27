package mx.edu.utch.sigsu.administration;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import mx.edu.utch.sigsu.domain.Administrator;
import mx.edu.utch.sigsu.domain.Area;
import mx.edu.utch.sigsu.domain.AreaManager;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.persistence.AdministratorRepository;
import mx.edu.utch.sigsu.persistence.AreaManagerRepository;
import mx.edu.utch.sigsu.persistence.AreaRepository;
import mx.edu.utch.sigsu.persistence.NotificationRepository;
import mx.edu.utch.sigsu.persistence.ServiceCategoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceRequestRepository;
import mx.edu.utch.sigsu.persistence.StudentRepository;
import mx.edu.utch.sigsu.persistence.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private static final Set<String> LEGACY_CATEGORY_NAMES = Set.of(
            "enrollment verification",
            "official study certificate",
            "legacy archive request"
    );

    private final AreaRepository areaRepository;
    private final ServiceCategoryRepository serviceCategoryRepository;
    private final ServiceRequestRepository serviceRequestRepository;
    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final AreaManagerRepository areaManagerRepository;
    private final AdministratorRepository administratorRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Starting idempotent database reconciliation for Cafeteria UTCH (SIGSU)...");

        // 1. Ensure Areas (rename legacy academic areas if present)
        Area barraCaliente = resolveOrUpdateArea(
                "Barra Caliente",
                "Student Services",
                1L,
                "Antojitos, burritos, quesadillas y platillos al momento"
        );

        Area bebidasSnacks = resolveOrUpdateArea(
                "Bebidas y Snacks",
                "Finance and Scholarships",
                2L,
                "Refrescos, aguas frescas, café y botanas"
        );

        // 2. Remove legacy academic categories (and any attached dev requests/notifications)
        cleanupLegacyCategories();

        // 3. Seed missing cafeteria products or backfill missing prices (idempotent by name)
        List<ServiceCategory> cafeteriaProducts = List.of(
                ServiceCategory.builder()
                        .name("Burrito de deshebrada")
                        .description("Tortilla de harina recién hecha con carne deshebrada en salsa roja")
                        .active(true)
                        .price(new BigDecimal("38.00"))
                        .responsibleArea(barraCaliente)
                        .build(),
                ServiceCategory.builder()
                        .name("Burrito de frijoles con queso")
                        .description("Frijoles refritos con queso asadero fundido")
                        .active(true)
                        .price(new BigDecimal("28.00"))
                        .responsibleArea(barraCaliente)
                        .build(),
                ServiceCategory.builder()
                        .name("Quesadilla de queso asadero")
                        .description("Tortilla grande de harina o maíz a la plancha con salsa aparte")
                        .active(true)
                        .price(new BigDecimal("35.00"))
                        .responsibleArea(barraCaliente)
                        .build(),
                ServiceCategory.builder()
                        .name("Torta de jamón con queso")
                        .description("Telera dorada con jamón, queso amarillo, aguacate y jalapeño")
                        .active(true)
                        .price(new BigDecimal("45.00"))
                        .responsibleArea(barraCaliente)
                        .build(),
                ServiceCategory.builder()
                        .name("Chilaquiles verdes con pollo")
                        .description("Totopos bañados en salsa verde con crema, queso y pollo deshebrado")
                        .active(true)
                        .price(new BigDecimal("55.00"))
                        .responsibleArea(barraCaliente)
                        .build(),
                ServiceCategory.builder()
                        .name("Refresco 600 ml")
                        .description("Coca-Cola, Sprite o Fresca bien fríos")
                        .active(true)
                        .price(new BigDecimal("22.00"))
                        .responsibleArea(bebidasSnacks)
                        .build(),
                ServiceCategory.builder()
                        .name("Agua fresca de horchata (500 ml)")
                        .description("Preparada del día con hielo")
                        .active(true)
                        .price(new BigDecimal("20.00"))
                        .responsibleArea(bebidasSnacks)
                        .build(),
                ServiceCategory.builder()
                        .name("Café americano (12 oz)")
                        .description("Café de grano recién colado")
                        .active(true)
                        .price(new BigDecimal("25.00"))
                        .responsibleArea(bebidasSnacks)
                        .build(),
                ServiceCategory.builder()
                        .name("Papitas preparadas")
                        .description("Papas fritas con limón, sal y salsa Valentina")
                        .active(true)
                        .price(new BigDecimal("25.00"))
                        .responsibleArea(bebidasSnacks)
                        .build(),
                ServiceCategory.builder()
                        .name("Galletas de chispas de chocolate")
                        .description("Paquete individual recién horneado")
                        .active(true)
                        .price(new BigDecimal("18.00"))
                        .responsibleArea(bebidasSnacks)
                        .build()
        );

        int insertedCount = 0;
        int priceUpdatedCount = 0;
        for (ServiceCategory product : cafeteriaProducts) {
            var existingOpt = serviceCategoryRepository.findByNameIgnoreCase(product.getName());
            if (existingOpt.isEmpty()) {
                serviceCategoryRepository.save(product);
                insertedCount++;
            } else {
                ServiceCategory existing = existingOpt.get();
                if (existing.getPrice() == null || existing.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
                    existing.setPrice(product.getPrice());
                    serviceCategoryRepository.save(existing);
                    priceUpdatedCount++;
                }
            }
        }

        // 4. Ensure default users
        ensureDefaultUsers(barraCaliente);

        log.info(
                "Cafeteria UTCH database reconciliation completed. Inserted {} missing products, backfilled {} prices.",
                insertedCount,
                priceUpdatedCount
        );
    }

    private Area resolveOrUpdateArea(String targetName, String legacyName, Long fallbackId, String description) {
        Area area = areaRepository.findByName(targetName)
                .or(() -> areaRepository.findByName(legacyName))
                .or(() -> areaRepository.findById(fallbackId))
                .orElseGet(Area::new);

        area.setName(targetName);
        area.setDescription(description);
        return areaRepository.save(area);
    }

    private void cleanupLegacyCategories() {
        List<ServiceCategory> legacyCategories = serviceCategoryRepository.findAll().stream()
                .filter(cat -> cat.getName() != null
                        && LEGACY_CATEGORY_NAMES.contains(cat.getName().trim().toLowerCase()))
                .toList();

        if (legacyCategories.isEmpty()) {
            return;
        }

        for (ServiceCategory legacyCategory : legacyCategories) {
            List<ServiceRequest> attachedRequests = serviceRequestRepository.findByServiceCategoryId(legacyCategory.getId());
            for (ServiceRequest req : attachedRequests) {
                notificationRepository.deleteAll(notificationRepository.findByServiceRequestId(req.getId()));
                serviceRequestRepository.delete(req);
            }
            serviceRequestRepository.flush();
            serviceCategoryRepository.delete(legacyCategory);
            log.info("Removed legacy academic category '{}' (id={}).", legacyCategory.getName(), legacyCategory.getId());
        }
    }

    private void ensureDefaultUsers(Area barraCaliente) {
        String encodedPassword = passwordEncoder.encode("Sigsu2026*");

        if (!userRepository.existsByEmail("alex.garcia@utch.edu.mx")) {
            Student student = new Student();
            student.setFullName("Jose Alejandro Garcia Alvidrez");
            student.setEmail("alex.garcia@utch.edu.mx");
            student.setPasswordHash(encodedPassword);
            student.setActive(true);
            student.setStudentIdNumber("22041055");
            studentRepository.save(student);
        }

        areaManagerRepository.findByEmail("dania.marquez@utch.edu.mx").ifPresentOrElse(
                manager -> {
                    if (manager.getArea() == null || !manager.getArea().getId().equals(barraCaliente.getId())) {
                        manager.setArea(barraCaliente);
                        areaManagerRepository.save(manager);
                    }
                },
                () -> {
                    if (!userRepository.existsByEmail("dania.marquez@utch.edu.mx")) {
                        AreaManager areaManager = new AreaManager();
                        areaManager.setFullName("Dania Marquez Perez");
                        areaManager.setEmail("dania.marquez@utch.edu.mx");
                        areaManager.setPasswordHash(encodedPassword);
                        areaManager.setActive(true);
                        areaManager.setEmployeeNumber("EMP-9042");
                        areaManager.setArea(barraCaliente);
                        areaManagerRepository.save(areaManager);
                    }
                }
        );

        if (!userRepository.existsByEmail("alan.ramos@utch.edu.mx")) {
            Administrator admin = new Administrator();
            admin.setFullName("Alan Adrian Ramos Ortega");
            admin.setEmail("alan.ramos@utch.edu.mx");
            admin.setPasswordHash(encodedPassword);
            admin.setActive(true);
            administratorRepository.save(admin);
        }
    }
}
