const chatForm = document.querySelector("#chat-form");
const questionInput = document.querySelector("#question");
const sendButton = document.querySelector("#send-button");
const messages = document.querySelector("#messages");
const welcome = document.querySelector("#welcome");
const charCount = document.querySelector("#char-count");
const uploadForm = document.querySelector("#upload-form");
const uploadButton = document.querySelector("#upload-button");
const uploadStatus = document.querySelector("#upload-status");
const fileInput = document.querySelector("#document-file");
const fileName = document.querySelector("#file-name");

function appendMessage(role, text) {
  const message = document.createElement("article");
  message.className = `message ${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "✦";
    avatar.setAttribute("aria-hidden", "true");
    message.append(avatar);
  }

  const body = document.createElement("div");
  body.className = "message-body";
  const label = document.createElement("div");
  label.className = "message-label";
  label.textContent = role === "user" ? "YOU" : "NORTHSTAR · IT COPILOT";
  const content = document.createElement("div");
  content.className = "message-text";
  content.textContent = text;
  body.append(label, content);
  message.append(body);
  messages.append(message);
  message.scrollIntoView({ behavior: "smooth", block: "nearest" });
  return { message, body, content };
}

function appendAnswerDetails(body, result, originalQuestion) {
  const meta = document.createElement("div");
  meta.className = "message-meta";
  const source = document.createElement("span");
  source.className = "source-pill";
  const sourceName = result.source_used || "answer";
  source.textContent = ({
    private_kb: "Company knowledge base",
    web_search: "Web search",
    web: "Web search",
    direct: "Direct response",
    insufficient_evidence: "Evidence unavailable",
  })[sourceName] || sourceName.replaceAll("_", " ");
  if (sourceName === "web" || sourceName === "web_search") source.classList.add("web");
  if (sourceName === "direct") source.classList.add("direct");
  meta.append(source);
  body.append(meta);

  if (Array.isArray(result.citations) && result.citations.length) {
    const citationList = document.createElement("div");
    citationList.className = "citation-list";
    for (const citation of result.citations) {
      const title = citation.title || citation.url || "Source";
      if (citation.url && ["http:", "https:"].includes(new URL(citation.url, window.location.href).protocol)) {
        const link = document.createElement("a");
        link.className = "citation-link";
        link.href = citation.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = title;
        citationList.append(link);
      } else {
        const label = document.createElement("span");
        label.className = "citation-link";
        label.textContent = title;
        citationList.append(label);
      }
    }
    body.append(citationList);
  }

  if (Array.isArray(result.trace) && result.trace.length) {
    const details = document.createElement("details");
    details.className = "trace-details";
    const summary = document.createElement("summary");
    summary.textContent = "How this answer was prepared";
    const steps = document.createElement("ol");
    for (const traceStep of result.trace) {
      const item = document.createElement("li");
      item.textContent = traceStep;
      steps.append(item);
    }
    details.append(summary, steps);
    body.append(details);
  }

  if (result.rewritten_query && result.rewritten_query !== originalQuestion) {
    const rewritten = document.createElement("div");
    rewritten.className = "rewritten-query";
    rewritten.textContent = `Search refined to: ${result.rewritten_query}`;
    body.append(rewritten);
  }
}

async function submitQuestion(question) {
  const text = question.trim();
  if (text.length < 2 || sendButton.disabled) return;

  welcome.hidden = true;
  appendMessage("user", text);
  const assistant = appendMessage("assistant", "");
  const loading = document.createElement("div");
  loading.className = "loading-dots";
  loading.setAttribute("role", "status");
  loading.setAttribute("aria-label", "Finding an answer");
  for (let index = 0; index < 3; index += 1) loading.append(document.createElement("i"));
  assistant.content.append(loading);
  sendButton.disabled = true;
  questionInput.disabled = true;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: text }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || `Request failed (${response.status})`);
    assistant.content.textContent = result.answer || "The assistant returned an empty answer.";
    appendAnswerDetails(assistant.body, result, text);
  } catch (error) {
    assistant.content.textContent = `Sorry, I couldn't get an answer. ${error.message}`;
    assistant.content.classList.add("request-error");
  } finally {
    sendButton.disabled = false;
    questionInput.disabled = false;
    questionInput.focus();
    messages.scrollTop = messages.scrollHeight;
  }
}

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = questionInput.value;
  if (question.trim().length < 2) return;
  questionInput.value = "";
  questionInput.style.height = "auto";
  charCount.textContent = "0 / 3000";
  submitQuestion(question);
});

questionInput.addEventListener("input", () => {
  charCount.textContent = `${questionInput.value.length} / 3000`;
  questionInput.style.height = "auto";
  questionInput.style.height = `${Math.min(questionInput.scrollHeight, 130)}px`;
});

questionInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

document.querySelectorAll("[data-question]").forEach((button) => {
  button.addEventListener("click", () => submitQuestion(button.dataset.question));
});

document.querySelector("#reset-chat").addEventListener("click", () => {
  messages.replaceChildren();
  welcome.hidden = false;
  questionInput.value = "";
  questionInput.focus();
  questionInput.dispatchEvent(new Event("input"));
});

fileInput.addEventListener("change", () => {
  fileName.textContent = fileInput.files[0]?.name || "Choose a file";
});

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = fileInput.files[0];
  if (!file) {
    showUploadStatus("Choose a document to upload.", "error");
    return;
  }

  const formData = new FormData();
  formData.append("file", file);
  uploadButton.disabled = true;
  uploadButton.textContent = "Indexing…";
  showUploadStatus("Uploading and indexing your document…");
  try {
    const response = await fetch("/api/ingest", {
      method: "POST",
      headers: { "x-admin-key": document.querySelector("#admin-key").value },
      body: formData,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || `Upload failed (${response.status})`);
    showUploadStatus(`${result.file} added · ${result.chunks} text chunks indexed.`, "success");
    uploadForm.reset();
    fileName.textContent = "Choose a file";
  } catch (error) {
    showUploadStatus(error.message, "error");
  } finally {
    uploadButton.disabled = false;
    uploadButton.textContent = "Add to knowledge base";
  }
});

function showUploadStatus(message, state = "") {
  uploadStatus.textContent = message;
  uploadStatus.className = `upload-note${state ? ` ${state}` : ""}`;
}

async function checkHealth() {
  const indicator = document.querySelector("#health-indicator");
  const label = document.querySelector("#health-label");
  try {
    const response = await fetch("/api/health");
    const result = await response.json();
    if (!response.ok) throw new Error(`Health check failed (${response.status})`);
    indicator.className = "status-indicator online";
    label.textContent = "Service operational";
    label.title = result.service || "Service operational";
  } catch {
    indicator.className = "status-indicator offline";
    label.textContent = "Service unavailable";
  }
}

checkHealth();
