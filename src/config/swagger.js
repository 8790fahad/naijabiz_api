const swaggerJsdoc = require("swagger-jsdoc");

const specs = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "NaijaBiz Intelligence API",
      version: "1.0.0",
      description:
        "Nigerian business directory and permitted data collection platform. Collection is limited to configured sources (OpenStreetMap Overpass, licensed datasets, official APIs) and does not bypass access controls.",
    },
    servers: [{ url: process.env.APP_URL || "http://localhost:43010" }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      "/health": { get: { security: [], summary: "Health check", responses: { 200: { description: "OK" } } } },
      "/api/auth/login": {
        post: {
          security: [],
          summary: "Login",
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { email: { type: "string" }, password: { type: "string" } },
                },
              },
            },
          },
          responses: { 200: { description: "JWT issued" } },
        },
      },
      "/api/dashboard": { get: { summary: "Dashboard aggregates from live tables" } },
      "/api/businesses": { get: { summary: "Searchable business directory" } },
      "/api/collection-jobs/nationwide": {
        post: { summary: "Start nationwide asynchronous extraction" },
      },
    },
  },
  apis: [],
});

module.exports = { specs };
