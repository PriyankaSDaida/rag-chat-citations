# rag-chat-citations

This repository contains a small single-page RAG (Retrieval-Augmented Generation) demo app. The original static `rag.html` was migrated into a React + Vite project so it's easier to extend and learn from.

If you're new to JavaScript/React, this README walks through setup, how the app is structured, and a step-by-step architecture explanation with a diagram.

Quick start
-----------

1. Install dependencies

```bash
npm install
```

2. Run the development server

```bash
npm run dev
```

3. Open the app in your browser at the address shown by Vite (usually http://localhost:5173).

Project files of interest
-------------------------

- `src/Rag.jsx` — the main migrated UI component (composer, thread, retrieval, sources).
- `src/index.css` — styles copied from the original `rag.html`.
- `src/main.jsx` and `src/App.jsx` — minimal React entry points.
- `assets/arch-diagram.svg` — architecture diagram (referenced below).

Architecture
------------

![Architecture diagram](assets/arch-diagram.svg)

The diagram above visualizes the main components and flow. Below is a step-by-step explanation aimed at beginners.

Step-by-step architecture explanation
-------------------------------------

1. Browser UI (React)
	- Location: `src/Rag.jsx`.
	- Responsibility: render the chat interface: the composer (text input), the thread of messages, and the right-hand sources pane.
	- When you type a question and press Enter, the UI triggers the RAG loop: retrieval → prompt build → (optional) model call → render answer + citations.

2. Local Retrieval
	- Implemented as the `retrieve()` function inside `src/Rag.jsx`.
	- What it does: tokenizes the query and performs a simple keyword-overlap scoring against the built-in `CORPUS` array. This is intentionally small and deterministic so you can inspect and modify it easily.
	- Caption boost: matches in an element's caption are weighted higher so figures/tables are favored for data queries.
	- Result: a ranked list of chunks (top-k) each with a `rel` score used for display in the sources pane.

3. Prompt Builder
	- Purpose: format the retrieved chunks into a numbered `CONTEXT` block that the model can safely use.
	- Rules enforced by the prompt builder: only use the provided context chunks, cite every factual sentence with bracketed numbers (e.g., `[1]`), and refuse to answer when the context lacks the answer.
	- Location: inside `src/Rag.jsx` near the model call (search for the `system` prompt text to find it).

4. Model API (optional)
	- The original app used an external model (Anthropic Claude). In this migration the call is mocked so the app works without credentials.
	- To wire your own model: replace the mock section in `src/Rag.jsx` (a `setTimeout` that returns a canned reply) with a fetch to your preferred model endpoint. Keep these safety rules:
	  - Send only the generated `CONTEXT` and user query; do not append private secrets directly in the prompt.
	  - Keep the system instructions that require the model to cite only from the numbered chunks.

	Example (pseudo-code) for replacing the mock with an HTTP call:

```js
// build `system` and `ctx` strings as in the component
fetch('https://api.your-model.com/v1/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer <YOUR_KEY>' },
  body: JSON.stringify({ prompt: system + '\n\n' + ctx, max_tokens: 800 })
})
.then(r=>r.json())
.then(data => { /* render data.text into the thread */ })
```

Important: never commit API keys to the repository. Use environment variables or a local secrets manager.

How retrieval works (simple explanation)
-------------------------------------

- Tokenization: the example `toks()` function lowercases and extracts alphanumeric tokens.
- Stop words: a small list of common words is ignored to focus matching on meaningful terms.
- Scoring: the code counts keyword overlap between the query tokens and the chunk text/caption, with caption matches weighted more.
- Ranking: the top-scoring chunks are returned to the UI and shown in the right-hand sources pane.

Where to make changes
---------------------

- To add documents or change the corpus, edit the `CORPUS` array inside `src/Rag.jsx` — each entry includes `id`, `docId`, `doc`, `type`, `page`, `cap` (caption), `text`, and for tables `table` data or for figures `svg`.
- To change retrieval behavior, modify the `retrieve()` function in `src/Rag.jsx`.
- To wire a model, replace the mock response in `src/Rag.jsx` (search for the `setTimeout` mock) with a real fetch to your model endpoint.

Development notes
-----------------

- The app was scaffolded with Vite and React for fast iteration.
- Styling was ported from the original `rag.html` into `src/index.css` to preserve the look and feel.
- The mock model makes the app safe to run locally without credentials.

Contributing
------------

If you'd like to improve this demo:

1. Fork the repo and create a feature branch.
2. Make changes (e.g., add documents to the `CORPUS`, improve retrieval, wire a model using env vars).
3. Run the dev server and test locally.
4. Open a pull request explaining the change.

Final tips for beginners
-----------------------

- Learn the basics: if you're new to React, read a short tutorial on components and state (the app uses functional components and hooks like `useState`).
- Inspect the `CORPUS` data in `src/Rag.jsx` to see how documents are represented — it's a good place to experiment.
- Keep secrets out of source control: use environment variables or a `.env` file (do not commit it).

If you want, I can:
- Wire a specific model API for you (tell me which provider), or
- Add a few more sample documents to the `CORPUS` so the demo shows richer behavior.

Quick start:

1. Install dependencies

```bash
npm install
```

2. Run development server

```bash
npm run dev
```

The app will open at the address printed by Vite (usually http://localhost:5173).

Notes:
- The UI and local retrieval were migrated from the original `rag.html` into `src/Rag.jsx`.
- The model call is mocked in the component; wire your preferred API where the mock is currently used.
