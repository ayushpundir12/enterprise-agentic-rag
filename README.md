# Enterprise IT Support Agentic RAG Copilot
 
An end-to-end **Forward Deployed Engineer (FDE) project** that turns a notebook-style Agentic RAG workflow into a deployable internal product using **LangGraph, FastAPI, Gemini embeddings, Pinecone, Groq, Tavily, HTML, CSS, and JavaScript**.
 
---
 
## 1. Business Problem
 
**NovaRetail**, a fictional 3,000-employee retail company, keeps many IT documents: VPN instructions, password rules, MFA policy, software installation rules, troubleshooting guides and service-desk runbooks.
 
Employees still raise repetitive tickets because:
 
- They do not know where the correct document is.
- Keyword search returns too many results.
- A normal chatbot may hallucinate.
- Internal documents can be incomplete or outdated.
- Some questions need current vendor information from the web.
 
### Goal
 
Build an IT Support Copilot that:
 
1. Searches trusted private knowledge first.
2. Checks whether the retrieved evidence is good enough.
3. Uses web search only when private knowledge is insufficient.
4. Rewrites weak queries and retries.
5. Generates grounded answers.
6. Shows the decision path for transparency and debugging.
7. Lets authorized staff add new company documents.
 
---
 
## 2. Architecture
 
```text
Employee
   ↓
HTML/CSS/JavaScript UI
   ↓  POST /api/chat
FastAPI
   ↓
LangGraph (agentic control)
   ├── Private KB: Gemini embeddings + Pinecone
   └── Web search: Tavily
   ↓
Groq LLM (grounded answer)
```
 
---
 
## 3. Agentic RAG Workflow
 
```text
Question
   ↓
[1] Route Question
   ├── Greeting / simple chat ─────────────→ Direct Answer
   └── IT support question
                ↓
[2] Retrieve from Private Pinecone KB
                ↓
[3] Grade Private Evidence
       ┌────────┴────────┐
     GOOD               WEAK
       │                 │
       ▼                 ▼
Generate from KB    [4] Tavily Web Search
                         ↓
                  [5] Grade Web Evidence
                    ┌────┴─────┐
                  GOOD        WEAK
                    │          │
                    ▼          ▼
              Generate Web  [6] Rewrite Query
                               ↓
                         Retry Private KB
                               ↓
                        Max retry reached?
                               ↓
                    Insufficient Evidence
```
 
Normal RAG runs `Question → Retrieve → Generate`. This project also routes, evaluates evidence, chooses a source, rewrites and retries.
 
---
 
## 4. Technology Stack
 
| Layer | Technology | Purpose |
|---|---|---|
| Agent workflow | LangGraph | Stateful routing and conditional decisions |
| LLM | Groq | Routing, grading, rewriting, answer generation |
| Embeddings | Google `gemini-embedding-2` | Hosted 768-dimensional embeddings |
| Vector DB | Pinecone | Private enterprise knowledge base |
| External search | Tavily | Fallback when the KB is insufficient |
| API | FastAPI | Backend and REST endpoints |
| Frontend | HTML/CSS/JavaScript | Employee-facing interface |
| Audit | SQLite | Decision-path logging |
| Packaging | Docker | Reproducible builds |
| Hosting | Render | Web service deployment |
 
---
 
## 5. Project Structure
 
```text
enterprise-agentic-rag/
├── app/
│   ├── api/routes.py              # Chat, health and ingestion APIs
│   ├── core/
│   │   ├── config.py              # Environment configuration
│   │   └── logging.py             # Logging configuration
│   ├── rag/
│   │   ├── state.py               # LangGraph state + structured decisions
│   │   ├── vectorstore.py         # Pinecone + Gemini embeddings
│   │   └── workflow.py            # Agentic RAG graph
│   ├── services/
│   │   ├── audit.py               # SQLite query audit
│   │   └── ingestion.py           # PDF/TXT/MD/DOCX loading + chunking
│   └── main.py                    # FastAPI application
├── data/sample_kb/
│   ├── company_it_handbook.md
│   └── service_desk_runbook.md
├── static/
│   ├── css/style.css
│   └── js/app.js
├── templates/index.html
├── tests/test_ingestion.py
├── uploads/
├── .env.example
├── Dockerfile
├── ingest_sample_kb.py
├── requirements.txt
├── run.py
└── README.md
```
 
