package mx.edu.utch.sigsu;

import mx.edu.utch.sigsu.domain.RequestHistory;
import mx.edu.utch.sigsu.domain.RequestStatus;
import mx.edu.utch.sigsu.domain.ServiceRequest;
import mx.edu.utch.sigsu.domain.Student;
import mx.edu.utch.sigsu.persistence.RequestHistoryRepository;
import mx.edu.utch.sigsu.persistence.ServiceRequestRepository;
import mx.edu.utch.sigsu.persistence.UserRepository;
import mx.edu.utch.sigsu.presentation.dto.RequestHistoryResponseDTO;
import mx.edu.utch.sigsu.traceability.TraceabilityService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TraceabilityServiceTest {

    @Mock
    private RequestHistoryRepository historyRepository;

    @Mock
    private ServiceRequestRepository serviceRequestRepository;

    @Mock
    private UserRepository userRepository;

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
                .student(student)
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

        when(serviceRequestRepository.findById(100L)).thenReturn(Optional.of(request));
        when(userRepository.findById(1L)).thenReturn(Optional.of(student));
        when(historyRepository.findByServiceRequestIdOrderByChangedAtAsc(100L))
                .thenReturn(List.of(history));

        List<RequestHistoryResponseDTO> result = traceabilityService.getHistoryByRequestId(100L, 1L);

        assertEquals(1, result.size());
        RequestHistoryResponseDTO dto = result.get(0);
        assertEquals(201L, dto.getId());
        assertEquals("REGISTERED", dto.getNewStatus().name());
        assertNull(dto.getPreviousStatus());
        assertEquals("Initial service request registered by student", dto.getComment());
        assertEquals("Jose Alejandro Garcia Alvidrez (ROLE_STUDENT)", dto.getPerformedBy());
    }

    @Test
    @DisplayName("Other student cannot view history of someone else's request")
    void testGetHistoryByRequestId_OtherStudent_ThrowsAccessDenied() {
        Student owner = new Student();
        owner.setId(1L);

        Student otherStudent = new Student();
        otherStudent.setId(99L);

        ServiceRequest request = ServiceRequest.builder()
                .id(100L)
                .folio("SIGSU-8F4A2C19")
                .student(owner)
                .build();

        when(serviceRequestRepository.findById(100L)).thenReturn(Optional.of(request));
        when(userRepository.findById(99L)).thenReturn(Optional.of(otherStudent));

        assertThrows(AccessDeniedException.class, () ->
                traceabilityService.getHistoryByRequestId(100L, 99L)
        );
    }
}
