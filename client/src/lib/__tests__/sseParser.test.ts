import { describe, test, expect } from "bun:test";
import { parseSSEStream } from "../sseParser";

function createMockReader(
  chunks: string[]
): ReadableStreamDefaultReader<Uint8Array> {
  const encoder = new TextEncoder();
  let index = 0;
  return {
    read: async () => {
      if (index >= chunks.length) return { done: true, value: undefined };
      return { done: false, value: encoder.encode(chunks[index++]) };
    },
    cancel: async () => {},
    releaseLock: () => {},
    closed: Promise.resolve(undefined),
  } as any;
}

describe("parseSSEStream", () => {
  test("parses a single SSE event", async () => {
    const reader = createMockReader(['data: {"type":"hello"}\n']);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ type: "hello" });
  });

  test("parses multiple events in one chunk", async () => {
    const reader = createMockReader([
      'data: {"a":1}\ndata: {"b":2}\ndata: {"c":3}\n',
    ]);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(3);
    expect(events[0]).toEqual({ a: 1 });
    expect(events[1]).toEqual({ b: 2 });
    expect(events[2]).toEqual({ c: 3 });
  });

  test("handles events split across chunks", async () => {
    const reader = createMockReader([
      'data: {"sp',
      'lit":"value"}\n',
    ]);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ split: "value" });
  });

  test("skips lines that do not start with 'data: '", async () => {
    const reader = createMockReader([
      'event: message\ndata: {"valid":true}\nid: 123\n',
    ]);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ valid: true });
  });

  test("skips malformed JSON in data lines", async () => {
    const reader = createMockReader([
      'data: not-json\ndata: {"ok":true}\n',
    ]);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ ok: true });
  });

  test("skips empty data lines", async () => {
    const reader = createMockReader([
      'data: \ndata: {"after":"empty"}\n',
    ]);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ after: "empty" });
  });

  test("completes when reader returns done", async () => {
    const reader = createMockReader([]);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(0);
  });

  test("calls onError when reader throws a non-abort error", async () => {
    const reader = {
      read: async () => { throw new Error("network failure"); },
      cancel: async () => {},
      releaseLock: () => {},
      closed: Promise.resolve(undefined),
    } as any;

    let capturedError: Error | undefined;
    await parseSSEStream(reader, {
      onEvent: () => {},
      onError: (err) => { capturedError = err; },
    });

    expect(capturedError).toBeDefined();
    expect(capturedError!.message).toBe("network failure");
  });

  test("silently ignores AbortError", async () => {
    const reader = {
      read: async () => {
        const err = new DOMException("The operation was aborted.", "AbortError");
        throw err;
      },
      cancel: async () => {},
      releaseLock: () => {},
      closed: Promise.resolve(undefined),
    } as any;

    let errorCalled = false;
    await parseSSEStream(reader, {
      onEvent: () => {},
      onError: () => { errorCalled = true; },
    });

    expect(errorCalled).toBe(false);
  });

  test("handles multiple chunks with partial lines correctly", async () => {
    const reader = createMockReader([
      'data: {"first":1}\nda',
      'ta: {"second":2}\n',
    ]);
    const events: Record<string, unknown>[] = [];

    await parseSSEStream(reader, { onEvent: (data) => { events.push(data); } });

    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({ first: 1 });
    expect(events[1]).toEqual({ second: 2 });
  });
});
