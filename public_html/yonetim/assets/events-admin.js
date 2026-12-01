// Etkinlikler bölümü (Site İçeriği). admin.js'ten bağımsızdır; diğer sekmeler tıklanınca kendi görünümlerini kapatır.
(function(){
  const CSRF = document.querySelector('meta[name="csrf-token"]').content;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeUrl = v => /^https?:\/\//i.test(String(v || "")) ? esc(v) : "#";
  const fmtDate = v => v ? new Date(v + "T00:00:00").toLocaleDateString("tr-TR",{day:"2-digit",month:"long",year:"numeric"}) : "-";
  const $ = id => document.getElementById(id);

  const tab = $("eventsTab"), view = $("eventsView"), form = $("eventForm");
  let events = [], editingId = null;

  async function call(path, options = {}){
    const r = await fetch("/api" + path, {credentials:"same-origin", ...options,
      headers:{"Accept":"application/json","X-CSRF-Token":CSRF, ...(options.headers || {})}});
    if(r.status === 401){ location.href = "/yonetim/login.php"; throw new Error("Oturum süresi doldu."); }
    const d = await r.json().catch(() => ({}));
    if(!r.ok){ const err = new Error(d.message || "İşlem tamamlanamadı."); err.errors = d.errors || {}; throw err; }
    return d;
  }

  function toast(message){
    const t = $("toast"); t.textContent = message; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 4500);
  }

  function render(){
    $("eventCount").textContent = events.length;
    $("eventRows").innerHTML = events.map(ev => `
      <tr>
        <td>${esc(fmtDate(ev.event_date))}${ev.end_date ? " – " + esc(fmtDate(ev.end_date)) : ""}${ev.is_past ? '<small style="display:block;color:var(--muted)">Geçmiş etkinlik</small>' : ""}</td>
        <td><strong>${esc(ev.title)} ${esc(ev.title_accent)}</strong><small style="display:block;color:var(--muted)">${esc(ev.subtitle)}</small></td>
        <td>${ev.register_url ? `<a href="${safeUrl(ev.register_url)}" target="_blank" rel="noopener noreferrer">Bağlantıyı aç</a>` : "-"}</td>
        <td><div class="event-row-actions">
          <button class="edit-btn" data-event-edit="${esc(ev.id)}">Düzenle</button>
          <button class="delete-btn" data-event-delete="${esc(ev.id)}">Kaldır</button>
        </div></td>
      </tr>`).join("");
    $("eventEmptyState").style.display = events.length ? "none" : "block";
  }

  function clearErrors(){
    form.querySelectorAll(".field-msg").forEach(n => n.remove());
    form.querySelectorAll(".has-error").forEach(n => n.classList.remove("has-error"));
  }

  function openForm(ev){
    clearErrors();
    editingId = ev ? ev.id : null;
    form.reset();
    if(ev) Object.keys(ev).forEach(k => { if(form.elements[k]) form.elements[k].value = ev[k] ?? ""; });
    $("eventFormTitle").textContent = ev ? "Etkinliği Düzenle" : "Yeni Etkinlik";
    $("eventListCard").hidden = true;
    $("eventFormPanel").hidden = false;
    $("eventNewButton").hidden = true;
    form.elements.event_date.focus();
  }

  function closeForm(){
    $("eventFormPanel").hidden = true;
    $("eventListCard").hidden = false;
    $("eventNewButton").hidden = false;
    editingId = null;
  }

  async function load(){
    try{ events = await call("/events"); render(); }
    catch(err){ toast(err.message); }
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    clearErrors();
    const body = Object.fromEntries(new FormData(form).entries());
    const btn = $("eventSaveButton");
    btn.disabled = true;
    try{
      await call(editingId ? "/events/" + encodeURIComponent(editingId) : "/events", {
        method: editingId ? "PUT" : "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(body)
      });
      toast(editingId ? "Etkinlik güncellendi." : "Etkinlik eklendi.");
      closeForm();
      await load();
    }catch(err){
      Object.entries(err.errors || {}).forEach(([name, msg]) => {
        const field = form.elements[name]; if(!field) return;
        const label = field.closest("label"); label.classList.add("has-error");
        const note = document.createElement("span"); note.className = "field-msg"; note.textContent = msg; label.appendChild(note);
      });
      toast(err.message);
    }finally{ btn.disabled = false; }
  });

  $("eventNewButton").addEventListener("click", () => openForm(null));
  $("eventCancelButton").addEventListener("click", closeForm);

  document.addEventListener("click", async e => {
    const edit = e.target.closest("[data-event-edit]");
    if(edit){ openForm(events.find(x => x.id === edit.dataset.eventEdit)); return; }
    const del = e.target.closest("[data-event-delete]");
    if(!del) return;
    const ev = events.find(x => x.id === del.dataset.eventDelete);
    if(!ev || !confirm(`"${ev.title} ${ev.title_accent}" etkinliğini sitedeki listeden kaldırmak istediğinize emin misiniz?`)) return;
    try{ await call("/events/" + encodeURIComponent(ev.id), {method:"DELETE"}); toast("Etkinlik kaldırıldı."); await load(); }
    catch(err){ toast(err.message); }
  });

  // Diğer sekmeler kendi görünümlerini açar; bu sekme yalnızca kendi görünümünü gösterir.
  document.querySelectorAll(".nav-item").forEach(t => {
    t.addEventListener("click", () => {
      if(t !== tab){ view.classList.remove("active"); tab.classList.remove("is-active"); tab.removeAttribute("aria-current"); return; }
      document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
      view.classList.add("active");
      document.querySelectorAll(".nav-item").forEach(n => { n.classList.toggle("is-active", n === tab); n.toggleAttribute("aria-current", n === tab); });
      closeForm();
      load();
    });
  });

  load(); // rozet sayısı için
})();
