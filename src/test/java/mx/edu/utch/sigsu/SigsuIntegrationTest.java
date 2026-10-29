package mx.edu.utch.sigsu;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import mx.edu.utch.sigsu.presentation.dto.CreateServiceRequestDTO;
import mx.edu.utch.sigsu.presentation.dto.LoginRequestDTO;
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
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].active").value(true))
                .andExpect(jsonPath("$[0].responsibleAreaName").value("Student Services"))
                .andExpect(jsonPath("$[1].name").value("Official Study Certificate"))
                .andExpect(jsonPath("$[1].active").value(true));
    }

    @Test
    @Order(3)
    @DisplayName("Scenario 3: Create Service Request (POST /api/requests) - 201 Created")
    void test3_CreateServiceRequest_Success() throws Exception {
        CreateServiceRequestDTO requestDTO = new CreateServiceRequestDTO(
                2L,
                "Requesting official study certificate with current term grades for scholarship application."
        );

        MvcResult result = mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(requestDTO)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.folio", startsWith("SIGSU-")))
                .andExpect(jsonPath("$.studentIdNumber").value("22041055"))
                .andExpect(jsonPath("$.categoryName").value("Official Study Certificate"))
                .andExpect(jsonPath("$.assignedArea").value("Student Services"))
                .andExpect(jsonPath("$.status").value("REGISTERED"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.initialTraceabilityRecorded").value(true))
                .andExpect(jsonPath("$.notificationDeliveryStatus").value("SENT"))
                .andReturn();

        JsonNode node = objectMapper.readTree(result.getResponse().getContentAsString());
        createdRequestId = node.get("id").asLong();
    }

    @Test
    @Order(4)
    @DisplayName("Scenario 4: Rejection 400 Bad Request on Inactive Category & Blank Description")
    void test4_CreateServiceRequest_Rejection() throws Exception {
        // A) Inactive category (ID 3 = Legacy Archive Request)
        CreateServiceRequestDTO inactiveCategoryDTO = new CreateServiceRequestDTO(
                3L,
                "Requesting discontinued historical document"
        );

        mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inactiveCategoryDTO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request - Validation Error"))
                .andExpect(jsonPath("$.messages", hasItem("categoryId: Selected service category does not exist or is inactive")));

        // B) Blank description validation error
        CreateServiceRequestDTO blankDescDTO = new CreateServiceRequestDTO(2L, "   ");

        mockMvc.perform(post("/api/requests")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(blankDescDTO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request - Validation Error"))
                .andExpect(jsonPath("$.messages", hasItem("description: Request description is required and cannot be blank")));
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
                .andExpect(jsonPath("$[0].assignedArea").value("Student Services"));
    }
}
