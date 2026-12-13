/* Lab only: make problems visible on the phone instead of "nothing happens" (12-13: restore on Android).
   - Picking a backup file shows its name and size right away, so a file the phone handed over empty is obvious.
   - Any script error shows as a toast with its words, so a screenshot tells Claude what broke. */
(function () {
  document.addEventListener("change", (e) => {
    const f = e.target && e.target.id === "restoreFile" && e.target.files && e.target.files[0];
    if (!f) return;
    const mb = (f.size / 1048576).toFixed(1);
    toast(f.size ? `Reading ${f.name} (${mb} MB)…` : `The phone handed over ${f.name || "the file"} empty (0 bytes). Open the lab in Chrome itself and try again.`);
  }, true);
  const show = (m) => { try { toast("Lab error: " + String(m).slice(0, 160)); } catch (x) { /* toast not ready */ } };
  window.addEventListener("error", (e) => show(e.message || e.error));
  window.addEventListener("unhandledrejection", (e) => show((e.reason && (e.reason.message || e.reason)) || "unknown"));
})();
