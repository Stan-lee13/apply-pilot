const API = "https://dlcsfvyjclanosghxycq.supabase.co/functions/v1/save-job";

async function init() {
  const tab = await chrome.tabs.query({ active: true, currentWindow: true }).then(t => t[0]);
  const stored = await chrome.storage.local.get(["token"]);
  document.getElementById("token").value = stored.token || "";
  document.getElementById("url").value = tab?.url || "";
  document.getElementById("title").value = tab?.title?.split(" - ")[0] || "";
}

document.getElementById("save").addEventListener("click", async () => {
  const btn = document.getElementById("save");
  const status = document.getElementById("status");
  const token = document.getElementById("token").value.trim();
  if (!token) { status.className = "status err"; status.textContent = "Auth token required."; return; }

  await chrome.storage.local.set({ token });
  btn.disabled = true; status.textContent = "Saving...";

  const payload = {
    title: document.getElementById("title").value,
    company: document.getElementById("company").value,
    external_url: document.getElementById("url").value,
    notes: document.getElementById("notes").value,
  };

  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await res.text());
    status.className = "status ok"; status.textContent = "✓ Saved!";
    setTimeout(() => window.close(), 1000);
  } catch (e) {
    status.className = "status err"; status.textContent = `Error: ${e.message}`;
  } finally {
    btn.disabled = false;
  }
});

init();
