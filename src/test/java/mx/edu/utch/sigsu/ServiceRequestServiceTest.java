package mx.edu.utch.sigsu;

import mx.edu.utch.sigsu.domain.Area;
import mx.edu.utch.sigsu.domain.Notification;
import mx.edu.utch.sigsu.domain.RequestHistory;
import mx.edu.utch.sigsu.domain.RequestStatus;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.domain.User;
import mx.edu.utch.sigsu.notifications.NotificationService;
import mx.edu.utch.sigsu.persistence.ServiceCategoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceRequestRepository;
import mx.edu.utch.sigsu.persistence.StudentRepository;
import mx.edu.utch.sigsu.persistence.UserRepository;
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
    private TraceabilityService traceabilityService;

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private ServiceRequestService serviceRequestService;

    private Student mockStudent;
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
        when(userRepository.findById(20L)).thenReturn(Optional.of(mockStudent));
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
                eq(mockStudent)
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
        when(userRepository.findById(20L)).thenReturn(Optional.of(mockStudent));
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
}
