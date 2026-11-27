package mx.edu.utch.sigsu;

import mx.edu.utch.sigsu.domain.Area;
import mx.edu.utch.sigsu.domain.AreaManager;
import mx.edu.utch.sigsu.domain.Notification;
import mx.edu.utch.sigsu.domain.RequestStatus;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.notifications.NotificationService;
import mx.edu.utch.sigsu.persistence.AreaRepository;
import mx.edu.utch.sigsu.persistence.NotificationRepository;
import mx.edu.utch.sigsu.persistence.RequestHistoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceCategoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceRequestRepository;
import mx.edu.utch.sigsu.persistence.StudentRepository;
import mx.edu.utch.sigsu.persistence.UserRepository;
import mx.edu.utch.sigsu.presentation.BadRequestException;
import mx.edu.utch.sigsu.presentation.InvalidCategoryException;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.ServiceRequestResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateStatusDTO;
import mx.edu.utch.sigsu.requests.ServiceRequestService;
import mx.edu.utch.sigsu.traceability.TraceabilityService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ServiceRequestServiceTest {

    @Mock
    private ServiceRequestRepository serviceRequestRepository;

    @Mock
    private ServiceCategoryRepository serviceCategoryRepository;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AreaRepository areaRepository;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private RequestHistoryRepository requestHistoryRepository;

    @Mock
    private TraceabilityService traceabilityService;

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private ServiceRequestService serviceRequestService;

    private Student mockStudent;
    private AreaManager mockAreaManager;
    private Area mockArea;
    private ServiceCategory activeCategory;
    private ServiceCategory inactiveCategory;

    @BeforeEach
    void setUp() {
        mockArea = Area.builder()
                .id(1L)
                .name("Student Services")
                .description("Student procedures")
                .build();

        mockStudent = new Student();
        mockStudent.setId(10L);
        mockStudent.setFullName("Jose Alejandro Garcia Alvidrez");
        mockStudent.setEmail("alex.garcia@utch.edu.mx");
        mockStudent.setStudentIdNumber("22041055");
        mockStudent.setActive(true);

        mockAreaManager = new AreaManager();
        mockAreaManager.setId(20L);
        mockAreaManager.setFullName("Dania Marquez Perez");
        mockAreaManager.setEmail("dania.marquez@utch.edu.mx");
        mockAreaManager.setEmployeeNumber("EMP-9042");
        mockAreaManager.setArea(mockArea);
        mockAreaManager.setActive(true);

        activeCategory = ServiceCategory.builder()
                .id(2L)
                .name("Official Study Certificate")
                .description("Study certificate with grades")
                .active(true)
                .responsibleArea(mockArea)
                .build();

        inactiveCategory = ServiceCategory.builder()
                .id(3L)
                .name("Legacy Archive Request")
                .description("Discontinued archive")
                .active(false)
                .responsibleArea(mockArea)
                .build();
    }

    @Test
    @DisplayName("Successfully create service request for active category")
    void testCreateRequest_Success() {
        CreateServiceRequestDTO dto = new CreateServiceRequestDTO(
                2L,
                "Requesting official study certificate with current term grades for scholarship application."
        );

        when(studentRepository.findById(10L)).thenReturn(Optional.of(mockStudent));
        when(serviceCategoryRepository.findById(2L)).thenReturn(Optional.of(activeCategory));

        ServiceRequest savedRequest = ServiceRequest.builder()
                .id(104L)
                .folio("SIGSU-8F4A2C19")
                .createdAt(LocalDateTime.now())
                .description(dto.getDescription())
                .status(RequestStatus.REGISTERED)
                .student(mockStudent)
                .serviceCategory(activeCategory)
                .area(mockArea)
                .build();

        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenReturn(savedRequest);

        Notification notification = Notification.builder()
                .deliveryStatus("SENT")
                .build();
        when(notificationService.sendRequestNotification(any(ServiceRequest.class), eq(mockStudent), eq("REQUEST_CREATED")))
                .thenReturn(notification);

        ServiceRequestResponseDTO response = serviceRequestService.createRequest(dto, 10L);

        assertNotNull(response);
        assertEquals(104L, response.getId());
        assertEquals("SIGSU-8F4A2C19", response.getFolio());
        assertEquals("22041055", response.getStudentIdNumber());
        assertEquals("Official Study Certificate", response.getCategoryName());
        assertEquals("Student Services", response.getAssignedArea());
        assertEquals(RequestStatus.REGISTERED, response.getStatus());
        assertTrue(response.getInitialTraceabilityRecorded());
        assertEquals("SENT", response.getNotificationDeliveryStatus());

        verify(traceabilityService, times(1)).recordStatusChange(
                eq(savedRequest),
                isNull(),
                eq(RequestStatus.REGISTERED),
                eq("Initial service request registered by student"),
                eq(mockStudent)
        );
        verify(notificationService, times(1)).sendRequestNotification(
                eq(savedRequest),
                eq(mockStudent),
                eq("REQUEST_CREATED")
        );
    }

    @Test
    @DisplayName("Create request fails with 400 Bad Request if category is inactive")
    void testCreateRequest_InactiveCategory_ThrowsException() {
        CreateServiceRequestDTO dto = new CreateServiceRequestDTO(
                3L,
                "Requesting archived legacy document"
        );

        when(studentRepository.findById(10L)).thenReturn(Optional.of(mockStudent));
        when(serviceCategoryRepository.findById(3L)).thenReturn(Optional.of(inactiveCategory));

        InvalidCategoryException exception = assertThrows(InvalidCategoryException.class, () ->
                serviceRequestService.createRequest(dto, 10L)
        );

        assertEquals("categoryId: Selected service category does not exist or is inactive", exception.getMessage());
        verify(serviceRequestRepository, never()).save(any());
        verify(traceabilityService, never()).recordStatusChange(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("Update request status successfully and record traceability")
    void testUpdateStatus_Success() {
        ServiceRequest existingRequest = ServiceRequest.builder()
                .id(104L)
                .folio("SIGSU-8F4A2C19")
                .createdAt(LocalDateTime.now().minusHours(1))
                .description("Study certificate")
                .status(RequestStatus.REGISTERED)
                .student(mockStudent)
                .serviceCategory(activeCategory)
                .area(mockArea)
                .build();

        UpdateStatusDTO dto = new UpdateStatusDTO(
                RequestStatus.IN_PROGRESS,
                "Academic record validated in school system; pending director signature."
        );

        when(serviceRequestRepository.findById(104L)).thenReturn(Optional.of(existingRequest));
        when(userRepository.findById(20L)).thenReturn(Optional.of(mockAreaManager));
        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Notification notification = Notification.builder()
                .deliveryStatus("SENT")
                .build();
        when(notificationService.sendRequestNotification(any(ServiceRequest.class), eq(mockStudent), eq("STATUS_CHANGED")))
                .thenReturn(notification);

        ServiceRequestResponseDTO response = serviceRequestService.updateStatus(104L, dto, 20L);

        assertEquals(RequestStatus.IN_PROGRESS, response.getStatus());
        verify(traceabilityService, times(1)).recordStatusChange(
                eq(existingRequest),
                eq(RequestStatus.REGISTERED),
                eq(RequestStatus.IN_PROGRESS),
                eq("Academic record validated in school system; pending director signature."),
                eq(mockAreaManager)
        );
    }

    @Test
    @DisplayName("Update request status to CLOSED sets closedAt timestamp")
    void testUpdateStatus_Closed_SetsClosedAt() {
        ServiceRequest existingRequest = ServiceRequest.builder()
                .id(104L)
                .folio("SIGSU-8F4A2C19")
                .createdAt(LocalDateTime.now().minusDays(1))
                .description("Study certificate")
                .status(RequestStatus.ATTENDED)
                .student(mockStudent)
                .serviceCategory(activeCategory)
                .area(mockArea)
                .build();

        UpdateStatusDTO dto = new UpdateStatusDTO(
                RequestStatus.CLOSED,
                "Document delivered and student confirmed receipt."
        );

        when(serviceRequestRepository.findById(104L)).thenReturn(Optional.of(existingRequest));
        when(userRepository.findById(20L)).thenReturn(Optional.of(mockAreaManager));
        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Notification notification = Notification.builder()
                .deliveryStatus("SENT")
                .build();
        when(notificationService.sendRequestNotification(any(ServiceRequest.class), eq(mockStudent), eq("STATUS_CHANGED")))
                .thenReturn(notification);

        serviceRequestService.updateStatus(104L, dto, 20L);

        assertNotNull(existingRequest.getClosedAt());
        assertEquals(RequestStatus.CLOSED, existingRequest.getStatus());
    }

    @Test
    @DisplayName("Invalid status transition throws BadRequestException")
    void testUpdateStatus_InvalidTransition_ThrowsBadRequest() {
        ServiceRequest closedRequest = ServiceRequest.builder()
                .id(105L)
                .folio("SIGSU-CLOSED01")
                .createdAt(LocalDateTime.now().minusDays(2))
                .description("Study certificate")
                .status(RequestStatus.CLOSED)
                .student(mockStudent)
                .serviceCategory(activeCategory)
                .area(mockArea)
                .build();

        UpdateStatusDTO dto = new UpdateStatusDTO(RequestStatus.IN_PROGRESS, "Reopening");

        when(serviceRequestRepository.findById(105L)).thenReturn(Optional.of(closedRequest));
        when(userRepository.findById(20L)).thenReturn(Optional.of(mockAreaManager));

        assertThrows(BadRequestException.class, () ->
                serviceRequestService.updateStatus(105L, dto, 20L)
        );
        verify(serviceRequestRepository, never()).save(any());
    }

    @Test
    @DisplayName("Area manager from another area cannot update request status")
    void testUpdateStatus_CrossAreaManager_ThrowsAccessDenied() {
        Area otherArea = Area.builder().id(2L).name("Finance and Scholarships").build();
        AreaManager otherManager = new AreaManager();
        otherManager.setId(21L);
        otherManager.setEmployeeNumber("EMP-9999");
        otherManager.setArea(otherArea);

        ServiceRequest existingRequest = ServiceRequest.builder()
                .id(104L)
                .folio("SIGSU-8F4A2C19")
                .createdAt(LocalDateTime.now().minusHours(1))
                .description("Study certificate")
                .status(RequestStatus.REGISTERED)
                .student(mockStudent)
                .serviceCategory(activeCategory)
                .area(mockArea)
                .build();

        UpdateStatusDTO dto = new UpdateStatusDTO(RequestStatus.IN_PROGRESS, "Trying cross-area update");

        when(serviceRequestRepository.findById(104L)).thenReturn(Optional.of(existingRequest));
        when(userRepository.findById(21L)).thenReturn(Optional.of(otherManager));

        assertThrows(AccessDeniedException.class, () ->
                serviceRequestService.updateStatus(104L, dto, 21L)
        );
        verify(serviceRequestRepository, never()).save(any());
    }

    @Test
    @DisplayName("getRequestById returns real notification status and blocks other students")
    void testGetRequestById_RealStatusAndOwnershipCheck() {
        ServiceRequest existingRequest = ServiceRequest.builder()
                .id(104L)
                .folio("SIGSU-8F4A2C19")
                .createdAt(LocalDateTime.now().minusHours(1))
                .description("Study certificate")
                .status(RequestStatus.REGISTERED)
                .student(mockStudent)
                .serviceCategory(activeCategory)
                .area(mockArea)
                .build();

        Notification latestNotification = Notification.builder()
                .deliveryStatus("PENDING_RETRY")
                .build();

        when(serviceRequestRepository.findById(104L)).thenReturn(Optional.of(existingRequest));
        when(userRepository.findById(10L)).thenReturn(Optional.of(mockStudent));
        when(requestHistoryRepository.existsByServiceRequestId(104L)).thenReturn(true);
        when(notificationRepository.findFirstByServiceRequestIdOrderByCreatedAtDescIdDesc(104L))
                .thenReturn(Optional.of(latestNotification));

        ServiceRequestResponseDTO dto = serviceRequestService.getRequestById(104L, 10L);
        assertEquals("PENDING_RETRY", dto.getNotificationDeliveryStatus());
        assertTrue(dto.getInitialTraceabilityRecorded());

        Student otherStudent = new Student();
        otherStudent.setId(99L);
        when(userRepository.findById(99L)).thenReturn(Optional.of(otherStudent));

        assertThrows(AccessDeniedException.class, () ->
                serviceRequestService.getRequestById(104L, 99L)
        );
    }

    @Test
    @DisplayName("createRequest computes changeAmount when totalAmount and paymentAmount are provided")
    void testCreateRequest_WithCashPayment_ComputesChange() {
        CreateServiceRequestDTO dto = new CreateServiceRequestDTO(
                2L,
                "Cantidad: 2 | Total carrito: $76.00 | Paga con: $100.00 | Cambio: $24.00",
                new BigDecimal("76.00"),
                new BigDecimal("100.00")
        );

        when(studentRepository.findById(10L)).thenReturn(Optional.of(mockStudent));
        when(serviceCategoryRepository.findById(2L)).thenReturn(Optional.of(activeCategory));
        when(serviceRequestRepository.save(any(ServiceRequest.class))).thenAnswer(invocation -> {
            ServiceRequest req = invocation.getArgument(0);
            req.setId(201L);
            return req;
        });
        when(notificationService.sendRequestNotification(any(ServiceRequest.class), eq(mockStudent), eq("REQUEST_CREATED")))
                .thenReturn(Notification.builder().deliveryStatus("SENT").build());

        ServiceRequestResponseDTO response = serviceRequestService.createRequest(dto, 10L);

        assertEquals(new BigDecimal("76.00"), response.getTotalAmount());
        assertEquals(new BigDecimal("100.00"), response.getPaymentAmount());
        assertEquals(new BigDecimal("24.00"), response.getChangeAmount());
    }

    @Test
    @DisplayName("createRequest rejects paymentAmount smaller than totalAmount")
    void testCreateRequest_InsufficientPayment_ThrowsBadRequest() {
        CreateServiceRequestDTO dto = new CreateServiceRequestDTO(
                2L,
                "Pago insuficiente",
                new BigDecimal("76.00"),
                new BigDecimal("50.00")
        );

        when(studentRepository.findById(10L)).thenReturn(Optional.of(mockStudent));
        when(serviceCategoryRepository.findById(2L)).thenReturn(Optional.of(activeCategory));

        assertThrows(BadRequestException.class, () ->
                serviceRequestService.createRequest(dto, 10L)
        );
        verify(serviceRequestRepository, never()).save(any());
    }
}
