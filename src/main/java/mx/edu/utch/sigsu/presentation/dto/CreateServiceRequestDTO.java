package mx.edu.utch.sigsu.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateServiceRequestDTO {

    @NotNull(message = "Selected service category does not exist or is inactive")
    private Long categoryId;

    @NotBlank(message = "Request description is required and cannot be blank")
    private String description;
}
