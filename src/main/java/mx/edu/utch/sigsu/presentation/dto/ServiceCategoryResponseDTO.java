package mx.edu.utch.sigsu.presentation.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServiceCategoryResponseDTO {
    private Long id;
    private String name;
    private String description;
    private Boolean active;
    private BigDecimal price;
    private Long areaId;
    private String responsibleAreaName;
    private String imageUrl;
}
