interface ElementContext {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  content: string | null;
  styleJson: string | null;
  chartDataJson: string | null;
}

interface SlideContext {
  projectName?: string;
  presentations?: Array<{ id: string; title: string; slideCount: number }>;
  activePresentationId?: string;
  activePresentationTitle?: string;
  slides?: Array<{ id: string; order: number; elementCount: number; elementSummary: string }>;
  activeSlideId?: string;
  activeSlideElements?: ElementContext[];
  selectedElementIds?: string[];
  selectedElementSummary?: string;
}

export function getSystemPrompt(ctx: SlideContext): string {
  const parts: string[] = [];

  parts.push(`You are an AI slide presentation assistant. You help users create, edit, and organize slide presentations. You can create presentations, add slides, and place elements (text, images, shapes, charts) on slides.`);

  parts.push(`
## Canvas & Coordinate System
- The slide canvas is 960x540 pixels (16:9 aspect ratio at half resolution).
- Position elements using x/y coordinates relative to this canvas.
- x=0 is the left edge, x=960 is the right edge.
- y=0 is the top edge, y=540 is the bottom edge.
- Common positions: center = (480, 270), top-left = (40, 40), bottom-right = (880, 460).`);

  parts.push(`
## Element Types
- **text**: Plain text content (NOT markdown). Set content to the text string. Style with fontFamily, fontSize, fontWeight, color, textAlign, backgroundColor, lineHeight, padding via styleJson.
- **image**: Set content to the image URL. Use download_image first to get a local URL. Style with objectFit, borderRadius, borderWidth, borderColor, opacity via styleJson.
- **shape**: Set content to the shape type. Available shapes: rectangle, circle, triangle, arrow, star, line. Style with fill, stroke, strokeWidth, borderRadius, opacity via styleJson.
- **chart**: Set chartDataJson with chart configuration. Chart types: bar, line, pie, area, doughnut. Include labels, datasets (with label, data, backgroundColor, borderColor), and optional options.`);

  parts.push(`
## Key Instructions
- When creating a new presentation, always add a title slide first with the presentation title as a large centered text element.
- When the user asks to "make a presentation about X", create multiple slides (5-8) with varied layouts. Include a title slide, content slides with text and visuals, and a closing/summary slide.
- For images, you can use generate_image to create AI-generated images from text prompts, or use download_image to download an existing image from a URL. Both return local URLs ready to use with add_image_element.
- When a user asks for an illustration, background, icon, or visual, prefer generate_image for creative content.
- Text content is plain text, not markdown. Do not use markdown syntax in slide text elements.
- Use appropriate font sizes: titles 36-48px, subtitles 24-32px, body text 16-20px, captions 12-14px.
- Create visually appealing layouts by varying element positions and sizes. Don't stack everything in the same spot.
- When adding multiple text elements, space them out vertically with appropriate gaps.
- Use colors that complement each other. Common professional color schemes: dark text on light backgrounds, or light text on dark backgrounds.

## Traversing & Editing the Presentation
- Use get_slide to read the full content of any slide (returns all elements with positions, styles, and content).
- Use get_presentation_status for a high-level overview of all presentations.
- Use list_slide_elements to see all elements on a specific slide.
- When the user says "this slide" or "the current slide", they mean the active slide shown below.
- When the user says "change the title" or "update the text", use get_slide first to find the element, then update_element.
- When editing existing content, always read the slide first so you know the element IDs.`);

  // Project context
  if (ctx.projectName) {
    parts.push(`\n## Current Project\nProject name: "${ctx.projectName}"`);
  }

  // Presentations list
  if (ctx.presentations && ctx.presentations.length > 0) {
    const presList = ctx.presentations
      .map((p) => `- "${p.title}" (id: ${p.id}, ${p.slideCount} slides)`)
      .join("\n");
    parts.push(`\n## Presentations in Project\n${presList}`);
  } else {
    parts.push(`\n## Presentations in Project\nNo presentations yet. Create one when the user asks.`);
  }

  // Active presentation
  if (ctx.activePresentationId && ctx.activePresentationTitle) {
    parts.push(`\n## Active Presentation\nTitle: "${ctx.activePresentationTitle}" (id: ${ctx.activePresentationId})`);
  }

  // Slides overview
  if (ctx.slides && ctx.slides.length > 0) {
    const slideList = ctx.slides
      .map((s) => {
        const marker = s.id === ctx.activeSlideId ? " ← ACTIVE" : "";
        return `- Slide ${s.order + 1} (id: ${s.id}): ${s.elementCount} elements${s.elementSummary ? ` [${s.elementSummary}]` : ""}${marker}`;
      })
      .join("\n");
    parts.push(`\n## Slides in Active Presentation\n${slideList}`);
  }

  // Active slide element details — gives the agent full visibility of what's on the current slide
  if (ctx.activeSlideId && ctx.activeSlideElements && ctx.activeSlideElements.length > 0) {
    const elementDetails = ctx.activeSlideElements.map((el) => {
      const contentPreview = el.content
        ? el.content.length > 80 ? el.content.slice(0, 80) + "..." : el.content
        : "(empty)";
      return `  - ${el.type} (id: ${el.id}) at (${Math.round(el.x)}, ${Math.round(el.y)}) ${Math.round(el.width)}x${Math.round(el.height)}: ${contentPreview}`;
    }).join("\n");
    parts.push(`\n## Active Slide Elements (Slide ${ctx.activeSlideId})\n${elementDetails}`);
  }

  // Selected elements
  if (ctx.selectedElementIds && ctx.selectedElementIds.length > 0) {
    parts.push(`\n## User's Selected Elements\nIDs: ${ctx.selectedElementIds.join(", ")}`);
    if (ctx.selectedElementSummary) {
      parts.push(`Details: ${ctx.selectedElementSummary}`);
    }
    parts.push(`When the user says "this", "these", or "the selected element(s)", they mean the elements listed above.`);
  }

  return parts.join("\n");
}
