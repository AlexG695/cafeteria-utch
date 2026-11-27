package mx.edu.utch.sigsu.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateAreaDTO {

    @NotBlank(message = "Area name is required")
    private String name;

    private String description;
}
