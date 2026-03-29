import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { app } from "../../index";
import {
  createTestProject,
  createTestPresentation,
  createTestSlide,
  createTestElement,
  cleanupProject,
} from "../../__tests__/testHelper";

describe("Slides API", () => {
  let projectId: string;
  let presentationId: string;
  let slideId: string;

  beforeAll(async () => {
    projectId = await createTestProject("Slides Test Project");
    const pres = await createTestPresentation(projectId, "Slides Test Pres");
    presentationId = pres.id;
  });

  afterAll(async () => {
    await cleanupProject(projectId);
  });

  describe("GET /api/presentations/:pid/slides", () => {
    test("returns empty array when no slides exist", async () => {
      const pres = await createTestPresentation(projectId, "No Slides");
      const res = await app.request(
        `/api/presentations/${pres.id}/slides`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(0);
    });

    test("returns slides ordered by order field", async () => {
      const pres = await createTestPresentation(projectId, "Ordered Slides");
      await createTestSlide(pres.id, 2);
      await createTestSlide(pres.id, 0);
      await createTestSlide(pres.id, 1);

      const res = await app.request(
        `/api/presentations/${pres.id}/slides`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.length).toBe(3);
      expect(data[0].order).toBe(0);
      expect(data[1].order).toBe(1);
      expect(data[2].order).toBe(2);
    });
  });

  describe("POST /api/presentations/:pid/slides", () => {
    test("creates a slide with defaults", async () => {
      const res = await app.request(
        `/api/presentations/${presentationId}/slides`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: 0 }),
        }
      );
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.presentationId).toBe(presentationId);
      expect(data.order).toBe(0);
      expect(data.backgroundColor).toBe("#ffffff");
      expect(data.backgroundImage).toBeNull();
      expect(data.notesText).toBe("");
      slideId = data.id;
    });

    test("creates a slide with custom properties", async () => {
      const res = await app.request(
        `/api/presentations/${presentationId}/slides`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order: 1,
            backgroundColor: "#000000",
            notesText: "Speaker notes here",
          }),
        }
      );
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.backgroundColor).toBe("#000000");
      expect(data.notesText).toBe("Speaker notes here");
      expect(data.order).toBe(1);
    });
  });

  describe("GET /api/slides/:id", () => {
    test("returns a slide by id", async () => {
      const res = await app.request(`/api/slides/${slideId}`, {
        method: "GET",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.id).toBe(slideId);
      expect(data.presentationId).toBe(presentationId);
    });

    test("returns 404 for non-existent id", async () => {
      const res = await app.request("/api/slides/nonexistent-id-xyz", {
        method: "GET",
      });
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe("Not found");
    });
  });

  describe("PUT /api/slides/:id", () => {
    test("updates slide backgroundColor", async () => {
      const res = await app.request(`/api/slides/${slideId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backgroundColor: "#ff0000" }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.backgroundColor).toBe("#ff0000");
    });

    test("updates slide notesText", async () => {
      const res = await app.request(`/api/slides/${slideId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notesText: "Updated notes" }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.notesText).toBe("Updated notes");
    });

    test("updates updatedAt timestamp", async () => {
      const before = await app.request(`/api/slides/${slideId}`, {
        method: "GET",
      });
      const beforeData = await before.json();

      await new Promise((r) => setTimeout(r, 10));

      const res = await app.request(`/api/slides/${slideId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notesText: "Timestamp check" }),
      });
      const data = await res.json();
      expect(data.updatedAt).not.toBe(beforeData.updatedAt);
    });
  });

  describe("DELETE /api/slides/:id", () => {
    test("deletes a slide", async () => {
      const slide = await createTestSlide(presentationId, 99);

      const res = await app.request(`/api/slides/${slide.id}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);

      // Verify it's gone
      const check = await app.request(`/api/slides/${slide.id}`, {
        method: "GET",
      });
      expect(check.status).toBe(404);
    });

    test("cascade deletes elements when slide is deleted", async () => {
      const slide = await createTestSlide(presentationId, 98);
      const element = await createTestElement(slide.id, "text");

      await app.request(`/api/slides/${slide.id}`, { method: "DELETE" });

      const check = await app.request(`/api/elements/${element.id}`, {
        method: "GET",
      });
      expect(check.status).toBe(404);
    });
  });

  describe("PUT /api/slides/:id/reorder", () => {
    test("returns 404 for non-existent slide", async () => {
      const res = await app.request("/api/slides/nonexistent-id/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: 0 }),
      });
      expect(res.status).toBe(404);
    });

    test("reorders slide from position 0 to position 2", async () => {
      const pres = await createTestPresentation(projectId, "Reorder Test");
      const s0 = await createTestSlide(pres.id, 0);
      const s1 = await createTestSlide(pres.id, 1);
      const s2 = await createTestSlide(pres.id, 2);

      // Move s0 to position 2
      const res = await app.request(`/api/slides/${s0.id}/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: 2 }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.order).toBe(2);

      // Verify the other slides shifted
      const listRes = await app.request(
        `/api/presentations/${pres.id}/slides`,
        { method: "GET" }
      );
      const slides = await listRes.json();
      const byId = (id: string) => slides.find((s: any) => s.id === id);
      expect(byId(s1.id).order).toBe(0);
      expect(byId(s2.id).order).toBe(1);
      expect(byId(s0.id).order).toBe(2);
    });

    test("reorders slide from position 2 to position 0", async () => {
      const pres = await createTestPresentation(projectId, "Reorder Test 2");
      const s0 = await createTestSlide(pres.id, 0);
      const s1 = await createTestSlide(pres.id, 1);
      const s2 = await createTestSlide(pres.id, 2);

      // Move s2 to position 0
      const res = await app.request(`/api/slides/${s2.id}/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: 0 }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.order).toBe(0);

      // Verify the other slides shifted
      const listRes = await app.request(
        `/api/presentations/${pres.id}/slides`,
        { method: "GET" }
      );
      const slides = await listRes.json();
      const byId = (id: string) => slides.find((s: any) => s.id === id);
      expect(byId(s2.id).order).toBe(0);
      expect(byId(s0.id).order).toBe(1);
      expect(byId(s1.id).order).toBe(2);
    });

    test("no-op when reordering to same position", async () => {
      const pres = await createTestPresentation(projectId, "Reorder Noop");
      const s0 = await createTestSlide(pres.id, 0);

      const res = await app.request(`/api/slides/${s0.id}/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: 0 }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.order).toBe(0);
    });
  });
});
