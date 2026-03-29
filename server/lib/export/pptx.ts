import PptxGenJS from "pptxgenjs";

interface Presentation {
  title: string;
  width: number;
  height: number;
}

interface Slide {
  order: number;
  backgroundColor: string | null;
  backgroundImage: string | null;
  notesText: string | null;
}

interface Element {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  content: string | null;
  styleJson: string | null;
  chartDataJson: string | null;
  visible: boolean;
}

interface SlideData {
  slide: Slide;
  elements: Element[];
}

// Convert canvas coordinates (960x540) to inches (10x5.625)
function toInchesX(px: number): number {
  return (px / 960) * 10;
}

function toInchesY(px: number): number {
  return (px / 540) * 5.625;
}

function toInchesW(px: number): number {
  return (px / 960) * 10;
}

function toInchesH(px: number): number {
  return (px / 540) * 5.625;
}

export async function exportToPptx(
  presentation: Presentation,
  slideData: SlideData[]
): Promise<ArrayBuffer> {
  const pptx = new PptxGenJS();
  pptx.title = presentation.title;
  pptx.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 inches (16:9)

  for (const { slide, elements } of slideData) {
    const pptxSlide = pptx.addSlide();

    // Background
    if (slide.backgroundColor && slide.backgroundColor !== "#ffffff") {
      pptxSlide.background = { color: slide.backgroundColor.replace("#", "") };
    }

    // Notes
    if (slide.notesText) {
      pptxSlide.addNotes(slide.notesText);
    }

    // Elements
    for (const el of elements) {
      if (!el.visible) continue;

      let style: Record<string, unknown> = {};
      try { style = JSON.parse(el.styleJson || "{}"); } catch {}

      const x = toInchesX(el.x);
      const y = toInchesY(el.y);
      const w = toInchesW(el.width);
      const h = toInchesH(el.height);

      switch (el.type) {
        case "text": {
          const fontSize = (style.fontSize as number) || 16;
          const color = ((style.color as string) || "#000000").replace("#", "");
          const fontFace = (style.fontFamily as string) || "Arial";
          const bold = (style.fontWeight as string) === "bold";
          const align = (style.textAlign as string) || "left";

          pptxSlide.addText(el.content || "", {
            x, y, w, h,
            fontSize: Math.round(fontSize * 0.75), // scale for PPTX
            color,
            fontFace,
            bold,
            align: align as any,
            valign: "top",
            wrap: true,
            rotate: el.rotation || undefined,
          });
          break;
        }

        case "image": {
          if (el.content) {
            try {
              // For local URLs, try to read the file
              if (el.content.startsWith("/api/uploads/")) {
                const { resolve } = await import("path");
                const { readFileSync, existsSync } = await import("fs");
                const { runtime } = await import("../../runtime");
                const filename = el.content.replace("/api/uploads/", "");
                const filepath = resolve(runtime.getDataDir(), "uploads", filename);
                if (existsSync(filepath)) {
                  const data = readFileSync(filepath);
                  const ext = filename.split(".").pop()?.toLowerCase() || "png";
                  const base64 = data.toString("base64");
                  const mimeType = ext === "jpg" ? "jpeg" : ext;
                  pptxSlide.addImage({
                    data: `data:image/${mimeType};base64,${base64}`,
                    x, y, w, h,
                    rotate: el.rotation || undefined,
                  });
                }
              } else if (el.content.startsWith("http")) {
                pptxSlide.addImage({
                  path: el.content,
                  x, y, w, h,
                  rotate: el.rotation || undefined,
                });
              }
            } catch {
              // Skip images that can't be loaded
            }
          }
          break;
        }

        case "shape": {
          const fill = ((style.fill as string) || "#3b82f6").replace("#", "");
          const shapeType = el.content || "rectangle";

          let pptxShape: any = "rect";
          if (shapeType === "circle" || shapeType === "ellipse") pptxShape = "ellipse";
          else if (shapeType === "triangle") pptxShape = "triangle";

          pptxSlide.addShape(pptxShape, {
            x, y, w, h,
            fill: { color: fill },
            rotate: el.rotation || undefined,
          });
          break;
        }

        case "chart": {
          let chartData: any = {};
          try { chartData = JSON.parse(el.chartDataJson || "{}"); } catch {}

          if (chartData.labels && chartData.datasets) {
            const chartType = chartData.chartType || "bar";
            let pptxChartType: any = "bar";
            if (chartType === "line") pptxChartType = "line";
            else if (chartType === "pie" || chartType === "doughnut") pptxChartType = "pie";
            else if (chartType === "area") pptxChartType = "area";

            const data = chartData.datasets.map((ds: any) => ({
              name: ds.label || "Series",
              labels: chartData.labels,
              values: ds.data,
            }));

            try {
              pptxSlide.addChart(pptxChartType, data, {
                x, y, w, h,
                showTitle: false,
                showLegend: true,
              });
            } catch {
              // Fall back to text placeholder if chart fails
              pptxSlide.addText(`[${chartType} chart]`, {
                x, y, w, h,
                fontSize: 12,
                color: "666666",
                align: "center",
                valign: "middle",
              });
            }
          }
          break;
        }
      }
    }
  }

  // pptxgenjs write returns a promise that resolves to a blob or arraybuffer
  const output = await pptx.write({ outputType: "arraybuffer" });
  return output as ArrayBuffer;
}
