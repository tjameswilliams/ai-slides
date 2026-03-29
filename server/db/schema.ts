import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").default(""),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const presentations = sqliteTable("presentations", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("Untitled Presentation"),
  description: text("description").default(""),
  width: integer("width").notNull().default(1920),
  height: integer("height").notNull().default(1080),
  theme: text("theme").default("default"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const slides = sqliteTable("slides", {
  id: text("id").primaryKey(),
  presentationId: text("presentation_id").notNull().references(() => presentations.id, { onDelete: "cascade" }),
  order: integer("order").notNull().default(0),
  backgroundColor: text("background_color").default("#ffffff"),
  backgroundImage: text("background_image"),
  notesText: text("notes_text").default(""),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const elements = sqliteTable("elements", {
  id: text("id").primaryKey(),
  slideId: text("slide_id").notNull().references(() => slides.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // text, image, shape, chart
  x: real("x").notNull().default(100),
  y: real("y").notNull().default(100),
  width: real("width").notNull().default(400),
  height: real("height").notNull().default(200),
  rotation: real("rotation").notNull().default(0),
  zIndex: integer("z_index").notNull().default(0),
  locked: integer("locked", { mode: "boolean" }).notNull().default(false),
  visible: integer("visible", { mode: "boolean" }).notNull().default(true),
  content: text("content").default(""), // TipTap JSON for text, URL for image, shape type for shape
  styleJson: text("style_json").default("{}"), // JSON style properties
  chartDataJson: text("chart_data_json"), // JSON chart data (only for chart type)
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const presentationEmbeddings = sqliteTable("presentation_embeddings", {
  id: text("id").primaryKey(),
  presentationId: text("presentation_id").notNull().references(() => presentations.id, { onDelete: "cascade" }),
  slideIndex: integer("slide_index").notNull(),
  chunkText: text("chunk_text").notNull(),
  embedding: text("embedding").notNull(), // JSON array of floats
  createdAt: text("created_at").notNull(),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  thinking: text("thinking"),
  toolCalls: text("tool_calls"),
  segments: text("segments"),
  createdAt: text("created_at").notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  presentationId: text("presentation_id").notNull().references(() => presentations.id, { onDelete: "cascade" }),
  batchId: text("batch_id").notNull(),
  sequence: integer("sequence").notNull(),
  entityType: text("entity_type").notNull(), // presentation, slide, element
  entityId: text("entity_id").notNull(),
  action: text("action").notNull(), // create, update, delete
  beforeJson: text("before_json"),
  afterJson: text("after_json"),
  source: text("source").notNull().default("ui"),
  description: text("description").default(""),
  undone: integer("undone").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const mcpServers = sqliteTable("mcp_servers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  command: text("command").notNull(),
  args: text("args").default("[]"),
  env: text("env").default("{}"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