---
 
## 6. Local Setup
 
**Requirements:** Python 3.12, plus API keys for Google AI Studio, Groq, Pinecone and Tavily.
 
### Step 1: Create a virtual environment
 
```bash
python -m venv venv
```
 
Windows: `venv\Scripts\activate`
macOS/Linux: `source venv/bin/activate`
 
### Step 2: Install dependencies
 
```bash
pip install -r requirements.txt
```
 
### Step 3: Configure environment
 
Create `.env` in the project root:
 
```env
# API keys
GOOGLE_API_KEY=your_google_api_key
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
PINECONE_API_KEY=your_pinecone_api_key
 
# Pinecone
PINECONE_INDEX_NAME=fde-it-support-rag
PINECONE_NAMESPACE=gemini
 
# Models
GROQ_MODEL=openai/gpt-oss-20b
EMBEDDING_MODEL=gemini-embedding-2
 
# Security and app
ADMIN_API_KEY=change-me-in-production
APP_ENV=development
```
 
| Variable | Purpose | Required |
|---|---|---|
| `GOOGLE_API_KEY` | Gemini embeddings | Yes |
| `GROQ_API_KEY` | LLM calls | Yes |
| `TAVILY_API_KEY` | Web search | Yes |
| `PINECONE_API_KEY` | Vector database | Yes |
| `PINECONE_INDEX_NAME` | Index name (must be 768-dimensional) | Optional |
| `PINECONE_NAMESPACE` | Document isolation | Optional |
| `GROQ_MODEL` | Groq model ID | Optional |
| `EMBEDDING_MODEL` | Set to `gemini-embedding-2` | Yes |
| `ADMIN_API_KEY` | Protects document ingestion | Set before deploying |
| `APP_ENV` | `development` or `production` | Optional |
 
Never commit `.env`. Use a long random value for `ADMIN_API_KEY` in production.
 
### Step 4: Load sample knowledge
 
```bash
python ingest_sample_kb.py
```
 
```text
Documents → Load → Chunk → Gemini Embeddings → Pinecone
```
 
If you change the embedding model, re-ingest all documents. Vectors from different models are not compatible.
 
### Step 5: Run
 
```bash
python run.py
```
 
App: `http://127.0.0.1:8000`
API docs: `http://127.0.0.1:8000/docs`
 
---
 
## 7. Deployment on Render
 
1. Push the repository to GitHub.
2. On Render, choose **New → Web Service** and select the repository.
3. Use these settings:
 
| Setting | Value |
|---|---|
| Language | Python 3 |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
 
4. Add the variables from `.env`, plus `PYTHON_VERSION=3.12.7`.
5. Deploy and check `/api/health`.
 
**Free plan limits:** the service sleeps after 15 minutes without traffic. Local files, including the SQLite audit log and uploaded originals, are lost on restart or redeploy. Vectors stored in Pinecone remain.
 
---
 
## 8. Demo Scenarios
 
| Demo | Question | Expected path |
|---|---|---|
| Private KB | How do I connect to the company VPN from home? | KB → GOOD → KB answer |
| Company policy | Can IT support ask me to share my MFA code? | KB → GOOD → KB answer |
| Current information | What is the latest Microsoft Teams outage guidance? | KB → WEAK → Web → Web answer |
| Query rewrite | My work communication app is acting strange after the new update. What should I do? | May rewrite and retry |
| Direct chat | Hello! | Router → Direct answer |
 
---
 
## 9. Document Upload
 
Use **Add Company Document** in the sidebar with your `ADMIN_API_KEY`. Supported types: `.pdf`, `.txt`, `.md`, `.docx`.
 
```text
Upload → Validate → Load → Chunk → Embed → Index in Pinecone
```
 
---
 
## 10. API Endpoints
 
### `GET /api/health`
 
Health check.
 
### `POST /api/chat`
 
Request:
 
```json
{ "question": "How do I reset my company password?" }
```
 
Response:
 
```json
{
  "answer": "...",
  "source_used": "private_kb",
  "trace": [
    "Router → KB",
    "Private KB retrieval → 4 chunks",
    "KB evidence grade → GOOD",
    "Answer generation → PRIVATE KB"
  ],
  "citations": []
}
```
 
### `POST /api/ingest`
 
Protected by the `X-Admin-Key` header. Uploads a document and adds its chunks to Pinecone.
 
