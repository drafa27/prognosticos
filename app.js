// 1) Cria um projeto em supabase.com e substitui os dois valores abaixo.
// Usa apenas a chave pública (anon/publishable) no browser. Nunca coloques a service_role aqui.
const SUPABASE_URL = "https://htgglkqpwjqddavfvvqg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_n9UKFMH0Ul8h2hG6qeQzgw_Hts1OBS2";

const configured = !SUPABASE_URL.includes("COLOCA_AQUI") && !SUPABASE_ANON_KEY.includes("COLOCA_AQUI");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
let authMode = "login";
let currentUser = null;
let selectedSport = "Futebol";
let currentPicks = [];

function message(id, text, error = false) {
  const el = $(id); el.textContent = text; el.style.color = error ? "var(--danger)" : "var(--accent)";
}
function show(el, yes = true) { el.classList.toggle("hidden", !yes); }
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function dateText(value) {
  if (!value) return "Data por confirmar";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("pt-PT", { dateStyle:"medium", timeStyle:"short" });
}
function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll("[data-auth]").forEach(b => b.classList.toggle("active", b.dataset.auth === mode));
  $("auth-submit").textContent = mode === "login" ? "Entrar" : "Criar conta";
  $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
  message("auth-message", "");
}
async function loadPicks(sport, admin = false) {
  if (!db) return;
  let query = db.from("picks").select("*").eq("sport", sport).order("event_at", { ascending:true, nullsFirst:false }).order("created_at", { ascending:false });
  if (!admin) query = query.eq("status", "published");
  const { data, error } = await query;
  if (error) { console.error(error); return []; }
  return data || [];
}
function renderPicks(picks) {
  $("picks-title").textContent = selectedSport;
  $("picks-eyebrow").textContent = selectedSport.toUpperCase() + " · ANÁLISES";
  $("picks-list").innerHTML = picks.length ? picks.map(p => `
    <article class="pick-card">
      <div class="pick-meta"><span>${escapeHTML(p.competition || selectedSport)}</span><span>${escapeHTML(dateText(p.event_at))}</span></div>
      <h3>${escapeHTML(p.event_name)}</h3>
      <div class="market">${escapeHTML(p.market)}${p.odds ? " · Odd " + escapeHTML(p.odds) : ""}</div>
      <p class="analysis">${escapeHTML(p.analysis)}</p>
    </article>`).join("") : `<div class="empty">Ainda não há prognósticos publicados para ${escapeHTML(selectedSport.toLowerCase())}.</div>`;
}
function renderAdmin(picks) {
  $("admin-picks").innerHTML = picks.length ? picks.map(p => `
    <div class="admin-pick">
      <strong>${escapeHTML(p.event_name)}</strong>
      <small>${escapeHTML(p.sport)} · ${escapeHTML(p.market)} · ${p.status === "published" ? "Publicado" : "Rascunho"}</small>
      <div class="admin-pick-actions">
        <button class="button button-outline" data-edit="${p.id}">Editar</button>
        ${p.status === "published" ? `<button class="button button-quiet" data-unpublish="${p.id}">Retirar</button>` : `<button class="button button-primary" data-publish="${p.id}">Publicar</button>`}
        <button class="button button-quiet" data-delete="${p.id}">Apagar</button>
      </div>
    </div>`).join("") : `<div class="empty">Ainda não criaste prognósticos.</div>`;
}
async function refreshAdmin() {
  const { data, error } = await db.from("picks").select("*").order("created_at", { ascending:false });
  if (error) { message("admin-message", error.message, true); return; }
  currentPicks = data || []; renderAdmin(currentPicks);
}
async function refreshPublic() {
  const picks = await loadPicks(selectedSport);
  renderPicks(picks);
}
async function showApp() {
  show($("auth-view"), false);
  show($("app-view"), true);
  show($("logout-btn"), true);
  $("session-label").textContent = currentUser?.email || "";

  const { data: profile, error } = await db
    .from("profiles")
    .select("role")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (error) {
    console.error("Erro ao consultar perfil:", error);
  }

  console.log("Perfil recebido:", profile);

  const isAdmin = profile?.role === "admin";
  show($("admin-open"), isAdmin);
  show($("admin-view"), false);
  show($("picks-section"), false);
  document.querySelector(".sport-grid").classList.remove("hidden");
}
async function showAuth() {
  show($("auth-view"), true); show($("app-view"), false); show($("logout-btn"), false);
  $("session-label").textContent = "";
}
async function signOut() {
  if (db) await db.auth.signOut();
  currentUser = null; showAuth();
}
function resetPickForm() {
  $("pick-form").reset(); $("pick-id").value = ""; $("form-title").textContent = "Novo prognóstico";
}
function fillPickForm(p) {
  $("pick-id").value = p.id; $("pick-sport").value = p.sport; $("pick-event").value = p.event_name;
  $("pick-competition").value = p.competition || ""; $("pick-market").value = p.market; $("pick-odds").value = p.odds || "";
  $("pick-analysis").value = p.analysis; $("pick-start").value = p.event_at ? new Date(p.event_at).toISOString().slice(0,16) : "";
  $("form-title").textContent = "Editar prognóstico";
  window.scrollTo({top:$("admin-view").offsetTop,behavior:"smooth"});
}
async function savePick(status) {
  if (!db || !currentUser) return;
  const id = $("pick-id").value;
  const payload = {
    sport:$("pick-sport").value, event_name:$("pick-event").value.trim(),
    competition:$("pick-competition").value.trim() || null, market:$("pick-market").value.trim(),
    odds:$("pick-odds").value ? Number($("pick-odds").value) : null,
    analysis:$("pick-analysis").value.trim(),
    event_at:$("pick-start").value ? new Date($("pick-start").value).toISOString() : null,
    status, created_by:currentUser.id
  };
  if (!payload.event_name || !payload.market || !payload.analysis) { message("admin-message","Preenche jogo, mercado e análise.",true); return; }
  let result;
  if (id) result = await db.from("picks").update({...payload, updated_at:new Date().toISOString()}).eq("id",id);
  else result = await db.from("picks").insert(payload);
  if (result.error) { message("admin-message",result.error.message,true); return; }
  message("admin-message",status === "published" ? "Prognóstico publicado." : "Rascunho guardado.");
  resetPickForm(); await refreshAdmin(); await refreshPublic();
}
async function updatePickStatus(id, status) {
  const { error } = await db.from("picks").update({status,updated_at:new Date().toISOString()}).eq("id",id);
  if (error) { message("admin-message",error.message,true); return; }
  await refreshAdmin(); await refreshPublic();
}
async function init() {
  if (!configured) show($("setup-notice"), true);
  document.querySelectorAll("[data-auth]").forEach(b => b.addEventListener("click",()=>setAuthMode(b.dataset.auth)));
  $("auth-form").addEventListener("submit", async e => {
    e.preventDefault();
    if (!db) { message("auth-message","Liga primeiro o Supabase no app.js.",true); return; }
    const email = $("email").value.trim(), password = $("password").value;
    $("auth-submit").disabled = true;
    try {
      if (authMode === "login") {
        const {error} = await db.auth.signInWithPassword({email,password});
        if (error) throw error;
      } else {
        const {data,error} = await db.auth.signUp({email,password});
        if (error) throw error;
        if (!data.session) { message("auth-message","Conta criada. Confirma o email e depois inicia sessão."); return; }
      }
      message("auth-message","");
    } catch(err) { message("auth-message",err.message || "Não foi possível autenticar.",true); }
    finally { $("auth-submit").disabled = false; }
  });
  $("logout-btn").addEventListener("click",signOut);
  document.querySelectorAll("[data-sport]").forEach(b=>b.addEventListener("click",async()=>{
    selectedSport=b.dataset.sport; show($("picks-section"),true); show($("admin-view"),false); show($("picks-section"),true);
    document.querySelector(".sport-grid").classList.add("hidden"); await refreshPublic();
  }));
  $("back-dashboard").addEventListener("click",()=>{show($("picks-section"),false);document.querySelector(".sport-grid").classList.remove("hidden");});
  $("admin-open").addEventListener("click",async()=>{show($("admin-view"),true);show($("picks-section"),false);document.querySelector(".sport-grid").classList.add("hidden");await refreshAdmin();});
  $("admin-close").addEventListener("click",()=>{show($("admin-view"),false);document.querySelector(".sport-grid").classList.remove("hidden");});
  $("pick-form").addEventListener("submit",e=>{e.preventDefault();savePick("draft");});
  $("publish-btn").addEventListener("click",()=>savePick("published"));
  $("admin-picks").addEventListener("click",async e=>{
    const b=e.target.closest("button"); if(!b)return; const id=b.dataset.edit||b.dataset.publish||b.dataset.unpublish||b.dataset.delete;
    if(b.dataset.edit){const p=currentPicks.find(x=>x.id===id);if(p)fillPickForm(p);}
    if(b.dataset.publish) await updatePickStatus(id,"published");
    if(b.dataset.unpublish) await updatePickStatus(id,"draft");
    if(b.dataset.delete && confirm("Apagar este prognóstico?")){const {error}=await db.from("picks").delete().eq("id",id);if(error)message("admin-message",error.message,true);else await refreshAdmin();}
  });
  if (db) {
    const {data:{session}} = await db.auth.getSession();
    currentUser=session?.user||null;
    if(currentUser) await showApp();
    db.auth.onAuthStateChange(async(_event,session)=>{currentUser=session?.user||null;if(currentUser)await showApp();else await showAuth();});
  }
}
init();
