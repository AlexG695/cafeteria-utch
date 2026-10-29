package mx.edu.utch.sigsu;

import mx.edu.utch.sigsu.domain.RequestHistory;
import mx.edu.utch.sigsu.domain.RequestStatus;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.persistence.RequestHistoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceRequestRepository;
import mx.edu.utch.sigsu.presentation.dto.RequestHistoryResponseDTO;
import mx.edu.utch.sigsu.traceability.TraceabilityService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TraceabilityServiceTest {

    @Mock
    private RequestHistoryRepository historyRepository;

    @Mock
    private ServiceRequestRepository serviceRequestRepository;

    @InjectMocks
    private TraceabilityService traceabilityService;

    @Test
    @DisplayName("Format performedBy correctly as 'FullName (ROLE_NAME)'")
    void testGetHistoryByRequestId_FormatsPerformerCorrectly() {
        Student student = new Student();
        student.setId(1L);
        student.setFullName("Jose Alejandro Garcia Alvidrez");
        student.setEmail("alex.garcia@utch.edu.mx");
        student.setStudentIdNumber("22041055");

        ServiceRequest request = ServiceRequest.builder()
                .id(100L)
                .folio("SIGSU-8F4A2C19")
                .build();

        RequestHistory history = RequestHistory.builder()
                .id(201L)
                .serviceRequest(request)
                .changedAt(LocalDateTime.of(2026, 10, 28, 18, 42, 10))
                .previousStatus(null)
                .newStatus(RequestStatus.REGISTERED)
                .comment("Initial service request registered by student")
                .performedBy(student)
                .build();

        when(serviceRequestRepository.existsById(100L)).thenReturn(true);
        when(historyRepository.findByServiceRequestIdOrderByChangedAtAsc(100L))
                .thenReturn(List.of(history));

        List<RequestHistoryResponseDTO> result = traceabilityService.getHistoryByRequestId(100L);

        assertEquals(1, result.size());
        RequestHistoryResponseDTO dto = result.get(0);
        assertEquals(201L, dto.getId());
        assertEquals("REGISTERED", dto.getNewStatus().name());
        assertNull(dto.getPreviousStatus());
        assertEquals("Initial service request registered by student", dto.getComment());
        assertEquals("Jose Alejandro Garcia Alvidrez (ROLE_STUDENT)", dto.getPerformedBy());
    }
}
