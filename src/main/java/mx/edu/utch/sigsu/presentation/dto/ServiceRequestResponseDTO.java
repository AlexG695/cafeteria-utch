package mx.edu.utch.sigsu.presentation.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import mx.edu.utch.sigsu.domain.RequestStatus;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServiceRequestResponseDTO {

    private Long id;
    private String folio;
    private String studentIdNumber;
    private String categoryName;
    private String assignedArea;
    private RequestStatus status;

    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    private LocalDateTime createdAt;

    private Boolean initialTraceabilityRecorded;
    private String notificationDeliveryStatus;
}
