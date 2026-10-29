package mx.edu.utch.sigsu.traceability;

import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.domain.RequestHistory;
import mx.edu.utch.sigsu.domain.RequestStatus;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.User;
import mx.edu.utch.sigsu.persistence.RequestHistoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceRequestRepository;
import mx.edu.utch.sigsu.presentation.ResourceNotFoundException;
import mx.edu.utch.sigsu.presentation.dto.RequestHistoryResponseDTO;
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
    public List<RequestHistoryResponseDTO> getHistoryByRequestId(Long requestId) {
        if (!serviceRequestRepository.existsById(requestId)) {
            throw new ResourceNotFoundException("Service request not found with id: " + requestId);
        }

        return historyRepository.findByServiceRequestIdOrderByChangedAtAsc(requestId)
                .stream()
                .map(this::toResponseDTO)
                .collect(Collectors.toList());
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
