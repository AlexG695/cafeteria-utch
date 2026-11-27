package mx.edu.utch.sigsu;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import mx.edu.utch.sigsu.presentation.dto.CreateAreaDTO;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceCategoryDTO;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.LoginRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.OrderItemRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateServiceCategoryDTO;
import mx.edu.utch.sigsu.presentation.dto.UpdateStatusDTO;
import mx.edu.utch.sigsu.domain.RequestStatus;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;

@SpringBootTest
@AutoConfigureMockMvc
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class SigsuIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private static String studentToken;
    private static String areaManagerToken;
    private static String adminToken;
    private static Long createdRequestId;

    @Test
    @Order(1)
    @DisplayName("Scenario 1: Student and Area Manager Login (POST /api/auth/login)")
    void test1_Login() throws Exception {
        // 1. Student Login
        LoginRequestDTO studentLogin = new LoginRequestDTO("alex.garcia@utch.edu.mx", "Sigsu2026*");

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(studentLogin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.email").value("alex.garcia@utch.edu.mx"))
                .andExpect(jsonPath("$.fullName").value("Jose Alejandro Garcia Alvidrez"))
                .andExpect(jsonPath("$.role").value("ROLE_STUDENT"))
                .andExpect(jsonPath("$.userId").isNumber())
                .andReturn();

        JsonNode jsonNode = objectMapper.readTree(result.getResponse().getContentAsString());
        studentToken = jsonNode.get("token").asText();

        // 2. Area Manager Login
        LoginRequestDTO managerLogin = new LoginRequestDTO("dania.marquez@utch.edu.mx", "Sigsu2026*");

        MvcResult managerResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(managerLogin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.email").value("dania.marquez@utch.edu.mx"))
                .andExpect(jsonPath("$.fullName").value("Dania Marquez Perez"))
                .andExpect(jsonPath("$.role").value("ROLE_AREA_MANAGER"))
                .andReturn();

        JsonNode managerNode = objectMapper.readTree(managerResult.getResponse().getContentAsString());
        areaManagerToken = managerNode.get("token").asText();
    }

    @Test
    @Order(2)
    @DisplayName("Scenario 2: Get Catalog of Active Categories (GET /api/catalog/categories)")
    void test2_GetCatalogCategories() throws Exception {
        mockMvc.perform(get("/api/catalog/categories")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(10)))
                .andExpect(jsonPath("$[0].name").value("Burrito de deshebrada"))
                .andExpect(jsonPath("$[0].active").value(true))
                .andExpect(jsonPath("$[0].price").value(38.0))
                .andExpect(jsonPath("$[0].areaId").value(1))
                .andExpect(jsonPath("$[0].responsibleAreaName").value("Barra Caliente"))
                .andExpect(jsonPath("$[5].name").value("Refresco 600 ml"))
                .andExpect(jsonPath("$[5].price").value(22.0))
                .andExpect(jsonPath("$[5].areaId").value(2))
                .andExpect(jsonPath("$[5].responsibleAreaName").value("Bebidas y Snacks"))
                .andExpect(jsonPath("$[5].active").value(true));
    }

    @Test
    @Order(3)
    @DisplayName("Scenario 3: Create Service Request (POST /api/requests) - 201 Created")
    void test3_CreateServiceRequest_Success() throws Exception {
        CreateServiceRequestDTO requestDTO = new CreateServiceRequestDTO(
                1L,
                "Cantidad: 2 | Total carrito: $76.00 | Paga con: $100.00 | Cambio: $24.00",
                new BigDecimal("76.00"),
                new BigDecimal("100.00")
        );

        MvcResult result = mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(requestDTO)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.folio", startsWith("SIGSU-")))
                .andExpect(jsonPath("$.studentIdNumber").value("22041055"))
                .andExpect(jsonPath("$.categoryName").value("Burrito de deshebrada"))
                .andExpect(jsonPath("$.assignedArea").value("Barra Caliente"))
                .andExpect(jsonPath("$.status").value("REGISTERED"))
                .andExpect(jsonPath("$.totalAmount").value(76.0))
                .andExpect(jsonPath("$.paymentAmount").value(100.0))
                .andExpect(jsonPath("$.changeAmount").value(24.0))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.initialTraceabilityRecorded").value(true))
                .andExpect(jsonPath("$.notificationDeliveryStatus").value("SENT"))
                .andReturn();

        JsonNode node = objectMapper.readTree(result.getResponse().getContentAsString());
        createdRequestId = node.get("id").asLong();
    }

    @Test
    @Order(4)
    @DisplayName("Scenario 4: Rejection 400 Bad Request on Missing Category, Blank Description & Insufficient Payment")
    void test4_CreateServiceRequest_Rejection() throws Exception {
        // A) Non-existent category (ID 999)
        CreateServiceRequestDTO missingCategoryDTO = new CreateServiceRequestDTO(
                999L,
                "Pedido con categoria inexistente"
        );

        mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingCategoryDTO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request - Validation Error"))
                .andExpect(jsonPath("$.messages", hasItem("categoryId: Selected service category does not exist or is inactive")));

        // B) Blank description validation error
        CreateServiceRequestDTO blankDescDTO = new CreateServiceRequestDTO(1L, "   ");

        mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(blankDescDTO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request - Validation Error"))
                .andExpect(jsonPath("$.messages", hasItem("description: Request description is required and cannot be blank")));

        // C) Payment smaller than total
        CreateServiceRequestDTO insufficientPaymentDTO = new CreateServiceRequestDTO(
                1L,
                "Cantidad: 2",
                new BigDecimal("76.00"),
                new BigDecimal("50.00")
        );

        mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(insufficientPaymentDTO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.messages", hasItem("Payment amount cannot be less than total amount")));
    }

    @Test
    @Order(5)
    @DisplayName("Scenario 5: Status Change (PATCH 200 OK) and History Audit (GET 200 OK)")
    void test5_StatusChangeAndHistory() throws Exception {
        // 1. Update status by Area Manager
        UpdateStatusDTO updateDTO = new UpdateStatusDTO(
                RequestStatus.IN_PROGRESS,
                "Academic record validated in school system; pending director signature."
        );

        mockMvc.perform(patch("/api/requests/" + createdRequestId + "/status")
                        .header("Authorization", "Bearer " + areaManagerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateDTO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(createdRequestId))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.notificationDeliveryStatus").value("SENT"));

        // 2. Query History for the request
        mockMvc.perform(get("/api/requests/" + createdRequestId + "/history")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                // Initial creation record
                .andExpect(jsonPath("$[0].previousStatus").doesNotExist())
                .andExpect(jsonPath("$[0].newStatus").value("REGISTERED"))
                .andExpect(jsonPath("$[0].comment").value("Initial service request registered by student"))
                .andExpect(jsonPath("$[0].performedBy").value("Jose Alejandro Garcia Alvidrez (ROLE_STUDENT)"))
                // Status update record
                .andExpect(jsonPath("$[1].previousStatus").value("REGISTERED"))
                .andExpect(jsonPath("$[1].newStatus").value("IN_PROGRESS"))
                .andExpect(jsonPath("$[1].comment").value("Academic record validated in school system; pending director signature."))
                .andExpect(jsonPath("$[1].performedBy").value("Dania Marquez Perez (ROLE_AREA_MANAGER)"));

        // 3. Query requests by Area
        mockMvc.perform(get("/api/requests/area/1")
                        .header("Authorization", "Bearer " + areaManagerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$[0].assignedArea").value("Barra Caliente"));
    }

    @Test
    @Order(6)
    @DisplayName("Scenario 6: Student lists own requests and cross-area manager is forbidden")
    void test6_StudentMyRequests_And_CrossAreaForbidden() throws Exception {
        mockMvc.perform(get("/api/requests/my")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$[0].id").value(createdRequestId))
                .andExpect(jsonPath("$[0].notificationDeliveryStatus").value("SENT"));

        // Area Manager of Area 1 (Student Services) cannot query Area 2 (Finance and Scholarships)
        mockMvc.perform(get("/api/requests/area/2")
                        .header("Authorization", "Bearer " + areaManagerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    @Order(7)
    @DisplayName("Scenario 7: Invalid status transition returns 400 Bad Request")
    void test7_InvalidStatusTransition_ReturnsBadRequest() throws Exception {
        UpdateStatusDTO invalidTransition = new UpdateStatusDTO(
                RequestStatus.REGISTERED,
                "Trying to revert IN_PROGRESS back to REGISTERED"
        );

        mockMvc.perform(patch("/api/requests/" + createdRequestId + "/status")
                        .header("Authorization", "Bearer " + areaManagerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidTransition)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.messages[0]", containsString("Invalid status transition")));
    }

    @Test
    @Order(8)
    @DisplayName("Scenario 8: Admin manages areas/categories and non-admins receive 403")
    void test8_AdminEndpoints_And_RoleProtection() throws Exception {
        LoginRequestDTO adminLogin = new LoginRequestDTO("alan.ramos@utch.edu.mx", "Sigsu2026*");

        MvcResult adminResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(adminLogin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_ADMIN"))
                .andReturn();

        adminToken = objectMapper.readTree(adminResult.getResponse().getContentAsString())
                .get("token").asText();

        // Student cannot access /api/admin/**
        mockMvc.perform(get("/api/admin/areas")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());

        // Admin creates a new area
        CreateAreaDTO newArea = new CreateAreaDTO("Barra Postres", "Pasteles, pan dulce y postres fríos");
        MvcResult areaResult = mockMvc.perform(post("/api/admin/areas")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newArea)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Barra Postres"))
                .andReturn();

        Long newAreaId = objectMapper.readTree(areaResult.getResponse().getContentAsString())
                .get("id").asLong();

        // Admin lists areas
        mockMvc.perform(get("/api/admin/areas")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)));

        // Admin creates a new active category with optional imageUrl
        String sampleImageUrl = "https://cdn.example.com/cafeteria/pay-queso.jpg";
        CreateServiceCategoryDTO newCategory = new CreateServiceCategoryDTO(
                "Pay de queso",
                "Rebanada individual de pay frío",
                newAreaId,
                true,
                new BigDecimal("42.00"),
                sampleImageUrl
        );
        MvcResult createdCatResult = mockMvc.perform(post("/api/admin/categories")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newCategory)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Pay de queso"))
                .andExpect(jsonPath("$.price").value(42.0))
                .andExpect(jsonPath("$.areaId").value(newAreaId))
                .andExpect(jsonPath("$.responsibleAreaName").value("Barra Postres"))
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.imageUrl").value(sampleImageUrl))
                .andReturn();

        Long createdCategoryId = objectMapper.readTree(createdCatResult.getResponse().getContentAsString())
                .get("id").asLong();

        // Student cannot update categories (403 Forbidden)
        UpdateServiceCategoryDTO studentEditAttempt = new UpdateServiceCategoryDTO(
                "Intento no autorizado",
                null,
                newAreaId,
                false,
                new BigDecimal("10.00"),
                null
        );
        mockMvc.perform(put("/api/admin/categories/" + createdCategoryId)
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(studentEditAttempt)))
                .andExpect(status().isForbidden());

        // Non-existent category returns 404 Not Found
        mockMvc.perform(put("/api/admin/categories/99999")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(studentEditAttempt)))
                .andExpect(status().isNotFound());

        // Admin edits existing category (changing name, areaId, price, active, and imageUrl)
        String updatedImageUrl = "https://cdn.example.com/cafeteria/pay-zarzamora.jpg";
        UpdateServiceCategoryDTO updateCategoryDTO = new UpdateServiceCategoryDTO(
                "Pay de queso con zarzamora",
                "Rebanada con mermelada de zarzamora",
                1L,
                true,
                new BigDecimal("48.50"),
                updatedImageUrl
        );
        mockMvc.perform(put("/api/admin/categories/" + createdCategoryId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateCategoryDTO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(createdCategoryId))
                .andExpect(jsonPath("$.name").value("Pay de queso con zarzamora"))
                .andExpect(jsonPath("$.price").value(48.5))
                .andExpect(jsonPath("$.areaId").value(1))
                .andExpect(jsonPath("$.responsibleAreaName").value("Barra Caliente"))
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.imageUrl").value(updatedImageUrl));

        // Admin creates an inactive category without imageUrl and student request fails with 400
        CreateServiceCategoryDTO inactiveCategory = new CreateServiceCategoryDTO(
                "Producto temporalmente agotado",
                "Sin existencias",
                newAreaId,
                false,
                new BigDecimal("15.00")
        );
        MvcResult inactiveCatResult = mockMvc.perform(post("/api/admin/categories")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inactiveCategory)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.active").value(false))
                .andExpect(jsonPath("$.imageUrl").doesNotExist())
                .andReturn();

        Long inactiveCategoryId = objectMapper.readTree(inactiveCatResult.getResponse().getContentAsString())
                .get("id").asLong();

        mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateServiceRequestDTO(inactiveCategoryId, "Intento con producto inactivo")
                        )))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.messages", hasItem("categoryId: Selected service category does not exist or is inactive")));

        // Admin lists all categories (10 seeded + 2 created = 12, including inactive)
        mockMvc.perform(get("/api/admin/categories")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(12)));

        // Student catalog lists only active categories (10 seeded + 1 active = 11) with updated imageUrl
        mockMvc.perform(get("/api/catalog/categories")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(11)))
                .andExpect(jsonPath("$[?(@.name=='Pay de queso con zarzamora')].imageUrl", hasItem(updatedImageUrl)));
    }

    @Test
    @Order(9)
    @DisplayName("Scenario 9: Multi-item shopping cart creates ONE single order with items and calculated total/change")
    void test9_MultiItemCart_CreatesSingleConsolidatedOrder() throws Exception {
        CreateServiceRequestDTO cartOrder = new CreateServiceRequestDTO(
                null,
                java.util.List.of(
                        new OrderItemRequestDTO(1L, 2, "Sin cebolla"),
                        new OrderItemRequestDTO(7L, 1, "Con poco hielo")
                ),
                "Paso en 15 minutos",
                null,
                new BigDecimal("100.00")
        );

        MvcResult result = mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(cartOrder)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.folio", startsWith("SIGSU-")))
                .andExpect(jsonPath("$.totalAmount").value(96.0))
                .andExpect(jsonPath("$.paymentAmount").value(100.0))
                .andExpect(jsonPath("$.changeAmount").value(4.0))
                .andExpect(jsonPath("$.description").value("Paso en 15 minutos"))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[0].categoryName").value("Burrito de deshebrada"))
                .andExpect(jsonPath("$.items[0].quantity").value(2))
                .andExpect(jsonPath("$.items[0].subtotal").value(76.0))
                .andExpect(jsonPath("$.items[1].categoryName").value("Agua fresca de horchata (500 ml)"))
                .andExpect(jsonPath("$.items[1].quantity").value(1))
                .andExpect(jsonPath("$.items[1].subtotal").value(20.0))
                .andReturn();

        Long orderId = objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();

        // Visible in both Barra Caliente (area 1) and Bebidas y Snacks (area 2)
        mockMvc.perform(get("/api/requests/area/2")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id==" + orderId + ")].items", hasSize(1)));
    }
}
