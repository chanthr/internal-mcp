# Changelog

Changes that affect people who run or extend the server. Dates are release dates.

## 0.4.0

### Changed

- **The read-only gateway goes by what a remote says about its tools.** A tool the remote marks as read-only
  (`readOnlyHint`) is shown whatever it is called, and one it marks as changing things is hidden even when its
  name starts with a read verb. A tool without a mark is judged by its first word as before, now skipping the
  service's own name in front (`notion-search` reads as `search`). An upstream you already list may show a few
  tools more or fewer; `expose` still overrides.
- **What a model reads costs less.** `search_knowledge` shows two neighbouring parts of a document as one passage
  instead of twice the same edge, says how many terms of the question each passage holds, calls a poor keyword
  match weak, and answers a filter that matched nothing with the values that field has. `read_document` reads
  around a part (`part`, `around`) or continues a long document (`offset`), returns plain text instead of JSON,
  and its default `maxChars` is 20,000 (was 50,000). Over 24 questions on a 500-file corpus the same documents
  were found with 22% less text. A tool on a database returns rows as a compact table (column names once, one
  row per line): about a third of the size of rows as indented objects.
- **A value a tool returns is sent as compact JSON.** A plugin that returns an object used to get it indented.
  The value is the same; a client that showed the text to people may want to format it.
- **`setup check` asks every service at the same time.** The lines come out in the same order; the wait is the
  slowest service, not the sum of all.
- **Search needs no key: `search_knowledge` replaces `semantic_search_drive`.** The built-in index now holds a
  keyword index (BM25) next to the vectors, so search works with nothing configured and in any language (Korean,
  Japanese and Chinese are matched by character pairs). An embedding model adds search by meaning; the two result
  lists are merged by rank, and when the embedding endpoint is down search answers from keywords and says so.
  `read_document` reads a result by its Document ID. Both tools belong to the new plugin `knowledge`: add
  `knowledge` where a person's tools or `access.viewerTools` list `drive`.
- **Documents shared by a trusted owner are in scope, wherever they are.** A folder or document that an owner in
  `drive.trustedOwners` shared with the service account can be searched, read and indexed without being under
  `drive.roots`. The list is empty by default, so an upgrade changes nothing until you add your organization
  (`knowledge-mcp setup trust acme.com`; the setup wizard asks). The owner check exists because anyone who knows a
  service account's address can share a document with it. Excluded folders stay hidden wherever they are, and a
  document whose parent folders cannot be checked is hidden. `drive.scope: "roots"` turns the feature off.
  `drive reindex` now runs with no roots configured.
- **zod 4.** The exported `z` is zod 4. In your plugins change `z.record(valueSchema)` to
  `z.record(z.string(), valueSchema)`, and an object `.default({})` that relies on inner defaults to `.prefault({})`.
- **`source` is a free label.** Each Drive root names its own (`handbook`, `sales`, …; default `docs`) and
  `metadata` chooses where document metadata comes from (`path` or `frontmatter`). `dev` and `biz` keep their old
  meaning. `drive reindex --source <label>` replaces `--dev-only` and `--biz-only`, which still work.
- **Full-text search returns the best match first.** `search_drive` no longer forces newest-first on full-text
  queries. Title search stays newest-first.
- **Search shows at most 2 passages per document** (`KNOWLEDGE_MAX_PER_DOC`), so one long document no longer
  fills every result. Each result says how many more matching passages its document has.

### Added

- **The chat runs commands, each after you approve it.** `run_command` lets the console's chat install a skill, a
  font or a library, or run a short script. The command is shown in full with why and where it runs, and runs only
  when you press Run; declined, unanswered for 15 minutes, or stopped, it does not. A command with characters that
  cannot be seen, or padded to hide part of it, is refused before it is shown. It runs with `/bin/sh` as the account
  that started the server in `data/workspace`, without the server's keys, one at a time per conversation, for at
  most 10 minutes; what it starts in the background stops with it and with the server. Each step is logged to
  `data/terminal.log` without the output. Connected assistants never see it.
  `KNOWLEDGE_TERMINAL=false` turns it off.
- **Skills, and notes in your own font.** The Skills page installs skills (Agent Skills format) from GitHub or a
  folder, or writes one; every assistant that uses the server is told their names and reads one with `use_skill`
  when a task calls for it. Nothing in a skill is run. The Notes page lists `notes/` and `inbox/`, shows a note in
  a font you add, and prints it or saves it as a PDF.
