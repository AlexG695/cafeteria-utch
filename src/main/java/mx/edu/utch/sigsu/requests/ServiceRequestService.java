package mx.edu.utch.sigsu.requests;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import mx.edu.utch.sigsu.domain.Notification;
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
import mx.edu.utch.sigsu.presentation.BadRequestException;
import mx.edu.utch.sigsu.presentation.InvalidCategoryException;
import mx.edu.utch.sigsu.presentation.ResourceNotFoundException;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.ServiceRequestResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateStatusDTO;
import mx.edu.utch.sigsu.traceability.TraceabilityService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ServiceRequestService {

    private final ServiceRequestRepository serviceRequestRepository;
    private final ServiceCategoryRepository serviceCategoryRepository;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final TraceabilityService traceabilityService;
    private final NotificationService notificationService;

    @Transactional
    public ServiceRequestResponseDTO createRequest(CreateServiceRequestDTO dto, Long studentId) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + studentId));

        if (!Boolean.TRUE.equals(student.getActive())) {
            throw new BadRequestException("Student account is inactive");
        }

        ServiceCategory category = serviceCategoryRepository.findById(dto.getCategoryId())
                .orElseThrow(() -> new InvalidCategoryException("categoryId: Selected service category does not exist or is inactive"));

        if (!Boolean.TRUE.equals(category.getActive())) {
            throw new InvalidCategoryException("categoryId: Selected service category does not exist or is inactive");
        }

        String folioHex = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        String folio = "SIGSU-" + folioHex;

        ServiceRequest request = ServiceRequest.builder()
                .folio(folio)
                .createdAt(LocalDateTime.now())
                .description(dto.getDescription())
                .status(RequestStatus.REGISTERED)
                .student(student)
                .serviceCategory(category)
                .area(category.getResponsibleArea())
                .build();

        ServiceRequest savedRequest = serviceRequestRepository.save(request);

        traceabilityService.recordStatusChange(
                savedRequest,
                null,
                RequestStatus.REGISTERED,
                "Initial service request registered by student",
                student
        );

        Notification notification = notificationService.sendRequestNotification(savedRequest, student, "REQUEST_CREATED");

        return toResponseDTO(savedRequest, true, notification.getDeliveryStatus());
    }

    @Transactional
    public ServiceRequestResponseDTO updateStatus(Long requestId, UpdateStatusDTO dto, Long userId) {
        ServiceRequest request = serviceRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Service request not found with id: " + requestId));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        RequestStatus previousStatus = request.getStatus();
        request.setStatus(dto.getNewStatus());

        if (dto.getNewStatus() == RequestStatus.CLOSED) {
            request.setClosedAt(LocalDateTime.now());
        }

        ServiceRequest updatedRequest = serviceRequestRepository.save(request);

        traceabilityService.recordStatusChange(
                updatedRequest,
                previousStatus,
                dto.getNewStatus(),
                dto.getComment(),
                user
        );

        Notification notification = notificationService.sendRequestNotification(
                updatedRequest,
                updatedRequest.getStudent(),
                "STATUS_CHANGED"
        );

        return toResponseDTO(updatedRequest, true, notification.getDeliveryStatus());
    }

    @Transactional(readOnly = true)
    public List<ServiceRequestResponseDTO> getRequestsByArea(Long areaId) {
        return serviceRequestRepository.findByAreaId(areaId)
                .stream()
                .map(req -> toResponseDTO(req, true, "SENT"))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ServiceRequestResponseDTO getRequestById(Long id) {
        ServiceRequest request = serviceRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service request not found with id: " + id));
        return toResponseDTO(request, true, "SENT");
    }

    private ServiceRequestResponseDTO toResponseDTO(
            ServiceRequest request,
            boolean initialTraceabilityRecorded,
            String notificationDeliveryStatus
    ) {
        return ServiceRequestResponseDTO.builder()
                .id(request.getId())
                .folio(request.getFolio())
                .studentIdNumber(request.getStudent() != null ? request.getStudent().getStudentIdNumber() : null)
                .categoryName(request.getServiceCategory() != null ? request.getServiceCategory().getName() : null)
                .assignedArea(request.getArea() != null ? request.getArea().getName() : null)
                .status(request.getStatus())
                .createdAt(request.getCreatedAt())
                .initialTraceabilityRecorded(initialTraceabilityRecorded)
                .notificationDeliveryStatus(notificationDeliveryStatus)
                .build();
    }
}
