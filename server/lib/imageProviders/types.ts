export interface ImageGenerationRequest {
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  model?: string;
  numImages?: number;
}

export interface GeneratedImage {
  url: string;
  width: number;
  height: number;
}

export interface ImageGenerationResult {
  images: GeneratedImage[];
  model: string;
  provider: string;
}

export interface ImageProvider {
  name: string;
  displayName: string;
  generate(request: ImageGenerationRequest): Promise<ImageGenerationResult>;
  listModels(): Promise<string[]>;
}
