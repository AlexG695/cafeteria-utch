package mx.edu.utch.sigsu;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class SpaAndHealthTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("Health endpoint is public and returns UP")
    void healthEndpointIsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    @DisplayName("SPA routes and static assets are served without authentication")
    void spaRoutesAndAssetsArePublic() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(forwardedUrl("index.html"));

        mockMvc.perform(get("/index.html"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("SIGSU SPA")));

        mockMvc.perform(get("/iniciar-sesion"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("SIGSU SPA")));

        mockMvc.perform(get("/estudiante/menu"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("SIGSU SPA")));

        mockMvc.perform(get("/app.js"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("console.log(\"sigsu\");")));
    }

    @Test
    @DisplayName("Missing static asset returns 404 Not Found")
    void missingAssetReturnsNotFound() throws Exception {
        mockMvc.perform(get("/missing-asset.js"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("API routes and non-GET requests remain protected")
    void apiAndNonGetRemainProtected() throws Exception {
        mockMvc.perform(get("/api/catalog/categories"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/nonexistent"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/iniciar-sesion"))
                .andExpect(status().isUnauthorized());
    }
}
