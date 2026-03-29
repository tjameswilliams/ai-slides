import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { app } from "../../index";
import {
  createTestProject,
  createTestPresentation,
  createTestSlide,
  createTestElement,
  cleanupProject,
} from "../../__tests__/testHelper";

describe("Presentations API", () => {
  let projectId: string;
  let presentationId: string;

  beforeAll(async () => {
    projectId = await createTestProject("Presentations Test Project");
  });

  afterAll(async () => {
    await cleanupProject(projectId);
  });

  describe("GET /api/projects/:pid/presentations", () => {
    test("returns empty array when project has no presentations", async () => {
      const tempProjectId = await createTestProject("Empty Project");
      const res = await app.request(
        `/api/projects/${tempProjectId}/presentations`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(0);
      await cleanupProject(tempProjectId);
    });

    test("returns presentations for a project", async () => {
      // Create a presentation first via helper
      await createTestPresentation(projectId, "List Test Presentation");

      const res = await app.request(
        `/api/projects/${projectId}/presentations`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThanOrEqual(1);
      expect(data.some((p: any) => p.title === "List Test Presentation")).toBe(
        true
      );
    });
  });

  describe("POST /api/projects/:pid/presentations", () => {
    test("creates a presentation with title", async () => {
      const res = await app.request(
        `/api/projects/${projectId}/presentations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: "New Presentation" }),
        }
      );
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.title).toBe("New Presentation");
      expect(data.projectId).toBe(projectId);
      expect(data.width).toBe(1920);
      expect(data.height).toBe(1080);
      expect(data.theme).toBe("default");
      presentationId = data.id;
    });

    test("uses default title when none provided", async () => {
      const res = await app.request(
        `/api/projects/${projectId}/presentations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.title).toBe("Untitled Presentation");
    });

    test("accepts custom dimensions and theme", async () => {
      const res = await app.request(
        `/api/projects/${projectId}/presentations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "Custom Presentation",
            width: 1280,
            height: 720,
            theme: "dark",
          }),
        }
      );
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.width).toBe(1280);
      expect(data.height).toBe(720);
      expect(data.theme).toBe("dark");
    });
  });

  describe("GET /api/presentations/:id", () => {
    test("returns a presentation by id", async () => {
      const res = await app.request(`/api/presentations/${presentationId}`, {
        method: "GET",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.id).toBe(presentationId);
      expect(data.title).toBe("New Presentation");
    });

    test("returns 404 for non-existent id", async () => {
      const res = await app.request("/api/presentations/nonexistent-id-xyz", {
        method: "GET",
      });
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe("Not found");
    });
  });

  describe("PUT /api/presentations/:id", () => {
    test("updates presentation title", async () => {
      const res = await app.request(`/api/presentations/${presentationId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Updated Title" }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.title).toBe("Updated Title");
    });

    test("updates presentation dimensions", async () => {
      const res = await app.request(`/api/presentations/${presentationId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ width: 3840, height: 2160 }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.width).toBe(3840);
      expect(data.height).toBe(2160);
    });

    test("updates presentation theme", async () => {
      const res = await app.request(`/api/presentations/${presentationId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: "corporate" }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.theme).toBe("corporate");
    });
  });

  describe("GET /api/presentations/:id/all-elements", () => {
    test("returns empty object when no slides exist", async () => {
      const pres = await createTestPresentation(projectId, "Empty Pres");
      const res = await app.request(
        `/api/presentations/${pres.id}/all-elements`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toEqual({});
    });

    test("returns elements grouped by slide id", async () => {
      const pres = await createTestPresentation(projectId, "With Elements");
      const slide1 = await createTestSlide(pres.id, 0);
      const slide2 = await createTestSlide(pres.id, 1);
      await createTestElement(slide1.id, "text", { content: "Hello" });
      await createTestElement(slide1.id, "shape");
      await createTestElement(slide2.id, "image");

      const res = await app.request(
        `/api/presentations/${pres.id}/all-elements`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(Object.keys(data)).toContain(slide1.id);
      expect(Object.keys(data)).toContain(slide2.id);
      expect(data[slide1.id].length).toBe(2);
      expect(data[slide2.id].length).toBe(1);
    });
  });

  describe("DELETE /api/presentations/:id", () => {
    test("deletes a presentation", async () => {
      const pres = await createTestPresentation(projectId, "To Delete");

      const res = await app.request(`/api/presentations/${pres.id}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);

      // Verify it's gone
      const check = await app.request(`/api/presentations/${pres.id}`, {
        method: "GET",
      });
      expect(check.status).toBe(404);
    });

    test("cascade deletes slides and elements", async () => {
      const pres = await createTestPresentation(projectId, "Cascade Test");
      const slide = await createTestSlide(pres.id, 0);
      await createTestElement(slide.id, "text");

      await app.request(`/api/presentations/${pres.id}`, {
        method: "DELETE",
      });

      // Slide should be gone
      const slideCheck = await app.request(`/api/slides/${slide.id}`, {
        method: "GET",
      });
      expect(slideCheck.status).toBe(404);
    });
  });
});
