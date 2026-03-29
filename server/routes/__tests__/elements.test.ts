import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { app } from "../../index";
import {
  createTestProject,
  createTestPresentation,
  createTestSlide,
  createTestElement,
  cleanupProject,
} from "../../__tests__/testHelper";

describe("Elements API", () => {
  let projectId: string;
  let slideId: string;
  let elementId: string;

  beforeAll(async () => {
    projectId = await createTestProject("Elements Test Project");
    const pres = await createTestPresentation(projectId, "Elements Test Pres");
    const slide = await createTestSlide(pres.id, 0);
    slideId = slide.id;
  });

  afterAll(async () => {
    await cleanupProject(projectId);
  });

  describe("GET /api/slides/:sid/elements", () => {
    test("returns empty array when slide has no elements", async () => {
      const pres = await createTestPresentation(projectId, "Empty Slide Pres");
      const emptySlide = await createTestSlide(pres.id, 0);
      const res = await app.request(
        `/api/slides/${emptySlide.id}/elements`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(0);
    });

    test("returns elements ordered by zIndex", async () => {
      const pres = await createTestPresentation(projectId, "Ordered Elements");
      const slide = await createTestSlide(pres.id, 0);
      await createTestElement(slide.id, "text", { zIndex: 5 });
      await createTestElement(slide.id, "shape", { zIndex: 1 });
      await createTestElement(slide.id, "image", { zIndex: 10 });

      const res = await app.request(
        `/api/slides/${slide.id}/elements`,
        { method: "GET" }
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.length).toBe(3);
      expect(data[0].zIndex).toBe(1);
      expect(data[1].zIndex).toBe(5);
      expect(data[2].zIndex).toBe(10);
    });
  });

  describe("POST /api/slides/:sid/elements", () => {
    test("creates an element with type", async () => {
      const res = await app.request(`/api/slides/${slideId}/elements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "text" }),
      });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.type).toBe("text");
      expect(data.slideId).toBe(slideId);
      expect(data.x).toBe(100);
      expect(data.y).toBe(100);
      expect(data.width).toBe(400);
      expect(data.height).toBe(200);
      expect(data.rotation).toBe(0);
      expect(data.zIndex).toBe(0);
      expect(data.locked).toBe(false);
      expect(data.visible).toBe(true);
      expect(data.content).toBe("");
      expect(data.styleJson).toBe("{}");
      expect(data.chartDataJson).toBeNull();
      elementId = data.id;
    });

    test("creates an element with custom properties", async () => {
      const res = await app.request(`/api/slides/${slideId}/elements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "shape",
          x: 50,
          y: 75,
          width: 200,
          height: 150,
          rotation: 45,
          zIndex: 3,
          locked: true,
          content: "rectangle",
          styleJson: '{"fill":"red"}',
        }),
      });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.type).toBe("shape");
      expect(data.x).toBe(50);
      expect(data.y).toBe(75);
      expect(data.width).toBe(200);
      expect(data.height).toBe(150);
      expect(data.rotation).toBe(45);
      expect(data.zIndex).toBe(3);
      expect(data.locked).toBe(true);
      expect(data.content).toBe("rectangle");
      expect(data.styleJson).toBe('{"fill":"red"}');
    });

    test("creates a chart element with chartDataJson", async () => {
      const chartData = JSON.stringify({ labels: ["A", "B"], values: [1, 2] });
      const res = await app.request(`/api/slides/${slideId}/elements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "chart",
          chartDataJson: chartData,
        }),
      });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.type).toBe("chart");
      expect(data.chartDataJson).toBe(chartData);
    });
  });

  describe("GET /api/elements/:id", () => {
    test("returns an element by id", async () => {
      const res = await app.request(`/api/elements/${elementId}`, {
        method: "GET",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.id).toBe(elementId);
      expect(data.type).toBe("text");
    });

    test("returns 404 for non-existent id", async () => {
      const res = await app.request("/api/elements/nonexistent-id-xyz", {
        method: "GET",
      });
      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe("Not found");
    });
  });

  describe("PUT /api/elements/:id", () => {
    test("updates element position", async () => {
      const res = await app.request(`/api/elements/${elementId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ x: 300, y: 400 }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.x).toBe(300);
      expect(data.y).toBe(400);
    });

    test("updates element dimensions", async () => {
      const res = await app.request(`/api/elements/${elementId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ width: 800, height: 600 }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.width).toBe(800);
      expect(data.height).toBe(600);
    });

    test("updates element content", async () => {
      const res = await app.request(`/api/elements/${elementId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "Hello World" }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.content).toBe("Hello World");
    });

    test("updates element locked and visible flags", async () => {
      const res = await app.request(`/api/elements/${elementId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locked: true, visible: false }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.locked).toBe(true);
      expect(data.visible).toBe(false);
    });

    test("updates element styleJson", async () => {
      const style = '{"fontSize":24,"color":"blue"}';
      const res = await app.request(`/api/elements/${elementId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ styleJson: style }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.styleJson).toBe(style);
    });

    test("updates updatedAt timestamp", async () => {
      const before = await app.request(`/api/elements/${elementId}`, {
        method: "GET",
      });
      const beforeData = await before.json();

      await new Promise((r) => setTimeout(r, 10));

      const res = await app.request(`/api/elements/${elementId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "timestamp check" }),
      });
      const data = await res.json();
      expect(data.updatedAt).not.toBe(beforeData.updatedAt);
    });
  });

  describe("DELETE /api/elements/:id", () => {
    test("deletes an element", async () => {
      const element = await createTestElement(slideId, "text");

      const res = await app.request(`/api/elements/${element.id}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);

      // Verify it's gone
      const check = await app.request(`/api/elements/${element.id}`, {
        method: "GET",
      });
      expect(check.status).toBe(404);
    });
  });
});
