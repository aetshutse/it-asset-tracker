package com.itmanager.backend;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void swaggerUiAndOpenApiDocsAreAccessible() throws Exception {
        mockMvc.perform(get("/swagger-ui.html"))
                .andExpect(status().is3xxRedirection());

        mockMvc.perform(get("/swagger-ui/index.html"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/v1/employees']").exists())
                .andExpect(jsonPath("$.paths['/api/v1/assets']").exists())
                .andExpect(jsonPath("$.paths['/api/v1/allocations/checkout']").exists());
    }

    @Test
    void corsAllowsViteFrontendOriginOnApiEndpoints() throws Exception {
        mockMvc.perform(options("/api/v1/assets")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "PATCH"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
                .andExpect(header().string("Access-Control-Allow-Methods", containsString("PATCH")));
    }

    @Test
    void endToEndCheckoutGuardAndReturnLifecycle() throws Exception {
        String employeeJson = mockMvc.perform(post("/api/v1/employees")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Sipho Nkosi",
                                  "department": "Infrastructure",
                                  "email": "sipho.nkosi.test@example.com"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.email", is("sipho.nkosi.test@example.com")))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String employeeId = JsonPath.read(employeeJson, "$.id");

        String assetJson = mockMvc.perform(post("/api/v1/assets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetTag": "IT-SMOKE-001",
                                  "deviceType": "Laptop",
                                  "modelName": "ThinkPad T14 Gen 5",
                                  "serialNumber": "SN-SMOKE-001"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("AVAILABLE")))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String assetId = JsonPath.read(assetJson, "$.id");

        String allocationJson = mockMvc.perform(post("/api/v1/allocations/checkout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "assetId": "%s",
                                  "employeeId": "%s",
                                  "checkoutDate": "2026-12-20",
                                  "notes": "Issued for on-call rotation"
                                }
                                """.formatted(assetId, employeeId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assetTag", is("IT-SMOKE-001")))
                .andExpect(jsonPath("$.employeeName", is("Sipho Nkosi")))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String allocationId = JsonPath.read(allocationJson, "$.id");

        mockMvc.perform(get("/api/v1/assets").param("status", "IN_USE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(assetId)))
                .andExpect(jsonPath("$[?(@.id == '%s')].assignedEmployeeName".formatted(assetId), hasItem("Sipho Nkosi")));

        mockMvc.perform(patch("/api/v1/assets/{id}/status", assetId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "AVAILABLE" }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status", is(409)));

        mockMvc.perform(delete("/api/v1/employees/{id}", employeeId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status", is(409)));

        mockMvc.perform(patch("/api/v1/allocations/{id}/return", allocationId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.returnDate", notNullValue()));

        mockMvc.perform(get("/api/v1/assets/{id}", assetId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("AVAILABLE")));
    }

    @Test
    void validationErrorsReturnUniformBadRequestPayload() throws Exception {
        mockMvc.perform(post("/api/v1/employees")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "   ",
                                  "email": "not-an-email"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.errors.fullName", notNullValue()))
                .andExpect(jsonPath("$.errors.email", notNullValue()));
    }
}
