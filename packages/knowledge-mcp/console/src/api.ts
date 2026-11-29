/**
 * Talks to the console API of the server this page came from.
 *
 * The access token arrives once in the address (…/console/#token=…, the part a browser keeps to itself), is kept
 * in this browser's storage for this address only, and is taken out of the address bar. Every call sends it as a
 * header.
 */

/** Where this browser keeps the token, for this address (host and port). */
export const TOKEN_KEY = 'knowledge-mcp-console-token';
const KEY = TOKEN_KEY;

/**
 * A token in the address (…/console/#token=…) is taken out of the address bar and tried on the server. It replaces
 * the token this browser has only when the server accepts it: any site can send a browser to this address with a
 * token of its own making, and that must not cost the person their access. Returns true when a new token is in use.
 */
export async function takeTokenFromAddress(): Promise<boolean> {
  const m = /[#&]token=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  if (m[1] === token()) return false;
  let accepted = false;
  try {
    const res = await fetch('./api/state', { headers: { Authorization: `Bearer ${m[1]}` } });
    accepted = res.ok && ours(res);
  } catch {
    /* the server is not answering: keep what we have */
  }
  if (accepted) setToken(m[1]);
  return accepted;
}

/** Fired on the window when the server refuses the token, so the page asks for one instead of showing errors. */
export const REFUSED = 'knowledge-mcp-console-refused';

/**
 * Did this server's console answer? Every answer of it carries this header. One without it came from something
 * else on the address: another program that listens on the same port and answers while the server restarts, or a
 * proxy. Such an answer is treated as no answer. Above all its "not allowed" is not taken for "the token is not
 * accepted": that sent people to the page that asks for the token, with a token that was fine.
 */
const ours = (res: Response): boolean => res.headers.has('x-knowledge-mcp-console');
/** Thrown for an answer that is not this server's. `status` 0, like no answer at all. */
const notOurs = () => new ApiError('Something else answered on this address. The server may be starting again.', 0);

let memoryToken: string | null = null;
export function token(): string | null {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = localStorage.getItem(KEY);
  } catch {
    /* storage is off */
  }
  return memoryToken;
}
export function setToken(value: string): void {
  memoryToken = value.trim();
  try {
    localStorage.setItem(KEY, memoryToken);
  } catch {
    /* storage is off */
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function call<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`./api${path}`, {
    method,
    headers: { Authorization: `Bearer ${token() ?? ''}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!ours(res)) throw notOurs();
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (res.status === 401) window.dispatchEvent(new Event(REFUSED));
  if (!res.ok) throw new ApiError((json as { error?: string } | null)?.error ?? (text || `The server answered ${res.status}.`), res.status);
  return json as T;
}

/** What the chat sends back while it answers (server: core/llm_chat.ts), one per line. */
export type ChatEvent =
  | { type: 'text'; text: string }
  | { type: 'thinking' }
  | { type: 'tool'; id: string; name: string; input: unknown }
  | { type: 'result'; id: string; ok: boolean; text: string; ms: number }
  | { type: 'done'; model: string; usage: { input: number; output: number; cached: number; steps: number }; note: string | null }
  | { type: 'error'; message: string }
  /** The conversation this message is kept in: sent first. */
  | { type: 'chat'; id: string; title: string }
  /** run_command asks the person (server: admin/terminal.ts), and how it went. */
  | { type: 'approve'; id: string; callId: string; command: string; why: string; cwd: string }
  | { type: 'decided'; id: string; run: boolean }
  | { type: 'output'; id: string; text: string }
  | { type: 'ran'; id: string; exit: number | null; seconds: number };

/** A command the chat asked to run that waits for the person, or runs now. */
export interface WaitingCommand {
  id: string;
  callId: string;
  command: string;
  why: string;
  cwd: string;
  state: 'waiting' | 'running' | 'done' | 'declined';
  output: string;
  exit?: number | null;
  seconds?: number;
}

/** A conversation kept on this machine (server: admin/chats.ts). */
export interface ChatSummary {
  id: string;
  title: string;
  updated: string;
  messages: number;
}
export interface StoredChat {
  id: string;
  title: string;
  updated: string;
  answering: boolean;
  /** Commands of the answer being written that wait for the person or run now. */
  commands?: WaitingCommand[];
  turns: Array<{
    role: 'user' | 'assistant';
    text: string;
    at: string;
    calls?: Array<{ id: string; name: string; input: unknown; ok?: boolean; text?: string; ms?: number }>;
    end?: { model: string; usage: { input: number; output: number; cached: number; steps: number }; note: string | null; seconds: number };
    error?: string;
  }>;
}

/** Ask the chat, and hand each event to `on` as it arrives. Aborting the signal stops the model too. */
export async function chatStream(body: { message: string; chatId?: string }, on: (e: ChatEvent) => void, signal: AbortSignal): Promise<void> {
  const res = await fetch('./api/chat', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token() ?? ''}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!ours(res)) throw notOurs();
  if (res.status === 401) window.dispatchEvent(new Event(REFUSED));
  if (!res.ok || !res.body) {
    const text = await res.text();
    let error = text || `The server answered ${res.status}.`;
    try {
      error = (JSON.parse(text) as { error?: string }).error ?? error;
    } catch {
      /* not JSON */
    }
    throw new ApiError(error, res.status);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let end: number;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) on(JSON.parse(line) as ChatEvent);
    }
    if (done) return;
  }
}

/** Send one file to the uploads folder. `path` is its place inside it ("notes/plan.md"). */
export async function uploadFile(path: string, file: Blob): Promise<void> {
  const res = await fetch(`./api/uploads?path=${encodeURIComponent(path)}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token() ?? ''}`, 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  if (!ours(res)) throw notOurs();
  if (res.ok) return;
  if (res.status === 401) window.dispatchEvent(new Event(REFUSED));
  const text = await res.text();
  let error = text || `The server answered ${res.status}.`;
  try {
    error = (JSON.parse(text) as { error?: string }).error ?? error;
  } catch {
    /* not JSON */
  }
  throw new ApiError(error, res.status);
}

// ── What the API returns ──

export interface PluginStatus {
  id: string;
  description?: string;
  enabled: boolean;
  reason?: string;
  tools: Array<{ name: string; enabled: boolean; reason?: string }>;
}
export interface ConnectionView {
  name: string;
  type: 'postgres' | 'sqlite' | 'http';
  description: string | null;
  explore: boolean;
  target: string;
  missingEnv: string[];
  tools: number;
}
export interface ParamSpec {
  type: 'string' | 'integer' | 'number' | 'boolean';
  description?: string;
  required?: boolean;
  default?: string | number | boolean;
  enum?: string[];
  min?: number;
  max?: number;
}
export interface DeclaredTool {
  name: string;
  connection: string;
  description: string;
  params?: Record<string, ParamSpec>;
  sql?: string;
  request?: { method?: string; path: string; query?: Record<string, string>; body?: unknown; pick?: string };
  readOnly?: boolean;
}
export interface ToolView {
  name: string;
  description: string;
  group: string | null;
  readOnly: boolean;
  declared: boolean;
  inputSchema: { properties?: Record<string, { type?: string; description?: string; enum?: string[]; default?: unknown }>; required?: string[] };
}
/** Some files of a folder, by name: how many there are, and the first few. */
export interface SomeFiles {
  count: number;
  names: string[];
}
export interface FolderView {
  path: string;
  name: string | null;
  /** Documents in the index. null: the folder is not there any more. */
  documents: number | null;
  /** Set while the server reads the folder: files looked at, of the files in it. The count above is moving. */
  reading: { done: number; total: number } | null;
  /** Files with nothing to read in them (scanned pages, empty files), and files that would not open. */
  noText: SomeFiles;
  failed: SomeFiles;
}
export interface State {
  version: string;
  dir: string;
  editable: boolean;
  canRestart: boolean;
  store: { kind: string; location: string };
  index: {
    chunks: number;
    withVectors: number;
    documents: number;
    /** Passages the embedding model refused (too long for it, say): found by keywords only, not waiting for a vector. */
    refused?: number;
    meaning: boolean;
    /** Set when the vectors in the index were made by another model than the one configured. */
    problem: string | null;
    vectorsFrom: string | null;
    /** New vectors being made for the whole index, started from this page. */
    job: { running: boolean; done: number; total: number; error: string | null } | null;
    /** How passages are made now (server: index_profile.ts). */
    profile: {
      cut: 'sections' | 'windows';
      maxTokens: number;
      overlapTokens: number;
      header: 'heading' | 'document' | 'none';
      queryPrefix: string;
      passagePrefix: string;
      prefixFrom: 'settings' | 'model' | null;
      modelPrefixes: { query: string; passage: string } | null;
    };
    /** Documents cut another way than the setting asks for: they are cut again as the folders are read. */
    recut: number;
    /** The stored vectors were made from another form of the passage than the setting asks for now. */
    behind: boolean;
    /** How making vectors went (server: indexer.ts vectorStatus). */
    vectorRun?: { error: string | null; errorAt: string | null; filled: number; filledAt: string | null; retryAt: string | null };
  } | null;
  plugins: PluginStatus[];
  /** The computer's own folder chooser can be opened from the page. */
  folderPicker: boolean;
  /** Folder names that are never indexed (node_modules, build, …), lower-cased. */
  excludedFolders: string[];
  folders: FolderView[];
  services: {
    /** `via`: a service account key, or a Google sign-in (then `account` is who, and `reads` the folders). */
    drive: { set: boolean; trusted: string[]; via: 'key' | 'login' | null; account: string | null; reads: string[] };
    slack: { set: boolean };
    github: { set: boolean };
    /** `logs`: the sign-in asked for the access that reads logs (member). null with a token. */
    railway: { set: boolean; via: 'token' | 'login' | null; who: string | null; logs: boolean | null };
    embeddings: { set: boolean; model: string | null; dim: number | null; baseUrl: string | null; keySet: boolean };
    /** A language model for the server's own work (the Models page). The key is never sent back. */
    llm: { set: boolean; provider: 'anthropic' | 'openai' | 'chatgpt' | null; model: string | null; baseUrl: string | null; keySet: boolean };
    /** The search assistant's own model, when one is set. Otherwise it uses the language model. */
    searchLlm: { set: boolean; provider: 'anthropic' | 'openai' | 'chatgpt' | null; model: string | null; baseUrl: string | null; keySet: boolean };
    /** Reading scanned documents (server: plugins/drive/ocr.ts). The key is never sent back. */
    ocr: { set: boolean; kind: 'model' | 'mathpix' | null; model: string | null; baseUrl: string | null; local: boolean; keySet: boolean; auto: boolean };
  };
  connections: ConnectionView[];
  declaredTools: DeclaredTool[];
  tools: ToolView[];
  /** Other services' MCP servers in the list. */
  upstreams: UpstreamView[];
  /** A sign-in that came back from the other site and waits to be saved. */
  login: { service: 'railway' | 'google' | 'mcp' } | null;
  /** Sign-in for connectors (Claude, ChatGPT): `address` is the public address they add, with /mcp. */
  connectors: { on: boolean; address: string | null; google: boolean; googleMissing: string[] };
}
export interface UpstreamView {
  name: string;
  url: string;
  /** What its tool names start with. */
  prefix: string;
  /** "read": only the tools that read. "all": everything. "list": the names written in the config file. */
  expose: 'read' | 'all' | 'list';
  via: 'login' | 'token' | 'open';
  /** For a sign-in: is it still there? */
  signedIn: boolean | null;
  /** False: saved, and waiting for the server to start again. */
  running: boolean;
  connected: boolean;
  tools: number;
  /** Tools the read-only gateway leaves out. */
  hidden: number;
  error: string | null;
}

/**
 * Leave the console for another site's sign-in page. The server makes the address and the site sends the browser
 * back here. Does not return: the page is on its way out.
 */
export async function signIn(path: string, body: unknown = {}): Promise<never> {
  const { url } = await call<{ url: string }>('POST', path, body);
  location.assign(url);
  return new Promise<never>(() => undefined);
}
export interface Changed {
  ok: true;
  restarting: boolean;
  restartNeeded: boolean;
  found?: string;
  note?: string;
  [k: string]: unknown;
}
