package mx.edu.utch.sigsu.presentation.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateServiceRequestDTO {

    private Long categoryId;

    @Valid
    private List<OrderItemRequestDTO> items;

    @NotBlank(message = "Request description is required and cannot be blank")
    private String description;

    @DecimalMin(value = "0.00", message = "Total amount must be greater than or equal to 0.00")
    private BigDecimal totalAmount;

    @DecimalMin(value = "0.00", message = "Payment amount must be greater than or equal to 0.00")
    private BigDecimal paymentAmount;

    public CreateServiceRequestDTO(Long categoryId, String description) {
        this.categoryId = categoryId;
        this.description = description;
    }

    public CreateServiceRequestDTO(Long categoryId, String description, BigDecimal totalAmount, BigDecimal paymentAmount) {
        this.categoryId = categoryId;
        this.description = description;
        this.totalAmount = totalAmount;
        this.paymentAmount = paymentAmount;
    }
}
