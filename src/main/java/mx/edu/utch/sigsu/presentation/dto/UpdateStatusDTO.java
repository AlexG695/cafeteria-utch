package mx.edu.utch.sigsu.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import mx.edu.utch.sigsu.domain.RequestStatus;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateStatusDTO {

    @NotNull(message = "New status is required")
    private RequestStatus newStatus;

    @NotBlank(message = "Comment is required")
    private String comment;
}
