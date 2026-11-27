package mx.edu.utch.sigsu.traceability;

import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.domain.Administrator;
import mx.edu.utch.sigsu.domain.AreaManager;
import mx.edu.utch.sigsu.domain.RequestHistory;
import mx.edu.utch.sigsu.domain.RequestStatus;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.domain.User;
import mx.edu.utch.sigsu.persistence.RequestHistoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceRequestRepository;
import mx.edu.utch.sigsu.persistence.UserRepository;
import mx.edu.utch.sigsu.presentation.ResourceNotFoundException;
import mx.edu.utch.sigsu.presentation.dto.RequestHistoryResponseDTO;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TraceabilityService {

    private final RequestHistoryRepository historyRepository;
    private final ServiceRequestRepository serviceRequestRepository;
    private final UserRepository userRepository;

    @Transactional
    public RequestHistory recordStatusChange(
            ServiceRequest request,
            RequestStatus previousStatus,
            RequestStatus newStatus,
            String comment,
            User performedBy
    ) {
        RequestHistory history = RequestHistory.builder()
                .serviceRequest(request)
                .previousStatus(previousStatus)
                .newStatus(newStatus)
                .comment(comment)
                .performedBy(performedBy)
                .changedAt(LocalDateTime.now())
                .build();

        return historyRepository.save(history);
    }

    @Transactional(readOnly = true)
    public List<RequestHistoryResponseDTO> getHistoryByRequestId(Long requestId, Long requesterUserId) {
        ServiceRequest request = serviceRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Service request not found with id: " + requestId));

        User user = userRepository.findById(requesterUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + requesterUserId));

        validateReadAccess(request, user);

        return historyRepository.findByServiceRequestIdOrderByChangedAtAsc(requestId)
                .stream()
                .map(this::toResponseDTO)
                .collect(Collectors.toList());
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
                if (manager.getArea() == null) {
                    throw new AccessDeniedException("Access denied: area manager is not assigned to this area");
                }
                Long managerAreaId = manager.getArea().getId();
                boolean ownsPrimaryArea = request.getArea() != null && request.getArea().getId().equals(managerAreaId);
                boolean ownsItemArea = request.getItems() != null && request.getItems().stream()
                        .anyMatch(item -> item.getServiceCategory() != null
                                && item.getServiceCategory().getResponsibleArea() != null
                                && item.getServiceCategory().getResponsibleArea().getId().equals(managerAreaId));
                if (!ownsPrimaryArea && !ownsItemArea) {
                    throw new AccessDeniedException("Access denied: area manager is not assigned to this area");
                }
            }
            default -> throw new AccessDeniedException("Access denied: insufficient permissions");
        }
    }

    private RequestHistoryResponseDTO toResponseDTO(RequestHistory history) {
        String performerRepresentation = history.getPerformedBy() != null
                ? history.getPerformedBy().getFullName() + " (" + history.getPerformedBy().getRoleName() + ")"
                : "System";

        return RequestHistoryResponseDTO.builder()
                .id(history.getId())
                .changedAt(history.getChangedAt())
                .previousStatus(history.getPreviousStatus())
                .newStatus(history.getNewStatus())
                .comment(history.getComment())
                .performedBy(performerRepresentation)
                .build();
    }
}
