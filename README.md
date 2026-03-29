<p align="center">
  <img src="docs/ai-slides-header.png" alt="AI Slides — AI-Native Presentation Builder" width="100%">
</p>

<p align="center">
  <strong>An AI-native presentation builder with a visual canvas editor, real-time presenting, and mobile remote control.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/runtime-Bun-f9f1e1?logo=bun" alt="Bun">
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react" alt="React 19">
  <img src="https://img.shields.io/badge/MCP-compatible-blue" alt="MCP Compatible">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License">
</p>

---

AI-powered presentation builder with a drag-and-drop canvas, agentic AI assistant, and built-in presentation mode with mobile remote control.

AI Slides combines a visual slide editor with an AI assistant that can create entire presentations, add and style elements, generate charts, and fetch images from the web. It includes a real-time presentation mode with external monitor support, speaker notes, and a phone-based remote control via socket.io.

## Features

- **Visual canvas editor** — drag-and-drop slide builder with text, images, shapes, and charts at 960x540 internal resolution
- **Agentic AI assistant** — chat-driven slide creation with tool-calling loop, web search, and image fetching
- **Presentation mode** — fullscreen audience view with fade/slide transitions and keyboard controls
- **External monitor support** — present on a secondary display while controlling from the main window
- **Presenter view** — current slide, next slide preview, speaker notes, elapsed timer, and QR code for mobile remote
- **Mobile remote control** — phone-friendly touch UI with swipe gestures, accessible via LAN
- **PowerPoint export** — export presentations to PPTX with full styling support
- **MCP server** — tools for external AI integration; connect Claude Desktop, Cursor, or any MCP client
- **MCP client** — connect external MCP servers (e.g. image generators)
- **Any LLM provider** — works with Ollama, OpenAI, Anthropic, or any OpenAI-compatible API
- **Electron desktop app** — standalone app with embedded server

## Quick Start

**Prerequisites:** [Bun](https://bun.sh/) and an LLM provider (e.g. [Ollama](https://ollama.com/))

```bash
git clone <repo-url>
cd ai-slides
bun install
bun run dev
```

The app will be available at [http://localhost:5177](http://localhost:5177) (client) with the API server on port 3085.

## LLM Configuration

Configure your LLM provider through the Settings UI in the app. The default configuration points to a local Ollama instance:

| Setting | Default |
|---------|---------|
| API Base URL | `http://localhost:11434/v1` |
| API Key | `ollama` |
| Model | `llama3.2` |

To use OpenAI, set the base URL to `https://api.openai.com/v1`, add your API key, and choose a model like `gpt-4o`. Any OpenAI-compatible endpoint works the same way.

## Presentation Mode

Click the **Present** button in the toolbar to start a presentation session:

1. **Audience view** opens fullscreen (on an external monitor in Electron, or a new browser tab)
2. **Presenter view** replaces the editor with current/next slide, speaker notes, and timer
3. **Mobile remote** — scan the QR code from your phone to control slides via touch/swipe
4. **Keyboard controls** — Arrow keys, Space, PageUp/PageDown work in both presenter and audience views
5. Press **Escape** or click **End Presentation** to stop

The presentation system uses socket.io for real-time synchronization between all connected views.

## MCP Server

AI Slides exposes an MCP server so external AI tools can create and manage presentations programmatically.

### Run standalone

```bash
bun run mcp
```

### Connect from Claude Desktop / Claude Code

Add to your MCP config:

```json
{
  "mcpServers": {
    "ai-slides": {
      "command": "bun",
      "args": ["run", "mcp"],
      "cwd": "/path/to/ai-slides"
    }
  }
}
```

## MCP Client

AI Slides can connect to external MCP servers, making their tools available to the built-in AI assistant.

### Setup via Settings UI

1. Open **Settings** in the app
2. Scroll to **MCP Servers (External Tools)**
3. Click **+ Add Server**
4. Enter the server name, command, arguments, and environment variables
5. Click **Save** — the server will connect automatically

## Project Structure

```
client/              React + Vite frontend
  src/
    components/      UI components (canvas, chat, thumbnails, present, export)
    store/           Zustand state management
    hooks/           Presentation socket hook
    api/             API client
    lib/             Chat streaming, SSE parser
server/              Bun + Hono backend
  routes/            API endpoints (chat, slides, elements, export, MCP)
  db/                Schema, migrations, client
  lib/
    llm.ts           LLM integration (streaming + completion)
    tools/           Tool definitions and executors
    mcp/             MCP server (outgoing) & client manager (incoming)
    presentationSocket.ts  Socket.io presentation session management
    export/          PPTX export
    systemPrompt.ts  Dynamic system prompt builder
electron/            Electron desktop app wrapper
```

## Tech Stack

- **Runtime:** [Bun](https://bun.sh/) (dev) / Node.js (Electron)
- **Backend:** [Hono](https://hono.dev/), SQLite via [Drizzle ORM](https://orm.drizzle.team/), [socket.io](https://socket.io/)
- **Frontend:** React 19, [Zustand](https://zustand-demo.pmnd.rs/), [Tailwind CSS 4](https://tailwindcss.com/)
- **AI:** OpenAI-compatible chat completions, [Model Context Protocol](https://modelcontextprotocol.io/)
- **Export:** [PptxGenJS](https://gitbrent.github.io/PptxGenJS/)
- **Desktop:** [Electron](https://www.electronjs.org/)

## License

[MIT](LICENSE)
