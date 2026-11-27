package mx.edu.utch.sigsu.presentation.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateServiceCategoryDTO {

    @NotBlank(message = "Category name is required")
    private String name;

    private String description;

    @NotNull(message = "Responsible area ID is required")
    private Long areaId;

    private Boolean active = true;

    @NotNull(message = "Price is required")
    @DecimalMin(value = "0.00", message = "Price must be greater than or equal to 0.00")
    private BigDecimal price;

    private String imageUrl;

    public CreateServiceCategoryDTO(String name, String description, Long areaId, Boolean active, BigDecimal price) {
        this.name = name;
        this.description = description;
        this.areaId = areaId;
        this.active = active;
        this.price = price;
    }
}
