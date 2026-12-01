// Nodyo bölümleri: Nodyo Erişimi (başvurular + izinli liste) ve Nodyo Görüşmeleri.
// admin.js'ten bağımsızdır; diğer sekmeler tıklanınca kendi görünümlerini kapatır.
(function(){
  const CSRF = document.querySelector('meta[name="csrf-token"]').content;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fmt = v => v ? new Date(v).toLocaleString("tr-TR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "-";
  const initials = n => String(n||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toLocaleUpperCase("tr-TR");
  const $ = id => document.getElementById(id);
  const norm = v => String(v || "").toLocaleLowerCase("tr-TR");

  const views = ["nodyoView","nodyoMeetView"].map(id => $(id));
  const tabs = {nodyoTab:"nodyoView", nodyoMeetTab:"nodyoMeetView"};
  const ACCESS = {pending:["pending","Bekliyor"], approved:["approved","Onaylı"], rejected:["rejected","Reddedildi"]};
  let members = [], allow = [], editingRef = null;

  async function call(path, options = {}){
    const r = await fetch("/api" + path, {credentials:"same-origin", ...options,
      headers:{"Accept":"application/json","X-CSRF-Token":CSRF, ...(options.headers || {})}});
    if(r.status === 401){ location.href = "/yonetim/login.php"; throw new Error("Oturum süresi doldu."); }
    const d = await r.json().catch(() => ({}));
    if(!r.ok){ const err = new Error(d.message || "İşlem tamamlanamadı."); err.errors = d.errors || {}; throw err; }
    return d;
  }
  const json = body => ({headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)});
  function toast(message){
    const t = $("toast"); t.textContent = message; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 4500);
  }

  // ---- Başvurular ----
  function renderMembers(){
    const q = norm($("nodyoSearchInput").value.trim()), f = $("nodyoAccessFilter").value;
    const list = members.filter(m => (!f || m.access_status === f) && (!q || norm(m.full_name + " " + m.email).includes(q)));
    $("nodyoCount").textContent = members.filter(m => m.access_status === "pending").length;
    $("nodyoRows").innerHTML = list.map(m => {
      const [cls, label] = ACCESS[m.access_status] || ACCESS.pending;
      const actions = m.access_status === "pending"
        ? `<button class="edit-btn" data-nodyo-decide="approve" data-id="${esc(m.id)}">Onayla</button>
           <button class="delete-btn" data-nodyo-decide="reject" data-id="${esc(m.id)}">Reddet</button>`
        : `<button class="delete-btn" data-nodyo-delete="${esc(m.id)}">Sil</button>`;
      return `<tr>
        <td>${fmt(m.created_at)}</td>
        <td><div class="person"><div class="avatar">${esc(initials(m.full_name))}</div><div><strong>${esc(m.full_name)}</strong><small>${esc(m.id)}</small></div></div></td>
        <td>${esc(m.email)}</td>
        <td><span class="status ${cls}">${label}</span></td>
        <td>${m.decided_at ? esc(fmt(m.decided_at)) + "<small style='display:block'>" + esc(m.decided_by || "") + "</small>" : "-"}</td>
        <td>${fmt(m.last_sso_at)}</td>
        <td>${m.sso_count}</td>
        <td><div class="row-actions">${actions}</div></td>
      </tr>`;
    }).join("");
    $("nodyoEmptyState").style.display = list.length ? "none" : "block";
  }
  async function loadMembers(){
    try{ members = await call("/nodyo-members"); renderMembers(); }catch(err){ toast(err.message); }
  }

  // ---- İzinli liste ----
  function renderAllow(){
    const q = norm($("allowSearchInput").value.trim()), f = $("allowStatusFilter").value;
    const list = allow.filter(a => (!f || a.status === f) && (!q || norm([a.full_name, a.company, a.title, a.email].join(" ")).includes(q)));
    $("allowRows").innerHTML = list.map(a => `<tr>
      <td><div class="person"><div class="avatar">${esc(initials(a.full_name))}</div><div><strong>${esc(a.full_name)}</strong><small>${esc(a.id)}</small></div></div></td>
      <td>${esc(a.company || "-")}<small style="display:block;color:var(--muted)">${esc(a.title)}</small></td>
      <td>${esc(a.email)}</td>
      <td><span class="status ${a.status === "active" ? "approved" : "rejected"}">${a.status === "active" ? "Active" : "Inactive"}</span></td>
      <td>${esc({import:"Excel", manual:"Elle", approval:"Başvuru onayı"}[a.source] || a.source)}</td>
      <td><div class="row-actions">
        <button class="edit-btn" data-allow-edit="${esc(a.id)}">Düzenle</button>
        <button class="edit-btn" data-allow-toggle="${esc(a.id)}">${a.status === "active" ? "Pasife al" : "Aktifleştir"}</button>
        <button class="delete-btn" data-allow-delete="${esc(a.id)}">Sil</button>
      </div></td></tr>`).join("");
    $("allowEmptyState").style.display = list.length ? "none" : "block";
  }
  async function loadAllow(){
    try{ allow = await call("/nodyo-allowlist"); renderAllow(); }catch(err){ toast(err.message); }
  }

  const form = $("allowForm");
  function showAllowPanel(which){ // "list" | "form" | "bulk"
    $("allowListCard").hidden = which !== "list";
    $("allowFormPanel").hidden = which !== "form";
    $("allowBulkPanel").hidden = which !== "bulk";
  }
  function clearErrors(){
    form.querySelectorAll(".field-msg").forEach(n => n.remove());
    form.querySelectorAll(".has-error").forEach(n => n.classList.remove("has-error"));
  }
  function openForm(entry){
    clearErrors(); form.reset();
    editingRef = entry ? entry.id : null;
    if(entry) Object.keys(entry).forEach(k => { if(form.elements[k]) form.elements[k].value = entry[k] ?? ""; });
    $("allowFormTitle").textContent = entry ? "Kişiyi Düzenle" : "Kişi Ekle";
    showAllowPanel("form"); form.elements.full_name.focus();
  }
  form.addEventListener("submit", async e => {
    e.preventDefault(); clearErrors();
    const body = Object.fromEntries(new FormData(form));
    try{
      await call(editingRef ? "/nodyo-allowlist/" + encodeURIComponent(editingRef) : "/nodyo-allowlist", {method: editingRef ? "PUT" : "POST", ...json(body)});
      toast("Kaydedildi."); showAllowPanel("list"); loadAllow();
    }catch(err){
      Object.entries(err.errors || {}).forEach(([k, msg]) => {
        const f = form.elements[k]; if(!f) return;
        f.parentElement.classList.add("has-error");
        const m = document.createElement("span"); m.className = "field-msg"; m.textContent = msg; f.parentElement.appendChild(m);
      });
      toast(err.message);
    }
  });
  $("allowBulkForm").addEventListener("submit", async e => {
    e.preventDefault();
    const lines = e.target.elements.bulk.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let added = 0, skipped = [];
    for(const line of lines){
      const [full_name = "", email = "", company = "", title = ""] = line.split(/[\t,;]/).map(x => x.trim());
      try{ await call("/nodyo-allowlist", {method:"POST", ...json({full_name, email, company, title, status:"active"})}); added++; }
      catch(err){ skipped.push(email || line); }
    }
    toast(`${added} kişi eklendi` + (skipped.length ? `, ${skipped.length} satır atlandı (geçersiz ya da listede var): ${skipped.slice(0,3).join(", ")}${skipped.length > 3 ? "…" : ""}` : "."));
    if(!skipped.length){ e.target.reset(); showAllowPanel("list"); }
    loadAllow();
  });

  function setPane(name){
    $("nodyoAccessPane").hidden = name !== "access";
    $("nodyoListPane").hidden = name !== "list";
    $("nodyoPaneAccessBtn").classList.toggle("is-on", name === "access");
    $("nodyoPaneListBtn").classList.toggle("is-on", name === "list");
    if(name === "list"){ showAllowPanel("list"); loadAllow(); } else loadMembers();
  }
  $("nodyoPaneAccessBtn").addEventListener("click", () => setPane("access"));
  $("nodyoPaneListBtn").addEventListener("click", () => setPane("list"));
  $("allowNewButton").addEventListener("click", () => openForm(null));
  $("allowBulkButton").addEventListener("click", () => showAllowPanel("bulk"));
  $("allowCancelButton").addEventListener("click", () => showAllowPanel("list"));
  $("allowBulkCancel").addEventListener("click", () => showAllowPanel("list"));
  ["nodyoSearchInput","nodyoAccessFilter"].forEach(id => $(id).addEventListener("input", renderMembers));
  ["allowSearchInput","allowStatusFilter"].forEach(id => $(id).addEventListener("input", renderAllow));

  document.addEventListener("click", async e => {
    const t = e.target.closest("button"); if(!t) return;
    try{
      if(t.dataset.nodyoDecide){
        const m = members.find(x => x.id === t.dataset.id); if(!m) return;
        const approve = t.dataset.nodyoDecide === "approve";
        const msg = approve
          ? `${m.full_name} (${m.email}) izinli listeye eklenecek ve giriş bağlantısı e-postayla gönderilecek. Onaylıyor musunuz?`
          : `${m.full_name} başvurusu reddedilecek (kişiye e-posta gitmez). Emin misiniz?`;
        if(!confirm(msg)) return;
        const r = await call(`/nodyo-members/${encodeURIComponent(m.id)}/${t.dataset.nodyoDecide}`, {method:"POST"});
        Object.assign(m, r);
        toast(approve ? (r.email_status === "sent" ? "Onaylandı, giriş bağlantısı gönderildi." : "Onaylandı ancak e-posta gönderilemedi.") : "Reddedildi.");
        renderMembers(); if(approve) loadAllow();
      }else if(t.dataset.nodyoDelete){
        const id = t.dataset.nodyoDelete;
        if(!confirm(`${id} numaralı kaydı silmek istediğinize emin misiniz?`)) return;
        await call("/nodyo-members/" + encodeURIComponent(id), {method:"DELETE"});
        members = members.filter(m => m.id !== id); renderMembers();
      }else if(t.dataset.allowEdit){
        openForm(allow.find(a => a.id === t.dataset.allowEdit));
      }else if(t.dataset.allowToggle){
        const a = allow.find(x => x.id === t.dataset.allowToggle); if(!a) return;
        const status = a.status === "active" ? "inactive" : "active";
        await call("/nodyo-allowlist/" + encodeURIComponent(a.id), {method:"PUT", ...json({...a, status})});
        a.status = status; renderAllow();
      }else if(t.dataset.allowDelete){
        const a = allow.find(x => x.id === t.dataset.allowDelete); if(!a) return;
        if(!confirm(`${a.full_name} (${a.email}) izinli listeden silinecek. Emin misiniz?`)) return;
        await call("/nodyo-allowlist/" + encodeURIComponent(a.id), {method:"DELETE"});
        allow = allow.filter(x => x.id !== a.id); renderAllow();
      }
    }catch(err){ toast(err.message); }
  });

  function showOnly(viewId){
    document.querySelectorAll("#listView,.view").forEach(v => v.classList.remove("active"));
    if(viewId) $(viewId).classList.add("active");
  }
  document.querySelectorAll(".sidebar .nav-item, .nav-item").forEach(tab => {
    tab.addEventListener("click", () => {
      const mine = tabs[tab.id];
      if(mine){
        showOnly(mine);
        document.querySelectorAll(".nav-item").forEach(t => { t.classList.toggle("is-active", t === tab); t.toggleAttribute("aria-current", t === tab); });
        if(tab.id === "nodyoTab") setPane("access");
      }else{
        views.forEach(v => v.classList.remove("active")); // diğer sekmenin kendi handler'ı kendi görünümünü açar
      }
    });
  });

  loadMembers(); // rozet (bekleyen sayısı) için
})();
