package mx.edu.utch.sigsu.presentation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServiceCategoryResponseDTO {
    private Long id;
    private String name;
    private String description;
    private Boolean active;
    private String responsibleAreaName;
}
