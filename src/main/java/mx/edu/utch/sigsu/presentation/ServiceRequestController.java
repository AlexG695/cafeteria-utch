package mx.edu.utch.sigsu.presentation;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.RequestHistoryResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.ServiceRequestResponseDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateStatusDTO;
import mx.edu.utch.sigsu.requests.ServiceRequestService;
import mx.edu.utch.sigsu.security.UserPrincipal;
import mx.edu.utch.sigsu.traceability.TraceabilityService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/requests")
@RequiredArgsConstructor
public class ServiceRequestController {

    private final ServiceRequestService serviceRequestService;
    private final TraceabilityService traceabilityService;

    @PostMapping
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<ServiceRequestResponseDTO> createRequest(
            @Valid @RequestBody CreateServiceRequestDTO dto,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ServiceRequestResponseDTO response = serviceRequestService.createRequest(dto, principal.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('AREA_MANAGER', 'ADMIN')")
    public ResponseEntity<ServiceRequestResponseDTO> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStatusDTO dto,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ServiceRequestResponseDTO response = serviceRequestService.updateStatus(id, dto, principal.getId());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<ServiceRequestResponseDTO>> getMyRequests(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<ServiceRequestResponseDTO> requests = serviceRequestService.getRequestsByStudent(principal.getId());
        return ResponseEntity.ok(requests);
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<List<RequestHistoryResponseDTO>> getRequestHistory(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<RequestHistoryResponseDTO> history = traceabilityService.getHistoryByRequestId(id, principal.getId());
        return ResponseEntity.ok(history);
    }

    @GetMapping("/area/{areaId}")
    @PreAuthorize("hasAnyRole('AREA_MANAGER', 'ADMIN')")
    public ResponseEntity<List<ServiceRequestResponseDTO>> getRequestsByArea(
            @PathVariable Long areaId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<ServiceRequestResponseDTO> requests = serviceRequestService.getRequestsByArea(areaId, principal.getId());
        return ResponseEntity.ok(requests);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ServiceRequestResponseDTO> getRequestById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ServiceRequestResponseDTO request = serviceRequestService.getRequestById(id, principal.getId());
        return ResponseEntity.ok(request);
    }
}
