import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { app } from "../../index";
import {
  createTestProject,
  cleanupProject,
  db,
  schema,
  eq,
} from "../../__tests__/testHelper";

describe("Projects API", () => {
  let projectId: string;

  afterAll(async () => {
    if (projectId) await cleanupProject(projectId);
  });

  describe("GET /api/projects", () => {
    test("returns an array", async () => {
      const res = await app.request("/api/projects", { method: "GET" });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(Array.isArray(data)).toBe(true);
    });
  });

  describe("POST /api/projects", () => {
    test("creates a project with a name", async () => {
      const res = await app.request("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Route Test Project" }),
      });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.name).toBe("Route Test Project");
      expect(data.id).toBeDefined();
      expect(data.createdAt).toBeDefined();
      expect(data.updatedAt).toBeDefined();
      projectId = data.id;
    });

    test("uses default name when none provided", async () => {
      const res = await app.request("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.name).toBe("Untitled Project");
      // clean up
      await cleanupProject(data.id);
    });
  });

  describe("GET /api/projects/:id", () => {
    test("returns the project by id", async () => {
      const res = await app.request(`/api/projects/${projectId}`, {
        method: "GET",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.id).toBe(projectId);
      expect(data.name).toBe("Route Test Project");
    });

    test("returns 404 for non-existent id", async () => {
      const res = await app.request("/api/projects/nonexistent-id-xyz", {
        method: "GET",
      });
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe("Not found");
    });
  });

  describe("PUT /api/projects/:id", () => {
    test("updates project name", async () => {
      const res = await app.request(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated Project Name" }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.name).toBe("Updated Project Name");
      expect(data.id).toBe(projectId);
    });

    test("updates project description", async () => {
      const res = await app.request(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: "A test description" }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.description).toBe("A test description");
    });

    test("updates updatedAt timestamp", async () => {
      const before = await app.request(`/api/projects/${projectId}`, {
        method: "GET",
      });
      const beforeData = await before.json();

      // Small delay to ensure timestamp differs
      await new Promise((r) => setTimeout(r, 10));

      const res = await app.request(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Timestamp Test" }),
      });
      const data = await res.json();
      expect(data.updatedAt).not.toBe(beforeData.updatedAt);
    });
  });

  describe("DELETE /api/projects/:id", () => {
    test("deletes the project", async () => {
      // Create a disposable project
      const tempId = await createTestProject("To Delete");

      const res = await app.request(`/api/projects/${tempId}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);

      // Verify it's gone
      const check = await app.request(`/api/projects/${tempId}`, {
        method: "GET",
      });
      expect(check.status).toBe(404);
    });
  });
});
