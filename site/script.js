async function fetchUser(userId, fetchImpl = fetch) {
  const res = await fetchImpl(`${window.API_URL}?userId=${encodeURIComponent(userId)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}
if (typeof document !== "undefined") {
  document.getElementById("lookup").addEventListener("submit", async (e) => {
    e.preventDefault();
    const out = document.getElementById("result");
    out.textContent = "Loading...";
    try {
      out.textContent = JSON.stringify(await fetchUser(document.getElementById("userId").value), null, 2);
    } catch (err) {
      out.textContent = "Error: " + err.message;
    }
  });
}
if (typeof module !== "undefined") module.exports = { fetchUser };