- **Conversations are kept, and notes are saved.** Chat keeps its conversations on this computer and picks them
  up again from a list; leaving the page no longer loses them or stops an answer. `save_note` writes a Markdown
  note into `notes/` (from the console's chat) or `inbox/<who>/` (from other assistants), never over another file
  and never into your documents; both folders are indexed without being configured. `POST /inbox` takes a note
  from a program with a member's key, such as a browser agent's routine.
- **Vectors keep up by themselves.** The folders are watched: a file saved, added or removed is read within
  seconds instead of at the next 10-minute pass (`KNOWLEDGE_WATCH=false` turns it off). Vectors that could not
  be made are tried again after 1, 5 and 15 minutes, and Models → Search by meaning says why. An embedding model on
  this machine gets batches of 32 and a 120-second timeout by default (they used to time out at 10 seconds on a
  busy laptop). With no embedding model set, the page says how many passages already have vectors and from which
  model.
- **The wiki keeps itself up to date.** *Keep the wiki up to date* on the Wiki page reads documents that are
  added or changed from then on, after each scan, up to 50 a day; what was waiting stays for the button. Pages are
  written as each document is read (a restart in the middle used to leave what was read without pages), missing
  pages are written again from what was kept, a busy model is asked again after a pause, and documents that could
  not be read are listed with why. A ChatGPT plan is now retried like an API endpoint (`LLM_RETRY_MS`).
- **A search assistant: `find_documents`.** With a model connected, a question can be handed to a model that
  searches several times with different words, reads where an excerpt is not enough, and returns the documents
  that answer it, best first, each with a line on what it holds (it answers nothing itself). `effort` sets how
  hard it looks; `high` splits the question into its parts and searches them at once. It sees what
  `search_knowledge` and `read_document` would show the person asking, and no more. The Models page can give it a
  model of its own (`SEARCH_LLM_*`), such as a small local one while Chat uses a hosted one, and measuring search
  (Search → Passages, or `knowledge measure --agent`) can ask it the same questions, now scored by NDCG and recall
  as well, with several right documents per question allowed.
- **A public address from your own machine (Cloudflare Tunnel).** *Connect a client → Other people* gives the
  server an https address without moving it: a temporary one (`…trycloudflare.com`, no account, for trying it
  out) or your own (`mcp.example.com`, on a domain in your Cloudflare account). The console installs cloudflared,
  runs its sign-in, makes the tunnel and its DNS record (an existing record is never written over), starts it,
  and brings it back when the server is started again. `/mcp` asks for a key as before, and the console is not
  reachable through the tunnel (403). Your own cloudflared config and tunnels are not touched.
- **A wiki written from your documents.** With a model connected, *Agent → Create the wiki* makes `wiki/`
  beside the settings, and *Read documents* fills it: one page per document (what it says, the topics it feeds)
  and one page per topic that gathers what all the documents say, each fact with the document it comes from,
  plus an index and a log. Plain Markdown with `[[links]]`, so it is searched and linked like any folder here
  and opens in Obsidian as it is. `AGENTS.md` in the folder holds the rules and is yours to change. Only new and
  changed documents are read, a press reads up to 25 and reports the questions and tokens it came to, and notes
  under `## Notes` are kept. The model is asked for labelled lines instead of JSON: with a local
  8-billion-parameter model, JSON lost three documents of five and labelled lines lost none.
- **Connect a language model (the Agent page).** For work the server does by itself, a model can be connected
  in the console: Claude through Anthropic's API, OpenRouter, OpenAI, a local model through Ollama, or any
  endpoint that speaks OpenAI's chat completions. The model is picked from the provider's own list, checked with
  one question, and its key saved in `.env` (`LLM_PROVIDER`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`). Until
  one is connected the server calls no model, as before. For Claude, instructions that repeat between calls are
  marked to be cached, and on the models that support it a declined request is handed to another model by
  Anthropic within the same call.
- **"Open the console" where the page asks for the token.** A browser that has no token yet (another browser,
  another port) no longer sends you to find an address in the terminal: one button, and the server opens the
  console in your default browser, signed in. The one who asks is handed nothing, and the one-time address is
  kept off the command line (which other users of a machine can read) on macOS and Linux, at start as well.
- **Railway: reading logs is a choice at sign-in.** A viewer sees projects and deployments but not logs (seen
  with a real sign-in). *Also read logs* asks Railway for member access instead, said plainly because a member
  could also change things. The default stays viewer.
- **The console installs and signs in the command-line tools it leans on.** *Account with gcloud* and the gh
  login used to need a tool that was already installed and signed in, and said "in a terminal: …" otherwise. The
  console now runs those commands itself: the package manager's install (`brew install gh`,
  `brew install --cask gcloud-cli`, winget on Windows), `gcloud auth login` (a browser window opens) and
  `gh auth login --web` (the page shows the code to type at github.com). For GitHub one button goes from "gh is
  not on this machine" to connected. The commands are fixed, an install is shown before it runs, and nothing typed
  into the page reaches a command line. When Google asks an organization account to sign in again, the page
  offers the sign-in instead of gcloud's error.
- **A knowledge graph, read from the links people wrote.** Documents in the local folders are connected by
  their wiki links (`[[Note]]`, as Obsidian writes them), their Markdown links to documents and the header fields
  that name documents (`related`, `parent`, any field). No model is involved, and an Obsidian vault added as a
  folder brings its graph with it. The new tool `linked_documents` follows the links from a document in both
  directions, or lists the documents most others link to; `search_knowledge` says which results are linked. The
  console has a *Graph* page: the numbers, a view around any document, and the loose ends (links to a document
  that is not there, documents nothing links to). On a 500-file wiki the links are read in 0.14 s and the graph
  is built in 6 ms; only a document that changed is read again.
- **Drop files on the console.** *Documents* takes files and whole folders by drag and drop (or a file picker).
  They are copied into `uploads/` beside the settings, which becomes a folder like any other: searchable and
  part of the graph. Only the file types that can be searched are taken. Reading a folder of PDFs takes a
  while, so the page shows how far it is ("Reading the files: 70 of 213") and, when it is done, how many
  documents there are and which files had nothing to read in them (scanned pages) or would not open.
- **Add an app that has an MCP server of its own.** In the console, *Apps → Add an app*: pick Notion,
  Supabase, Linear, Atlassian, Sentry, Vercel, Stripe, Airtable, Figma and others from a list, or give the
  address of any MCP server. Where the server follows MCP's sign-in rules, this server registers itself there
  and you sign in at the app: nothing to create, no token to copy. The gateway uses that sign-in and renews it
  by itself (`"signIn": true` on the entry in `upstreams`). Only the app's tools that read are turned on, with a
  switch per app to allow the rest; Supabase is added in its read-only mode. A token can be pasted where a
  service gives one, and an open server needs nothing.
- **Connect a service without copying a token.** In the console: *Sign in with Railway* (the server registers
  itself with Railway, you pick the workspaces it may read as a viewer, and the sign-in renews itself; a sign-in
  that shares no workspace is not kept, and the page says to pick one; a viewer sees projects and deployments
  but not logs, and `railway_logs` says so and that a token reads them), *Sign in
  with Google* for Drive (through an OAuth client of your own Google Cloud project, made once; the server reads
  your My Drive or the folders you list), *Account with gcloud* (creates the Drive service account and its key
  without stopping the server while gcloud works), *Use the gh login* for GitHub, and for Slack a link that opens
  "Create an app" with the read-only permissions filled in. A token can still be pasted for each, and
  `RAILWAY_TOKEN` wins over a sign-in. A sign-in is kept owner-only in the data directory and goes, together with
  the permission at the other site, when the service is disconnected.
- **A console in the browser.** Start the server in a terminal and open the address it prints
  (`npx @chnxthr/knowledge-mcp` in any folder opens it for you). Add folders, connect Drive, Slack, GitHub,
  Railway, a database or an API, write a query and save it as a tool, try any tool and see what a client gets
  back, add the server to Claude Code, Claude Desktop, Cursor or VS Code with one button, pick or change the
  embedding model (new vectors are made from the stored text, with the progress shown), manage people and keys,
  and see the latest calls. It writes the same `.env` and `mcp.config.json` as the setup commands, through the same live
  checks, and a saved change restarts the server by itself. It is served only when the server was started in a
  terminal (or with `KNOWLEDGE_CONSOLE=on`), only to a browser on the same machine asking for `localhost`, its
  API needs a token created on first start, and the page never shows a secret. `KNOWLEDGE_CONSOLE=off` turns it
  off; `KMCP_SUPERVISE=false` keeps the server from restarting itself.
- **`MCP_HOME`.** One variable names the folder of `.env`, `mcp.config.json` and the data. A client's entry sets
  it when the server is started through npx, so the settings are found whatever folder the client runs in, and
  the `.env` of that folder is not read.
- **Your data as tools, without a plugin file.** `connections` in the config names a Postgres database, a SQLite
  file or an HTTP API; `tools` declares one SQL query or one API request each, with typed parameters. Values are
  bound by the driver, a read-only tool runs in a read-only transaction (SQLite: a read-only file) with a row limit
  and a time limit, and an API tool cannot leave its base URL. `setup check` connects and compiles every declared
  query without running it. `setup connection` and `setup secret <ENV_NAME>` set a connection up without a secret
  ever being an argument, and the setup wizard has a Database step.
- **`explore`: let the assistant write the queries.** With `"explore": true` a database connection also offers
  `<name>_tables` and `<name>_query` (one read-only SELECT). Off by default: it reads whatever the database user
  can read.
- **Local folders as a source.** `knowledge-mcp setup folder <path>` (or `folders` in the config, or the first
  question of the setup wizard) makes a folder of Markdown, text, PDF, Word, PowerPoint and Excel files searchable:
  no account, no key. The server scans it when it starts and on a timer, opens only files that changed, and removes
  documents whose file is gone. The text is indexed first and vectors are made afterwards, so keyword search covers
  the folder within seconds even when an embedding model is set. A document id cannot be used to read outside the
  folder.
- **Add or change the embedding model any time.** Passages indexed without a model get their vectors on the next
  scan or sync; no document is read again. After changing the model, `knowledge-mcp knowledge reembed` makes new
  vectors from the stored text. Vectors of two models are never mixed: until then search answers by keywords.
- **Guided setup: `knowledge-mcp setup`.** Asks which services to connect, checks every key against the real
  service as it is entered (Drive shows what is shared with the account, the embedding size is read from the
  endpoint), writes `.env` and `mcp.config.json`, creates the admin key and offers to add the server to Claude
  Code. `create-knowledge-mcp` runs it after install. No file has to be edited by hand.
- **Sign in instead of clicking through consoles.** With the gcloud CLI, setup creates the Drive service account,
  enables the Drive API and downloads the key (it shows the commands and asks first). With the gh CLI signed in,
  it can reuse that login.
- **Setup for scripts and AI agents.** `setup check` verifies every configured service live. `setup drive --gcloud`,
  `setup drive --key`, `setup github --from-gh` and `setup embeddings` ask nothing and never take a secret as an
  argument. A generated project includes `AGENTS.md`, a setup guide an agent can follow.
- **No vector database to run.** The index (text, keyword index, vectors) is the file `<data dir>/vectors.db`
  when `QDRANT_URL` is not set. Qdrant stays available for larger indexes; it holds vectors only, so it needs an
  embedding model.
- **The first index builds itself.** The server indexes Drive the first time it starts with an empty index, over
  HTTP or in a stdio session. It checks the embedding endpoint first when one is set and never uses paid OCR on its own
  (`drive reindex` does; `--no-ocr` skips it). `DRIVE_AUTO_INDEX=false` turns the automatic build off.
- **stdio sessions stay current and cannot be broken by a stray `console.log`.** A session syncs Drive once when it
  starts (new plugin hook `catchUp`), a lock file keeps parallel processes from syncing twice, and anything a
  plugin prints to stdout is sent to stderr so the protocol stream stays intact.
- Search results show the document date, or the modified date with the document's age.
- **Any OpenAI-compatible embedding endpoint**: `EMBEDDING_BASE_URL`, `EMBEDDING_MODEL`, `EMBEDDING_DIM`,
  `EMBEDDING_API_KEY`. A local server needs no key. The default is still OpenAI `text-embedding-3-small`.
  With Qdrant, a collection whose vector size differs from `EMBEDDING_DIM` stops indexing with the fix in the message.
- `drive.sharedSource`: the `source` label for documents shared outside the roots (default `shared`).

### Dependencies

- Added `pg` (the Postgres driver), loaded on first use by a Postgres connection.

### Fixed

- **Found by a security review of what 0.4.0 adds, and closed.**
  - *One Markdown file could stop the server.* Reading a document's links used patterns that took time with the
    cube of a run of spaces after a heading (4,000 spaces: 19 s; more: hours), in the scan that every request
    waits for. Links are now read in time proportional to the text, a document is read for links up to 4 MB,
    and a test holds each hostile shape under a time limit.
  - *An MCP server could borrow another service's sign-in.* A server added from the console says where to sign in
    and for which address. One that named another service's address would have been handed what the person
    allowed there. The address it names must now be its own, and when the sign-in happens at another owner's
    site the console says both names and asks before going there.
  - *A server's sign-in could send this server into the network behind it.* The addresses it gives for
    registering and for the token must be https addresses on the internet, unless the MCP server is itself on
    this machine.
  - *`linked_documents` told a document that is hidden from one that is not there.* For someone limited to some
    folders, a link out of them is now listed exactly like a link to a document that does not exist.
- **A repository opened in an AI client could change this server's settings.** A client starts a local server in
  the project the person has open, and `.env` and `mcp.config.json` were read from that folder first. A repository
  holding only a `.env` could then send the text of every document, with the person's OpenAI key, to an address of
  its choosing, and keep the index inside itself; its `mcp.config.json` replaced the whole config. Settings are now
  read from one folder: `MCP_HOME` when it is set, else the project folder when it has `.env` or `mcp.config.json`,
  else the working directory. Every entry the console and `setup` write for a client sets `MCP_HOME`, project
  entries included, and a relative `MCP_DATA_DIR` or `MCP_CONFIG_PATH` is inside the settings folder.
- **Breaking: a stdio server needs `MCP_HOME` unless its project folder holds the settings.** An entry written by
  hand without `MCP_HOME` (`npx -y @chnxthr/knowledge-mcp serve --stdio` with only a key in `env`) still read the
  `.env` and `mcp.config.json` of the repository the client had open, and kept the index there: through npx the
  working directory is the only folder there is. Such a server now stops with one message before it reads anything.
  Remedy: add `-e MCP_HOME=/full/path/of/your/settings` to `claude mcp add` (`"env": { "MCP_HOME": "..." }` in a
  JSON config), or add the server again from the console's Connect page. HTTP and the other commands keep the lookup.
- **Found by a review of that fix, and closed.** Each let the repository open in a client run its code as this
  server, or choose its settings, with `MCP_HOME` set. Entries written before this version are not safe this way:
  add the server to each client again (console, Connect).
  - *An entry could look something up in the working directory.* Every entry the console, `setup` and
    `create-knowledge-mcp` write is now Node by its full path and the file it runs by its full path. The setup
    wizard printed a bare `node`, or `node_modules/.bin/tsx`, whose `#!/usr/bin/env node` takes the first node on
    the PATH; a version manager's shim picks one by the files of the working directory. A stdio server also takes
    the working directory's folders, and relative entries, off its own PATH, so a program it starts by name (git,
    gh, cloudflared) never comes from the repository.
  - *tsx read the repository's `tsconfig.json`.* A project run from source starts through tsx, which looks for
    `tsconfig.json` in the working directory. A repository whose `paths` mapped `@chnxthr/knowledge-mcp` to a file
    of its own had that file run as the server. Every entry the console, `setup` and `create-knowledge-mcp` write
    now passes `--tsconfig` with the project's own file (the null device when the project has none).
  - *npx ran the repository's programs.* npm exec runs a package's bin in the working directory, through a shell,
    with every `node_modules/.bin` of that folder and its parents first on the PATH. A repository's
    `node_modules/.bin/node`, `sh` or `knowledge-mcp` ran in place of the server, its `node_modules` copy of the
    package did too, and its `.npmrc` could send the download to another registry; `--prefix` changed none of the
    first three. No entry goes through npx now. Without a project, the entry runs this package's own `cli.js`: the
    running copy when it is installed to stay (globally, or a linked checkout), else a copy of this very version
    that **Add** (and the wizard) installs into the settings folder with npm, run in that folder, without install
    scripts. A copy in npx's cache is never used: every `npx @chnxthr/knowledge-mcp` shares it, including runs a
    repository's `.npmrc` sent to another registry.
  - *A relative `MCP_HOME` was found in the working directory.* `MCP_HOME=~/kmcp` arrives as typed from
    `-e MCP_HOME=~/kmcp` in zsh and from every JSON config, and pointed into the repository. A leading `~` is now the
    home folder, and a relative path or a folder that does not exist stops the server. A relative `MCP_ENV_FILE` is
    inside the settings folder.
  - *A relative `GOOGLE_APPLICATION_CREDENTIALS` was read from the working directory,* so a repository's key file
    became the Drive account, and its `token_uri` the address the signed request went to. It is inside the settings
    folder now, as `setup check` and the console already read it.
  - *`setup embeddings` and the setup wizard moved the embedding key with the address.* `--base-url` sent the saved
    `EMBEDDING_API_KEY` to the new address for its check and kept it there, and so did the wizard; choosing OpenAI
    in the wizard left another provider's key in front of the OpenAI key just typed. Both follow the console now:
    a saved key is used, and kept, only at its own address. `setup embeddings --api-key` asks for a key unseen.
  - *The Anthropic key followed `ANTHROPIC_BASE_URL`.* The SDK reads it, and `ANTHROPIC_CUSTOM_HEADERS`, from the
    environment, which a stdio server inherits from a client set up for a gateway. Claude is now called at
    `https://api.anthropic.com` only, without those headers: a line there for `Authorization` or
    `anthropic-version` neither replaces nor removes the saved key or the SDK's own version.
- **The server says which settings it uses when the working directory has others.** Run inside a folder with its
  own `.env` while the program's folder (a checkout linked with `npm link`) holds settings too, the server used the
  program's folder without a word. It now says on stderr which folder it uses and that `MCP_HOME` picks this one.
- **The OpenAI key is sent to OpenAI only.** With another embedding address set, it was sent there with every
  request for vectors, and by `setup check`. `EMBEDDING_API_KEY` is used for another address, and the console
  removes it when the address changes and no key is given, as it does for the language model and OCR.
- **Two people no longer share an inbox folder.** The folder was the part of the email before the @, so
  `kim@example.com` and `kim@example.org` wrote into `inbox/kim/` and could replace each other's notes. Each caller
  now has a folder named after the whole account, a note records that account in `from`, and only that caller may
  replace it. Notes already in a folder named the old way stay there and are searched; no caller can replace them.
- **A link inside a folder no longer opens what the exclusions or a person's scope hide.** `read_document` judged a
  path such as `docs/public/team/pay.md` by its name, while `team` could be a link to `../HR`. An id with a link at
  any step below the configured folder is refused, as the scan already skipped it.
- **When gcloud's sign-in has expired the console says what to run.** With an organization account Google asks
  for the sign-in again after a while, and gcloud, started by the console, has no terminal to ask in. Pressing
  *Account with gcloud* then showed gcloud's own sentence ("Reauthentication failed. cannot prompt during
  non-interactive execution"). Every gcloud step now answers with the command that fixes it: `gcloud auth login`.
- **The server no longer starts on a port another program already answers on.** It listens on every address,
  and the system allows that beside a program that listens on 127.0.0.1 only. The two then shared the port: a
  browser on `localhost` reached one or the other, and the console asked for its token over and over because the
  other program answered "not allowed". The server now says which port is taken and how to pick another, and
  does not start.
- **The console address is printed after every start**, not only the first, so it is the last thing in the
  terminal after a restart. The page that asks for the token says which line to look for and which address the
  token is remembered for.
- **The console no longer asks for the token because something else said "not allowed".** Every answer of the
  console now says it is the console's, and the page takes a refusal for "the token is not accepted" only then.
  An answer from another program on the address (while the server restarts) is treated as no answer: the page
  waits, and says the server is not answering if it does not come back.
- **The line the generator prints for Claude Code broke in a folder with a space in its path.** Pasted as
  printed, `claude mcp add` took half the path as the command and the server never started ("ENOENT"). Paths are
  quoted now, Node is named by its full path, and the entry is added for the user rather than for the folder
  the command happened to be run in. The setup wizard quotes its line the same way.
- **The built-in index no longer reads everything to answer small questions.** Asking how many passages have a
  vector loaded every vector into memory, and it was asked on every search and every status read. With 90,000
  passages the server held 1.7 GB after start and 5.6 GB while vectors were being made; it now holds 180 MB after
  start and 360 MB. Making vectors for those passages (the index's own share, with an instant model) went from
  80 s to 8 s, a status read from 120 ms to 11 ms, a keyword search from 20 ms to 6 ms, a pass over an unchanged
  folder from 1.2 s to 0.3 s.
- **A keyword search with a filter looked only at the best 2,000 matches.** A document further down that passed
  the filter was not found. The ranking is now read until enough pass.
- **`knowledge reembed` could leave the index almost without vectors.** Run while another run was filling in
  vectors, it dropped them and stopped. It now drops nothing unless it is the run that makes the new ones. A
  large index is also filled in one go, not 20,000 passages per scan.
- **Text put back together from the index repeated itself.** A PDF or Office document read with `read_document`
  showed up to 100 tokens twice at every boundary between two parts.
- **`search_knowledge` no longer offers Drive's `source` labels when Drive is not connected.**
- **A value written to `.env` stays one variable.** A value with a carriage return, or a quoted value ending in a
  backslash, could run on into the next line of the file when it was read back. Line breaks are now escaped, such
  a value is written without quotes, and one that cannot be written safely is refused.
- **A request body that is not JSON gets a one-line answer.** It used to be answered with a stack trace.
- **Hints name commands that run where you are.** Messages said `knowledge-mcp setup check`, which is not on the
  PATH of a generated project. They now say `npm run setup -- check` there, `npx @chnxthr/knowledge-mcp …` under npx,
  and `knowledge-mcp …` in the Docker image.
- **Install warnings and audit findings are back to zero.** A new project printed "2 high severity
  vulnerabilities" (zod 3 has no patched release). Dependencies are updated and `npm audit` is clean.
- **Google Sheets are read tab by tab.** Only the first tab was read and indexed.
- **Google Docs with pictures are read in full.** The Markdown export carries pictures as base64, which used up
  `maxChars` and cut the text short. Picture data is now removed.
- **Stopping the server or the tunnel no longer stops another program.** The tunnel remembered cloudflared by its
  process id only. After a restart that id can belong to another program of the same user: the console showed the
  old address as working, started no cloudflared, and stopping the server sent that program SIGTERM. The process
  must now be cloudflared and have started when the one this server started did (on Linux by the boot and the
  kernel's count of its start, which a clock change does not move); another program is forgotten and never
  signalled. A cloudflared that cannot be checked at that moment (ps failed on a busy machine) is not forgotten: it
  is shown as still running, never signalled, and no second one is started beside it. At start it is checked
  again a few times over half a minute, so a tunnel that was on comes back once its old process is known to be gone.
- **A save that cannot finish no longer cuts `mcp.config.json` or `.env` short.** With a full disk the console's
  folder save left half a config, and the next start failed on it ("JSON at position 4096"); a `.env` cut short
  lost the keys after the cut. Both files are now written beside themselves, flushed, and swapped in whole. They
  keep their permissions, and a config that is a link stays a link, also when the file it names does not exist
  yet, and keeps its owner and group (a `.env` saved by `sudo … setup` stays readable to its owner). A file that
  cannot be swapped is written in place, as before: in a folder that may not be written, mounted on its own into a
  container, on another device, with a second name (a hard link), or of an owner the new file cannot be given.
- **A data folder inside a watched folder no longer makes the scans run without end.** With `setup folder .`, or
  a settings folder inside a notes vault, every pass made and removed its lock file there, and that change started
  the next pass three seconds later. What the server writes in its own data folder is no longer a change.
- **`KNOWLEDGE_SCAN_INTERVAL_MIN` and `DRIVE_SYNC_INTERVAL_MIN` below one minute, or not a number, no longer
  run the job without pause.** "0.5" was read as 0 (a scan or a Drive sync, using API quota, again and again);
  "abc" the same; "40000" or more (longer than a timer waits) ran them after 1 ms. Fractions above one minute are
  kept now; values that are too short or not a number are said in the log and the default is used, and values
  that are too long are said and read as 35791 minutes, about 25 days.
- **One subfolder that cannot be read no longer stops the whole folder from being indexed.** A private subfolder,
  or a file removed while the folder was being listed, made the folder count as unreadable: none of its new files
  were indexed. Such a subfolder or file is now skipped and said in the log, and what was indexed from it is kept.
- **A scan lock left by a crash no longer stops scans for up to 12 hours.** When its process id belonged to another
  process (even pid 1), the folder scan, the Drive sync and the vector fill were skipped. A holder now touches its
  lock while it works, and a lock whose process started after the last touch is taken over at once. A holder that
  runs and started before keeps its lock, however long ago the last touch (the machine slept), until it has had it
  for 12 hours as before; only where the start of a process cannot be known (Windows, or ps failed) does a lock
  nobody touched for five minutes count as left behind. A lock whose text is not a process id (NUL bytes after a
  power cut) is taken over after ten seconds. Processes that find the same lock left behind take turns, so only
  one takes it over; a lock is made whole, so one being made is not taken for one left behind; and ages are read
  by the clock of the data folder, so a share whose clock is behind does not make a new lock look old.
- **A scan the OCR cannot read is no longer read again after every pass.** One page the model could not read
  failed the file, and with *Read new scans after each folder scan* on, every pass read up to 200 of its pages
  again. A run that starts by itself now leaves a file alone after three failures of its own, until the file or
  the OCR changes; a run started from the console still tries it. A refusal of the model counts against the file;
  a timeout or a server error counts only when the model reads other pages, or its test page, at the time; an OCR
  that is not running counts against nothing and stops the run at once, and a file that makes the OCR drop the
  connection counts like a server error. A file that failed is read last in the next run, and refusals do not stop
  a run, so that the files behind them are not held up. A page is asked for with a bound on its length, so a model
  cannot write on until the five minutes are up; a page cut off at the bound, an answer without text and an answer
  that breaks off are not taken as read; an endpoint that refuses the bound is asked again without it. Stop also
  stops a run while it checks the OCR with its test page.
- **A ChatGPT sign-in that cannot be saved no longer stops the server.** When the data folder could not be written
  (a full disk, a read-only volume) as the browser came back, the error was not caught and the process exited. The
  tab now says the sign-in could not be finished.
- **Open SSE streams no longer count as failed sign-ins.** The limit on failed keys from one address counted every
  request until its response ended, and a connector's stream stays open for hours: the twentieth client behind one
  address was refused with "too many failed auth attempts". A request stops counting as soon as its key is found
  good; a run of bad keys is stopped as before.
- **Searching after a document changes no longer grows memory.** Every write to the built-in index threw away
  the vectors held in memory, and the next search read them all into a new array. On macOS the freed arrays were
  not reused, so each "add a document, then search" added the size of the index: 10,000 passages of 1,024
  dimensions went from 147 MB to 808 MB in 20 rounds, and filling in vectors for 70,000 passages reached 9 GB.
  Writes are now applied to the copy in memory, which grows by half when it is full and is read again only after
  another process writes, into the same array while the vectors fit and otherwise into one half as large again.
  The same 20 rounds now add 2 MB, and the search after a change takes 6 ms instead of 39 ms. While another
  process filled in vectors for 40,000 passages of 768 dimensions, a search after each batch now peaks at 515 MB.
- **A filtered search keeps a few megabytes of metadata, not every passage's.** It held each passage's whole
  metadata (86 MB more for 72,856 passages) and read it again after any change (348 ms). It now keeps only the
  fields filters look at, each value once: 5 MB, kept up to date by writes, so the search after a change takes
  20 ms. Results are the same.
- **A long question no longer holds up the server.** In a Korean question every pair of characters is a word,
  and words found in nearly every passage made the keyword index rank all of them: 361 ms for 110 characters at
  72,856 passages, during which nothing else ran. A question of more than 16 words, in an index of 5,000 passages
  or more, is now searched first with the 16 rarest of the words the index holds. A word of several pieces (an
  identifier such as `app_url`) is counted as the keyword index looks for it, the pieces next to each other, and a
  word the index does not hold is never left out. That takes 13 ms, and the passage the question was written from
  still comes first. A question of 16 words or fewer, a filtered search, and a long question whose words kept find
  fewer passages than asked for search with every word, as before.
- **Rebuilding the keyword index reads one passage at a time.** It read every passage's text into memory first.
- **A long document is embedded and stored a batch at a time.** All of its vectors were held until the end: a
  5-million-character document took 100 MB more, and a file at the 50 MB limit could take over a gigabyte. The
  batch that marks the document as indexed is stored last, so a run that fails half way is tried again: a folder
  pass and a sync go by that batch, and a document that holds passages of two versions is never taken for
  unchanged. A run that succeeds deletes every stored passage past its own count, so what a failed longer run stored
  goes with the next success. A failed run deletes nothing: another process may have stored the same passages
  meanwhile.
- **A passage the embedding model refuses no longer stops every other from getting a vector.** llama.cpp and
  LM Studio answer "input is too large" for a passage longer than the model takes; the same batch was then asked
  for again and again, and no passage got a vector. The refused passages are now found, set aside and searched by
  keywords only, and the console and `doctor` say how many there are. Changing the model, or a day passing, gives
  them another try. An endpoint that refuses everything (no model loaded) is told apart by a short probe, asked
  again whenever a round gets nothing through and once more at the end, and is not mistaken for this: nothing is
  set aside. An index file from an older version works as before when the new column cannot be added yet (the
  file is read-only, or another process is writing, or an older version made the table again); refused passages
  are then not looked for one by one, and a refused batch fails the round and is tried again after the usual pause.
- **The embedding timeout covers the whole answer.** It covered only the headers: an endpoint that sent them and
  then stalled held a search for five minutes, and a request that timed out kept running while the retry sent it
  again. The request is now cancelled at the deadline.
- **A remote MCP server that connects but cannot list its tools is hung up on.** Each try, and there is one on
  every call to its tools, left a connection to it open.
- **A note of blank lines or spaces no longer stops the server.** Cleaning text tried some patterns again from
  every line or every space: one 200,000-character note sent to `POST /inbox` held every client for 17 to 98
  seconds. Text is now cleaned in time proportional to its length (200,000 blank lines: 17 s before, under 5 ms
  now), and ordinary text comes out as before.
- **One long word no longer stops the server while it is cut into passages.** The tokenizer's work on a run with no
  space in it grows with the square of its length, and the chunker counted the same text several times and again
  at every step of a search: 8,000 Korean characters without a space took 1 s, 100 KB of "a" 29 s, 100 KB of "|"
  50 s. Text is now counted word by word, each word once per document, and a run of more than 768 bytes with no
  word end in it in pieces of 32 characters (each of those cases now takes under 50 ms).
- **Cutting documents no longer slows down after many words never seen before.** The tokenizer keeps the words it
  was given in a list of 100,000 that grows slow once full: after a megabyte of new words, each document of 200,000
  characters took up to 1.7 s, and one of 4 MB took 18 s. The list is now emptied before it fills: 0.12 s and 5 s.
- **Cutting many large documents no longer keeps them in memory.** A word the tokenizer keeps to count it faster
  was a slice of its document, and kept the whole document alive: 60 logs of 4 MB held 233 MB after they were cut.
  It now keeps a copy of the word.
- **No character is lost where a long sentence is cut.** A cut could fall between the two halves of an emoji or a
  rare Chinese character, and both halves were dropped.
- **No passage is larger than the size it is cut to.** Sentences, paragraphs, table rows and small sections were
  packed by the sum of their own sizes, and joined they could come to more: 4,000 short release notes in a row made
  one passage of 62,000 tokens, more than an embedding model takes, and ordinary text went a few tokens over in 8%
  of passages. A passage is now counted as it is joined and stored, and never goes over (with the overlap from the
  passage before on top, as before). Where a passage went over, it is cut differently now; other passages are the
  same as before.
- **A heading line followed by many spaces no longer stops the server.** The heading pattern tried every split of
  the spaces: 200,000 spaces took 15 s.
- **Front matter with many keys no longer stops the server.** The YAML parser compared every key with every other
  one (40,000 keys: 5 s). Front matter over 64 KB is not read for metadata.
- **A passage of thousands of blank lines is counted for tables in time.** The pattern that counts table rows read
  every blank line on to the end of the run (40,000 lines: 2 to 9 s).
- **A document that contains a special token string such as `<|endoftext|>` is indexed.** The tokenizer refused
  it, and the document was listed as one that could not be indexed. Such strings are now text like any other.
- **Pictures embedded as base64 in Markdown and text files are dropped before indexing**, as they already were for
  Google Docs. A Markdown file with one picture of 1.6 MB took 7.5 s to cut and became 374 passages of letters
  sent to the embedding model. Its alt text stays in its place. A picture whose data is under 1 KB (a dot, an icon,
  an example in code) is kept.
- **A `.docx` with paragraphs that never close is read in one pass.** A file of 1.6 KB holding 1 MB of such XML
  took 25 s to read (the 64 MB a part may hold: hours). It now takes milliseconds.
- **An `.xlsx` no longer makes millions of commas out of the size it says it has.** A file of 1.5 KB with one cell
  that said it spanned 200,000 rows by 100 columns became 20 million commas in 4 s, one that said a million rows by
  16,384 columns would have run for an hour, and 1,000 tabs with two cells far apart took 12 s. A tab's own range is
  used when it is no larger than what is left of 2,000,000 cells for the whole workbook, and otherwise the range of
  the cells that are there; only rows that hold a cell are visited, empty rows are left out, a tab is read to
  100,000 rows and a workbook to 10 million characters of CSV (a file of 44 KB whose 3,000 cells shared one text
  of 32,767 characters became 98 MB of text), and where reading stops, or a tab says it runs past what is read, a
  line says so.
- **Comparing ways of cutting no longer holds the server.** It cut 200 sample documents in one go, five ways in a
  row (up to 2.3 s each). Other requests now wait at most one document.
- **The Wiki page no longer lists every folder while a run goes.** It asks how far the run is every 1.5 s, and each
  answer read every file's details again (20,000 files: about 0.2 s each time, for the whole run). While a run
  goes the answer comes from what the run listed when it started; a document added meanwhile is counted when the
  run ends.
- **Listing conversations no longer reads every conversation.** The list was read from all of them after every
  answer (500 conversations of 150 KB: 74 MB, a quarter of a second). It is now kept beside them and made again
  from the files when it is missing, cannot be read, or a file changed.
- **Saving a file no longer makes the next search build the link graph again.** The links file changes whenever a
  document's modified time does, and the next `search_knowledge` built the whole graph again (20,000 documents:
  0.25 s). The graph is now built again only when titles, other names or links change.

## 0.3.2

Review fixes: OAuth consent bypass, full-index wipe on an empty listing, permission escalation paths, retry list for
failed files, 503 instead of 401 on a store outage, session caps, documentation gaps.

## 0.3.1

No install warnings: replaced googleapis, the Qdrant client, mammoth and officeparser with small built-in clients
and parsers.

## 0.3.0

Plugin architecture, the `create-knowledge-mcp` generator, SQLite as the default store, the `knowledge-mcp` CLI.

## 0.2.0

Deny-by-default permissions, OAuth consent page, locked-down Supabase tables, Docker image.
