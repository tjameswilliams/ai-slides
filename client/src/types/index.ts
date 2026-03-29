export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface Presentation {
  id: string;
  projectId: string;
  title: string;
  description: string;
  width: number;
  height: number;
  theme: string;
  createdAt: string;
  updatedAt: string;
}

export interface Slide {
  id: string;
  presentationId: string;
  order: number;
  backgroundColor: string;
  backgroundImage: string | null;
  notesText: string;
  createdAt: string;
  updatedAt: string;
}

export type ElementType = "text" | "image" | "shape" | "chart";

export interface SlideElement {
  id: string;
  slideId: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  content: string;
  styleJson: string;
  chartDataJson: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TextStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  backgroundColor?: string;
  textAlign?: "left" | "center" | "right" | "justify";
  lineHeight?: number;
  padding?: number;
}

export interface ImageStyle {
  objectFit?: "cover" | "contain" | "fill" | "none";
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  opacity?: number;
}

export interface ShapeStyle {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  borderRadius?: number;
  opacity?: number;
}

export interface ChartData {
  chartType: "bar" | "line" | "pie" | "area" | "doughnut";
  labels: string[];
  datasets: Array<{
    label: string;
    data: number[];
    backgroundColor?: string | string[];
    borderColor?: string;
  }>;
  options?: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  thinking?: string;
  toolCalls?: string;
  segments?: MessageSegment[];
  createdAt: string;
}

export interface MessageSegment {
  type: "thinking" | "text" | "tool_call" | "tool_result";
  content: string;
  toolName?: string;
  toolCallId?: string;
  isSuccess?: boolean;
}

export interface ContextStatus {
  usedTokens: number;
  totalTokens: number;
  percentage: number;
}

export interface Settings {
  [key: string]: string;
}
