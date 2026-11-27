package mx.edu.utch.sigsu.requests;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import mx.edu.utch.sigsu.domain.Administrator;
import mx.edu.utch.sigsu.domain.Area;
import mx.edu.utch.sigsu.domain.AreaManager;
import mx.edu.utch.sigsu.domain.Notification;
import mx.edu.utch.sigsu.domain.RequestStatus;
import mx.edu.utch.sigsu.domain.ServiceCategory;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.ServiceRequestItem;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.domain.User;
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
import mx.edu.utch.sigsu.presentation.ResourceNotFoundException;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.OrderItemRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.OrderItemResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.ServiceRequestResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateStatusDTO;
import mx.edu.utch.sigsu.traceability.TraceabilityService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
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
    private final AreaRepository areaRepository;
    private final NotificationRepository notificationRepository;
    private final RequestHistoryRepository requestHistoryRepository;
    private final TraceabilityService traceabilityService;
    private final NotificationService notificationService;

    @Transactional
    public ServiceRequestResponseDTO createRequest(CreateServiceRequestDTO dto, Long studentId) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + studentId));

        if (!Boolean.TRUE.equals(student.getActive())) {
            throw new BadRequestException("Student account is inactive");
        }

        String folioHex = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        String folio = "SIGSU-" + folioHex;

        ServiceRequest request;
        if (dto.getItems() != null && !dto.getItems().isEmpty()) {
            request = buildMultiItemRequest(dto, student, folio);
        } else {
            request = buildSingleItemRequest(dto, student, folio);
        }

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

    private ServiceRequest buildSingleItemRequest(CreateServiceRequestDTO dto, Student student, String folio) {
        if (dto.getCategoryId() == null) {
            throw new InvalidCategoryException("categoryId: Selected service category does not exist or is inactive");
        }

        ServiceCategory category = requireActiveCategory(dto.getCategoryId());

        BigDecimal totalAmount = dto.getTotalAmount() != null
                ? dto.getTotalAmount().setScale(2, RoundingMode.HALF_UP)
                : null;
        BigDecimal paymentAmount = dto.getPaymentAmount() != null
                ? dto.getPaymentAmount().setScale(2, RoundingMode.HALF_UP)
                : null;

        if (totalAmount != null && paymentAmount != null && paymentAmount.compareTo(totalAmount) < 0) {
            throw new BadRequestException("Payment amount cannot be less than total amount");
        }

        return ServiceRequest.builder()
                .folio(folio)
                .createdAt(LocalDateTime.now())
                .description(dto.getDescription())
                .status(RequestStatus.REGISTERED)
                .totalAmount(totalAmount)
                .paymentAmount(paymentAmount)
                .student(student)
                .serviceCategory(category)
                .area(category.getResponsibleArea())
                .build();
    }

    private ServiceRequest buildMultiItemRequest(CreateServiceRequestDTO dto, Student student, String folio) {
        List<ServiceRequestItem> orderItems = new ArrayList<>();
        ServiceCategory primaryCategory = null;
        Area primaryArea = null;
        BigDecimal computedTotal = BigDecimal.ZERO;

        for (OrderItemRequestDTO itemDto : dto.getItems()) {
            ServiceCategory category = requireActiveCategory(itemDto.getCategoryId());
            int quantity = itemDto.getQuantity() != null ? itemDto.getQuantity() : 1;
            if (quantity < 1) {
                throw new BadRequestException("Quantity must be at least 1");
            }

            BigDecimal unitPrice = (category.getPrice() != null ? category.getPrice() : BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal subtotal = unitPrice.multiply(BigDecimal.valueOf(quantity)).setScale(2, RoundingMode.HALF_UP);
            computedTotal = computedTotal.add(subtotal);

            if (primaryCategory == null) {
                primaryCategory = category;
            }
            if (primaryArea == null || (category.getResponsibleArea() != null
                    && Long.valueOf(1L).equals(category.getResponsibleArea().getId()))) {
                primaryArea = category.getResponsibleArea();
            }

            String trimmedNotes = (itemDto.getNotes() != null && !itemDto.getNotes().isBlank())
                    ? itemDto.getNotes().trim()
                    : null;

            orderItems.add(ServiceRequestItem.builder()
                    .serviceCategory(category)
                    .quantity(quantity)
                    .unitPrice(unitPrice)
                    .subtotal(subtotal)
                    .notes(trimmedNotes)
                    .build());
        }

        BigDecimal totalAmount = computedTotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal paymentAmount = dto.getPaymentAmount() != null
                ? dto.getPaymentAmount().setScale(2, RoundingMode.HALF_UP)
                : totalAmount;

        if (paymentAmount.compareTo(totalAmount) < 0) {
            throw new BadRequestException("Payment amount cannot be less than total amount");
        }

        ServiceRequest request = ServiceRequest.builder()
                .folio(folio)
                .createdAt(LocalDateTime.now())
                .description(dto.getDescription())
                .status(RequestStatus.REGISTERED)
                .totalAmount(totalAmount)
                .paymentAmount(paymentAmount)
                .student(student)
                .serviceCategory(primaryCategory)
                .area(primaryArea)
                .build();

        for (ServiceRequestItem item : orderItems) {
            item.setServiceRequest(request);
            request.getItems().add(item);
        }

        return request;
    }

    private ServiceCategory requireActiveCategory(Long categoryId) {
        ServiceCategory category = serviceCategoryRepository.findById(categoryId)
                .orElseThrow(() -> new InvalidCategoryException("categoryId: Selected service category does not exist or is inactive"));

        if (!Boolean.TRUE.equals(category.getActive())) {
            throw new InvalidCategoryException("categoryId: Selected service category does not exist or is inactive");
        }
        return category;
    }

    @Transactional
    public ServiceRequestResponseDTO updateStatus(Long requestId, UpdateStatusDTO dto, Long userId) {
        ServiceRequest request = serviceRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Service request not found with id: " + requestId));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        validateOrderAreaWriteAccess(request, user);

        RequestStatus previousStatus = request.getStatus();
        if (!previousStatus.canTransitionTo(dto.getNewStatus())) {
            throw new BadRequestException("Invalid status transition from " + previousStatus + " to " + dto.getNewStatus());
        }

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
    public List<ServiceRequestResponseDTO> getRequestsByArea(Long areaId, Long requesterUserId) {
        if (!areaRepository.existsById(areaId)) {
            throw new ResourceNotFoundException("Area not found with id: " + areaId);
        }

        User user = userRepository.findById(requesterUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + requesterUserId));

        validateAreaWriteAccess(areaId, user);

        return serviceRequestRepository.findDistinctByAreaOrItemArea(areaId)
                .stream()
                .map(this::toResponseDTOFromPersisted)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ServiceRequestResponseDTO> getRequestsByStudent(Long studentId) {
        if (!studentRepository.existsById(studentId)) {
            throw new ResourceNotFoundException("Student not found with id: " + studentId);
        }

        return serviceRequestRepository.findByStudentId(studentId)
                .stream()
                .map(this::toResponseDTOFromPersisted)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ServiceRequestResponseDTO getRequestById(Long id, Long requesterUserId) {
        ServiceRequest request = serviceRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service request not found with id: " + id));

        User user = userRepository.findById(requesterUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + requesterUserId));

        validateReadAccess(request, user);

        return toResponseDTOFromPersisted(request);
    }

    private void validateAreaWriteAccess(Long areaId, User user) {
        if (user instanceof Administrator) {
            return;
        }
        if (user instanceof AreaManager manager) {
            if (manager.getArea() != null && manager.getArea().getId().equals(areaId)) {
                return;
            }
            throw new AccessDeniedException("Access denied: area manager is not assigned to this area");
        }
        throw new AccessDeniedException("Access denied: insufficient permissions");
    }

    private void validateOrderAreaWriteAccess(ServiceRequest request, User user) {
        if (user instanceof Administrator) {
            return;
        }
        if (user instanceof AreaManager manager) {
            if (managerOwnsRequestArea(manager, request)) {
                return;
            }
            throw new AccessDeniedException("Access denied: area manager is not assigned to this area");
        }
        throw new AccessDeniedException("Access denied: insufficient permissions");
    }

    private void validateReadAccess(ServiceRequest request, User user) {
        switch (user) {
            case Administrator ignored -> { }
            case Student student -> {
                if (!request.getStudent().getId().equals(student.getId())) {
                    throw new AccessDeniedException("Access denied: request belongs to another student");
                }
            }
            case AreaManager manager -> {
                if (!managerOwnsRequestArea(manager, request)) {
                    throw new AccessDeniedException("Access denied: area manager is not assigned to this area");
                }
            }
            default -> throw new AccessDeniedException("Access denied: insufficient permissions");
        }
    }

    private boolean managerOwnsRequestArea(AreaManager manager, ServiceRequest request) {
        if (manager.getArea() == null) {
            return false;
        }
        Long managerAreaId = manager.getArea().getId();
        if (request.getArea() != null && request.getArea().getId().equals(managerAreaId)) {
            return true;
        }
        return request.getItems() != null && request.getItems().stream()
                .anyMatch(item -> item.getServiceCategory() != null
                        && item.getServiceCategory().getResponsibleArea() != null
                        && item.getServiceCategory().getResponsibleArea().getId().equals(managerAreaId));
    }

    private ServiceRequestResponseDTO toResponseDTOFromPersisted(ServiceRequest request) {
        boolean initialTraceabilityRecorded = requestHistoryRepository.existsByServiceRequestId(request.getId());
        String deliveryStatus = notificationRepository
                .findFirstByServiceRequestIdOrderByCreatedAtDescIdDesc(request.getId())
                .map(Notification::getDeliveryStatus)
                .orElse("NONE");
        return toResponseDTO(request, initialTraceabilityRecorded, deliveryStatus);
    }

    private ServiceRequestResponseDTO toResponseDTO(
            ServiceRequest request,
            boolean initialTraceabilityRecorded,
            String notificationDeliveryStatus
    ) {
        BigDecimal totalAmount = request.getTotalAmount();
        BigDecimal paymentAmount = request.getPaymentAmount();
        BigDecimal changeAmount = (totalAmount != null && paymentAmount != null && paymentAmount.compareTo(totalAmount) >= 0)
                ? paymentAmount.subtract(totalAmount).setScale(2, RoundingMode.HALF_UP)
                : new BigDecimal("0.00");

        List<OrderItemResponseDTO> itemDTOs = request.getItems() != null
                ? request.getItems().stream()
                        .map(item -> OrderItemResponseDTO.builder()
                                .categoryId(item.getServiceCategory() != null ? item.getServiceCategory().getId() : null)
                                .categoryName(item.getServiceCategory() != null ? item.getServiceCategory().getName() : null)
                                .areaName(item.getServiceCategory() != null && item.getServiceCategory().getResponsibleArea() != null
                                        ? item.getServiceCategory().getResponsibleArea().getName()
                                        : null)
                                .quantity(item.getQuantity())
                                .unitPrice(item.getUnitPrice())
                                .subtotal(item.getSubtotal())
                                .notes(item.getNotes())
                                .build())
                        .collect(Collectors.toList())
                : List.of();

        String categorySummary;
        String areaSummary;
        if (!itemDTOs.isEmpty()) {
            categorySummary = itemDTOs.stream()
                    .map(i -> i.getQuantity() + "x " + i.getCategoryName())
                    .collect(Collectors.joining(", "));
            Set<String> areaNames = itemDTOs.stream()
                    .map(OrderItemResponseDTO::getAreaName)
                    .filter(name -> name != null && !name.isBlank())
                    .collect(Collectors.toCollection(LinkedHashSet::new));
            areaSummary = !areaNames.isEmpty()
                    ? String.join(", ", areaNames)
                    : (request.getArea() != null ? request.getArea().getName() : null);
        } else {
            categorySummary = request.getServiceCategory() != null ? request.getServiceCategory().getName() : null;
            areaSummary = request.getArea() != null ? request.getArea().getName() : null;
        }

        return ServiceRequestResponseDTO.builder()
                .id(request.getId())
                .folio(request.getFolio())
                .studentIdNumber(request.getStudent() != null ? request.getStudent().getStudentIdNumber() : null)
                .categoryName(categorySummary)
                .assignedArea(areaSummary)
                .description(request.getDescription())
                .status(request.getStatus())
                .totalAmount(totalAmount)
                .paymentAmount(paymentAmount)
                .changeAmount(changeAmount)
                .items(itemDTOs)
                .createdAt(request.getCreatedAt())
                .initialTraceabilityRecorded(initialTraceabilityRecorded)
                .notificationDeliveryStatus(notificationDeliveryStatus)
                .build();
    }
}
