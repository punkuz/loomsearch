const form = document.getElementById("search-form");
const input = document.getElementById("q");
const results = document.getElementById("results");
const status = document.getElementById("status");

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function highlight(text, regexSource) {
  const safe = escapeHtml(text);
  try {
    const re = new RegExp(regexSource, "gi");
    return safe.replace(re, (m) => `<mark>${m}</mark>`);
  } catch {
    return safe;
  }
}

async function runSearch(q) {
  status.textContent = "Searching…";
  results.innerHTML = "";
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (!res.ok) {
      status.textContent = `Error: ${data.error}`;
      return;
    }
    status.textContent =
      `${data.matches.length} matches · scanned ${data.scannedFiles}/${data.candidateFiles} candidate files · ${data.ms.toFixed(2)} ms`;
    if (data.matches.length === 0) {
      results.innerHTML = `<div class="empty">No matches.</div>`;
      return;
    }
    results.innerHTML = data.matches
      .map(
        (m) => `
      <div class="result">
        <div class="loc">${escapeHtml(m.file)}:${m.line}:${m.column}</div>
        <div class="line">${highlight(m.text, q)}</div>
      </div>`
      )
      .join("");
  } catch (e) {
    status.textContent = `Request failed: ${e}`;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (q) runSearch(q);
});
