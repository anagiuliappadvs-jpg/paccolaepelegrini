// ==========================================================================
// Dashboard publico (somente leitura). Le data/snapshot.json e
// data/planejamento.json e desenha tudo. NAO contem nenhum segredo.
// Visual: "Kit visual 360" (kit/kit.css, KitCharts, KitUI, Kit3D).
// Se alguma biblioteca externa nao carregar, os numeros continuam aparecendo.
// ==========================================================================

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const CORES = ["var(--cyan)", "var(--royal)", "var(--violet)", "var(--pos)", "var(--sky)", "var(--warn)"];

const nf = new Intl.NumberFormat("pt-BR");
const pct = (n) => (n ?? 0).toFixed(2).replace(".", ",") + "%";
const nInt = (v) => nf.format(Math.round(v));
const $ = (id) => document.getElementById(id);
const REDUZ = matchMedia("(prefers-reduced-motion: reduce)").matches;

// pecas do kit (podem faltar se um arquivo nao carregar)
const KC = () => window.KitCharts;
const KU = () => window.KitUI;
const temGsapReal = () => !!(window.gsap && !window.gsap._substituto);
const icone = (n) => (KU() ? KU().icon(n) : "");

function dataBR(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}
function quando(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function mesBR(ym) {
  const [a, m] = ym.split("-");
  const nome = new Date(+a, +m - 1, 15).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  return `${nome}/${a.slice(2)}`;
}

async function carregar(caminho) {
  try {
    const r = await fetch(caminho + "?t=" + Date.now());
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

// roda uma secao sem deixar um erro derrubar as outras
function seguro(nome, fn) {
  try { fn(); } catch (e) { console.warn(`[dashboard] secao "${nome}" sem grafico:`, e); }
}
// desenha quando a secao aparece na tela (anima na hora certa); sem KitUI, desenha ja
function aoVer(el, fn) {
  if (KU() && "IntersectionObserver" in window) KU().aoVer(el, fn);
  else fn(el);
}
// lista simples quando o kit de graficos nao esta disponivel
function listaSimples(host, linhas, fmt = (v) => nf.format(v)) {
  host.innerHTML = `<div class="list">${linhas.map((l) => `<div class="li"><span class="grow">${escapar(l.label)}</span><b class="num">${fmt(l.value)}</b></div>`).join("")}</div>`;
}
function vazio(host, msg = "Sem dados suficientes (precisa de 100+ seguidores).") {
  host.innerHTML = `<div class="empty">${msg}</div>`;
}

let SNAP = null;

(async function init() {
  ligarTema();
  ligarGlobo();

  const [snap, plano] = await Promise.all([
    carregar("./data/snapshot.json"),
    carregar("./data/planejamento.json"),
  ]);

  if (!snap || !snap.conta) {
    $("carregando").textContent =
      "Ainda não há dados. Rode o coletor (npm run coletar) para gerar o snapshot.";
    return;
  }
  SNAP = snap;

  $("carregando").hidden = true;
  $("app").hidden = false;

  seguro("cabecalho", () => cabecalho(snap));
  seguro("cards", () => cards(snap));
  seguro("crescimento", () => graficoCrescimento(snap));
  seguro("formato", () => graficoFormato(snap));
  seguro("mensal", () => graficoMensal(snap));
  seguro("funil", () => funil(snap));
  seguro("genero", () => graficoGenero(snap));
  seguro("idade", () => graficoIdade(snap));
  seguro("cidade", () => graficoCidade(snap));
  seguro("heatmap", () => heatmap(snap));
  seguro("sugestoes", () => sugestoes(snap));
  seguro("tabela", () => tabela(snap));
  seguro("top", () => topEPiores(snap));
  seguro("todos os tempos", () => topTodosTempos(snap));
  if (plano) seguro("planejamento", () => planejamento(plano));

  seguro("animacoes", () => {
    const ku = KU();
    if (!ku || !temGsapReal()) return;
    ku.luzCursor();
    ku.prensar();
    ku.entrar([document.querySelector(".topo"), ...document.querySelectorAll("#cards .card")]);
  });
})();

// ---------- tema claro/escuro ----------
function ligarTema() {
  const btn = $("temaBtn");
  const claro = () => (KU() ? KU().tema.claro() : document.documentElement.dataset.theme === "light");
  const icTema = () => { btn.innerHTML = KU() ? icone(claro() ? "moon" : "sun") : "◐"; };
  icTema();
  btn.onclick = () => {
    if (KU()) KU().tema.alternar();
    else {
      const nx = claro() ? "dark" : "light";
      document.documentElement.dataset.theme = nx;
      try { localStorage.setItem("kit-tema", nx); } catch { /* ignora */ }
    }
    icTema();
    // as torres 3D leem as cores na montagem: remonta com o tema novo
    if (redesenhar3d) redesenhar3d();
  };
}

// ---------- globo 3D de fundo (canto, discreto) ----------
function ligarGlobo() {
  const liga = () => seguro("globo", () => {
    const cv = $("bg3d");
    window.Kit3D.Globe.init(cv);
    window.Kit3D.Globe.mode("hub");
    // mais discreto que o padrao do kit: o painel e o protagonista
    const ajusta = () => { cv.style.opacity = innerWidth > 900 ? ".42" : ".22"; };
    ajusta(); addEventListener("resize", ajusta);
  });
  if (window.Kit3D) liga();
  else document.addEventListener("kit3d-ready", liga, { once: true });
}

function cabecalho(s) {
  const c = s.conta;
  if (c.foto) { $("foto").src = c.foto; } else { $("foto").style.display = "none"; }
  $("foto").onerror = () => ($("foto").style.visibility = "hidden");
  $("nome").textContent = c.nome || c.username;
  $("handle").textContent = "@" + c.username;
  $("handle").href = "https://instagram.com/" + c.username;
  $("bio").textContent = c.bio || "";
  $("atualizado").textContent = "Atualizado em " + quando(s.atualizadoEm);
}

// ---------- KPIs ----------
function cards(s) {
  const v = s.visaoGeral || {};
  const h = s.historico || [];
  const posts = [...(s.posts || [])].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const porMes = {};
  posts.forEach((p) => { const k = (p.timestamp || "").slice(0, 7); porMes[k] = (porMes[k] || 0) + 1; });

  const lista = [
    { rotulo: "Seguidores", ic: "users", alvo: s.conta.seguidores || 0, fmt: nInt, foot: crescimentoSeguidores(s),
      spark: h.slice(-30).map((d) => d.seguidores), cor: "var(--cyan)" },
    { rotulo: "Alcance (período)", ic: "wave", alvo: v.alcancePeriodo || 0, fmt: nInt, foot: `<span>contas alcançadas</span>`,
      spark: posts.map((p) => p.alcance || 0), cor: "var(--royal)" },
    { rotulo: "Engajamento médio", ic: "spark", alvo: v.engajamentoMedio ?? 0, fmt: pct, foot: `<span>média por post</span>`,
      spark: posts.map((p) => p.engajamento || 0), cor: "var(--pos)" },
    { rotulo: "Posts analisados", ic: "calendar", alvo: v.postsNoPeriodo || 0, fmt: nInt, foot: `<span>publicações no período</span>`,
      spark: Object.keys(porMes).sort().map((k) => porMes[k]), cor: "var(--violet)" },
  ];
  $("cards").innerHTML = lista.map((x, i) => `
    <div class="card c3 kpi">
      <div class="lbl">${icone(x.ic)}${x.rotulo}</div>
      <div class="val num" id="kpi${i}">${x.fmt(x.alvo)}</div>
      <div class="foot">${x.foot}</div>
      ${x.spark && x.spark.length > 1 ? `<div class="spark" id="spark${i}"></div>` : ""}
    </div>`).join("");

  lista.forEach((x, i) => {
    contar($("kpi" + i), x.alvo, x.fmt);
    const sp = $("spark" + i);
    if (sp && KC()) seguro("spark", () => KC().spark(sp, x.spark, x.cor));
  });
}
// numero que conta ate o valor final (o texto final e sempre o formato original)
function contar(el, alvo, fmt) {
  el.textContent = fmt(alvo);
  if (REDUZ || !temGsapReal() || !alvo) return;
  const o = { v: 0 };
  el.textContent = fmt(0);
  gsap.to(o, { v: alvo, duration: 1.6, ease: "power3.out", onUpdate: () => { el.textContent = fmt(o.v); }, onComplete: () => { el.textContent = fmt(alvo); } });
}

function crescimentoSeguidores(s) {
  const h = s.historico || [];
  if (h.length < 2) return `<span>histórico começa hoje</span>`;
  const dif = h.at(-1).seguidores - h.at(-2).seguidores;
  const cls = dif >= 0 ? "pos" : "neg";
  const seta = dif >= 0 ? "▲" : "▼";
  return `<span class="chip ${cls}">${seta} ${nf.format(Math.abs(dif))}</span><span>vs. anterior</span>`;
}

// ---------- crescimento (curva do kit) ----------
function graficoCrescimento(s) {
  const h = s.historico || [];
  const host = $("grafCrescimento");
  if (h.length) $("crescPeriodo").textContent = `${dataBR(h[0].data)} – ${dataBR(h.at(-1).data)} · ${nf.format(h.length)} dias`;
  if (h.length < 2) {
    $("notaCrescimento").textContent =
      "O gráfico ganha forma conforme o coletor roda nos próximos dias (1 ponto por dia).";
    if (h.length) listaSimples(host, h.map((d) => ({ label: dataBR(d.data), value: d.seguidores })));
    return;
  }
  const labels = h.map((d) => dataBR(d.data));
  const dados = h.map((d) => d.seguidores);
  if (!KC()) return listaSimples(host, h.slice(-10).map((d) => ({ label: dataBR(d.data), value: d.seguidores })));
  aoVer(host, () => KC().flow(host, { labels, series: [{ name: "Seguidores", values: dados, color: "var(--cyan)" }], formato: nInt }));
}

// ---------- engajamento por formato (colunas) ----------
function graficoFormato(s) {
  const f = s.porFormato || [];
  const host = $("grafFormato");
  if (!f.length) return vazio(host, "Sem posts no período.");
  $("legFormato").innerHTML = f.map((x, i) =>
    `<span><i style="background:var(--cyan)"></i>${escapar(x.formato)} · <b class="num">${pct(x.engajamentoMedio)}</b> · ${nf.format(x.posts)} posts</span>`).join("");
  if (!KC()) return listaSimples(host, f.map((x) => ({ label: x.formato, value: x.engajamentoMedio })), pct);
  aoVer(host, () => KC().colunas(host, {
    labels: f.map((x) => x.formato),
    series: [{ name: "Engajamento médio", values: f.map((x) => x.engajamentoMedio), color: "var(--cyan)" }],
    empilhar: false, formato: pct,
  }));
}

// ---------- alcance x interacoes por mes (torres 3D / colunas) ----------
let redesenhar3d = null;
function graficoMensal(s) {
  const m = {};
  (s.posts || []).forEach((p) => {
    const k = (p.timestamp || "").slice(0, 7);
    if (!k) return;
    m[k] = m[k] || { alcance: 0, interacoes: 0 };
    m[k].alcance += p.alcance || 0;
    m[k].interacoes += p.interacoes ?? ((p.likes || 0) + (p.comentarios || 0) + (p.salvos || 0));
  });
  const meses = Object.keys(m).sort();
  const host = $("g3d");
  const card = host.closest(".card");
  if (meses.length < 2) { card.hidden = true; return; }
  const labels = meses.map(mesBR);
  const alcance = meses.map((k) => m[k].alcance), inter = meses.map((k) => m[k].interacoes);
  const series = [
    { name: "Alcance", values: alcance, color: "var(--cyan)" },
    { name: "Interações", values: inter, color: "var(--violet)" },
  ];
  $("legMes").innerHTML = series.map((se) => `<span><i style="background:${se.color}"></i>${se.name}</span>`).join("");

  let desmontar = null, modo = "3d";
  const desenha = (novo) => {
    if (novo) modo = novo;
    desmontar?.(); desmontar = null;
    host.innerHTML = "";
    if (modo === "3d" && window.Kit3D) {
      host.className = "three-host";
      host.insertAdjacentHTML("beforeend", '<span class="hint">Arraste para girar</span>');
      desmontar = window.Kit3D.mountBars(host, { labels, series, linha: false }, (hv) => {
        if (!KC()) return;
        if (!hv) return KC().hideTip();
        KC().showTip(`<div class="muted">${escapar(hv.label)}</div><div class="row"><span>Alcance</span><b>${nf.format(hv.a)}</b></div><div class="row"><span>Interações</span><b>${nf.format(hv.b)}</b></div>`, hv.x, hv.y);
      });
    } else if (KC()) {
      host.className = "chart";
      desmontar = KC().colunas(host, { labels, series, empilhar: false, formato: nInt });
    } else {
      host.className = "chart";
      listaSimples(host, labels.map((l, i) => ({ label: `${l} · alcance / interações`, value: `${nf.format(alcance[i])} / ${nf.format(inter[i])}` })), (v) => v);
    }
  };
  redesenhar3d = () => { if (modo === "3d" && window.Kit3D) desenha(); };

  const seg = $("seg3d");
  const marcar = (v) => seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  if (KU() && temGsapReal()) KU().seg(seg, (v) => desenha(v));
  else seg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { marcar(b.dataset.v); desenha(b.dataset.v); } });

  // o 3D chega depois (modulo); ate la mostra as colunas
  aoVer(host, () => {
    desenha();
    if (!window.Kit3D) document.addEventListener("kit3d-ready", () => { if (modo === "3d") desenha(); }, { once: true });
  });
  // se o Three.js nao carregar, desliga o botao do 3D
  addEventListener("load", () => {
    if (window.Kit3D) return;
    const b3 = seg.querySelector('[data-v="3d"]');
    b3.disabled = true; b3.title = "3D indisponível (biblioteca não carregou)";
    modo = "2d"; marcar("2d"); if (KU()) KU().posPilula(seg);
  });
}

// ---------- funil ----------
function funil(s) {
  const f = s.funil || {};
  const etapas = [
    { label: "Alcance", value: f.alcance },
    { label: "Interações", value: f.interacoes },
    { label: "Visitas ao perfil", value: f.visitasPerfil, curto: "Visitas" },
    { label: "Cliques no link", value: f.cliquesLink, curto: "Cliques" },
  ].filter((e) => e.value != null);
  if (f.seguidores != null) $("funilSeg").textContent = `Seguidores (total): ${nf.format(f.seguidores)}`;
  else $("funilSeg").hidden = true;
  const host = $("funil");
  if (!etapas.length) return vazio(host, "Sem dados do funil.");
  if (!KC()) return listaSimples(host, etapas);
  // em tela estreita os rótulos longos se sobrepõem: usa a forma curta
  const curtos = host.clientWidth < 520;
  aoVer(host, () => KC().funnel(host, etapas.map((e) => ({ ...e, label: curtos && e.curto ? e.curto : e.label })), { formato: (v) => nf.format(v) }));
}

function demoOrdenadaIdade(arr) {
  const ordem = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
  return [...(arr || [])].sort((a, b) => ordem.indexOf(a.chave) - ordem.indexOf(b.chave));
}

// ---------- audiencia ----------
function graficoGenero(s) {
  const g = s.demografia?.gender || [];
  const host = $("grafGenero");
  if (!g.length) return vazio(host);
  const mapa = { M: "Masculino", F: "Feminino", U: "Não informado" };
  const tot = g.reduce((a, x) => a + x.valor, 0) || 1;
  const partes = g.map((x, i) => ({ label: mapa[x.chave] || x.chave, value: x.valor, color: CORES[i % CORES.length] }));
  $("legGenero").innerHTML = partes.map((p) =>
    `<span><i style="background:${p.color}"></i>${escapar(p.label)} · <b class="num">${nf.format(p.value)}</b> (${(p.value / tot * 100).toFixed(1).replace(".", ",")}%)</span>`).join("");
  if (!KC()) return listaSimples(host, partes);
  aoVer(host, () => KC().donut(host, partes, { title: "Audiência", format: (v) => nf.format(v) }));
}

function graficoIdade(s) {
  const a = demoOrdenadaIdade(s.demografia?.age);
  const host = $("grafIdade");
  if (!a.length) return vazio(host);
  if (!KC()) return listaSimples(host, a.map((x) => ({ label: x.chave, value: x.valor })));
  aoVer(host, () => KC().colunas(host, {
    labels: a.map((x) => x.chave),
    series: [{ name: "Pessoas", values: a.map((x) => x.valor), color: "var(--royal)" }],
    empilhar: false, formato: nInt,
  }));
}

function graficoCidade(s) {
  const c = [...(s.demografia?.city || [])].sort((a, b) => b.valor - a.valor).slice(0, 8);
  const host = $("grafCidade");
  if (!c.length) return vazio(host);
  const linhas = c.map((x) => ({ label: x.chave, value: x.valor }));
  if (!KC()) return listaSimples(host, linhas);
  aoVer(host, () => {
    KC().hbars(host, linhas, { format: (v) => nf.format(v) });
    // nome completo da cidade ao passar o mouse (o kit corta com "…")
    host.querySelectorAll("span.muted").forEach((sp, i) => { sp.title = c[i].chave; });
  });
}

// ---------- melhores horarios (grade de calor no estilo do kit) ----------
function heatmap(s) {
  const cels = s.mapaDeCalor || [];
  const max = Math.max(...cels.map((c) => c.engajamentoMedio), 0.01);
  const idx = {};
  cels.forEach((c) => (idx[`${c.dia}-${c.hora}`] = c));
  let html = `<div class="cab"></div>`;
  for (let h = 0; h < 24; h++) html += `<div class="cab">${h % 3 === 0 ? h + "h" : ""}</div>`;
  for (let d = 0; d < 7; d++) {
    html += `<div class="dia">${DIAS[d]}</div>`;
    for (let h = 0; h < 24; h++) {
      const c = idx[`${d}-${h}`];
      if (c) {
        const t = c.engajamentoMedio / max;
        const desc = `${DIAS[d]} ${h}h · ${pct(c.engajamentoMedio)} · ${c.posts} post(s)`;
        html += `<div class="cel on" style="--t:${Math.round(18 + 82 * t)}%" data-d="${d}" data-h="${h}" role="img" aria-label="${desc}"${KC() ? "" : ` title="${desc}"`}></div>`;
      } else {
        html += `<div class="cel"></div>`;
      }
    }
  }
  const host = $("heatmap");
  host.innerHTML = html;
  if (KC()) {
    host.addEventListener("pointermove", (e) => {
      const el = e.target.closest(".cel.on");
      if (!el) return KC().hideTip();
      const c = idx[`${el.dataset.d}-${el.dataset.h}`];
      KC().showTip(`<div class="muted">${DIAS[c.dia]} · ${c.hora}h</div><div class="row"><span>Engajamento médio</span><b>${pct(c.engajamentoMedio)}</b></div><div class="row"><span>Posts</span><b>${c.posts}</b></div>`, e.clientX, e.clientY);
    });
    host.addEventListener("pointerleave", () => KC().hideTip());
  }
  if (KU() && temGsapReal() && !REDUZ) aoVer(host, () => gsap.from(host.querySelectorAll(".cel.on"), { scale: 0, opacity: 0, duration: .5, stagger: .02, ease: "back.out(2)", clearProps: "transform,opacity" }));
}

function sugestoes(s) {
  const out = [];
  const f = [...(s.porFormato || [])].sort((a, b) => b.engajamentoMedio - a.engajamentoMedio)[0];
  if (f) out.push(`O formato que mais engaja é <b>${f.formato}</b> (${pct(f.engajamentoMedio)} em média). Vale priorizá-lo nas pautas informativas.`);
  const melhor = [...(s.mapaDeCalor || [])].sort((a, b) => b.engajamentoMedio - a.engajamentoMedio)[0];
  if (melhor) out.push(`Seu público engaja mais às <b>${DIAS[melhor.dia]}, por volta das ${melhor.hora}h</b>. Bom horário para publicar conteúdo educativo.`);
  // temas (hashtags) dos melhores posts
  const tags = {};
  (s.topPosts || []).forEach((p) => (p.legenda.match(/#\w+/g) || []).forEach((t) => (tags[t.toLowerCase()] = (tags[t.toLowerCase()] || 0) + 1)));
  const topTags = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
  if (topTags.length) out.push(`Temas recorrentes nos seus melhores posts: <b>${topTags.join(", ")}</b>. Explore variações em "você sabia que…" e "mitos x verdades".`);
  out.push(`Mantenha a frequência: a regularidade ajuda o alcance tanto quanto o conteúdo.`);

  $("sugestoes").innerHTML = out.map((t) =>
    `<li class="insight"><span class="ii">${icone("spark") || "✦"}</span><p><span class="chip pos selo">✓ Sugestão informativa</span><br>${t}</p></li>`).join("");
}

// ---- Tabela ----
let ordenarPor = "timestamp", ordemAsc = false, filtro = "";
function tabela(s) {
  document.querySelectorAll("th[data-ordenar]").forEach((th) => {
    th.tabIndex = 0;
    const ordena = () => {
      const col = th.dataset.ordenar;
      if (ordenarPor === col) ordemAsc = !ordemAsc;
      else { ordenarPor = col; ordemAsc = false; }
      desenharTabela(s);
    };
    th.onclick = ordena;
    th.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ordena(); } };
  });
  const seg = $("filtroFormato");
  const muda = (v) => { filtro = v || ""; desenharTabela(s); };
  if (KU() && temGsapReal()) KU().seg(seg, muda);
  else seg.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    muda(b.dataset.v);
  });
  desenharTabela(s);
}
function desenharTabela(s) {
  let posts = [...(s.posts || [])];
  if (filtro) posts = posts.filter((p) => p.formato === filtro);
  posts.sort((a, b) => {
    let x = a[ordenarPor], y = b[ordenarPor];
    if (ordenarPor === "timestamp") { x = new Date(a.timestamp).getTime(); y = new Date(b.timestamp).getTime(); }
    if (typeof x === "string") return ordemAsc ? x.localeCompare(y) : y.localeCompare(x);
    return ordemAsc ? x - y : y - x;
  });
  document.querySelectorAll("th[data-ordenar]").forEach((th) => {
    const ativo = th.dataset.ordenar === ordenarPor;
    th.classList.toggle("ord", ativo);
    th.dataset.dir = ativo ? (ordemAsc ? "▲" : "▼") : "";
    th.setAttribute("aria-sort", ativo ? (ordemAsc ? "ascending" : "descending") : "none");
  });
  $("corpoTabela").innerHTML = posts.length ? posts.map((p) => `
    <tr>
      <td class="desc-post">
        ${img(p.miniatura, "mini")}
        <span class="legenda-mini">${escapar(p.legenda) || "(sem legenda)"}</span>
      </td>
      <td class="nowrap">${dataBR(p.timestamp)}</td>
      <td><span class="chip tag ${p.formato}">${p.formato}</span></td>
      <td class="r num">${nf.format(p.likes)}</td>
      <td class="r num">${nf.format(p.comentarios)}</td>
      <td class="r num">${nf.format(p.salvos)}</td>
      <td class="r num">${nf.format(p.alcance)}</td>
      <td class="r num eng-forte">${pct(p.engajamento)}</td>
    </tr>`).join("") : `<tr><td colspan="8" class="empty">Nenhum post neste formato.</td></tr>`;
}

function topEPiores(s) {
  $("melhores").innerHTML = (s.topPosts || []).map(linhaPost).join("");
  $("piores").innerHTML = (s.piorPosts || []).map(linhaPost).join("");
}
function linhaPost(p) {
  return `<a class="li post-linha" href="${p.permalink || "#"}" target="_blank" rel="noopener">
    ${img(p.miniatura, "")}
    <div class="grow info">
      <div class="t l">${escapar(p.legenda) || "(sem legenda)"}</div>
      <div class="s">${p.formato} · ${dataBR(p.timestamp)} · ${nf.format(p.alcance)} alcance</div>
    </div>
    <span class="chip cy num eng">${pct(p.engajamento)}</span>
  </a>`;
}

function topTodosTempos(s) {
  const arr = s.topTodosTempos || [];
  $("totalTudo").textContent = s.totalPostsTudo != null ? nf.format(s.totalPostsTudo) : arr.length;
  $("topTudo").innerHTML = arr
    .map(
      (p, i) => `<a class="li post-linha" href="${p.permalink || "#"}" target="_blank" rel="noopener">
      <span class="rank num">${i + 1}º</span>
      ${img(p.miniatura, "")}
      <div class="grow info">
        <div class="t l">${escapar(p.legenda) || "(sem legenda)"}</div>
        <div class="s">${p.formato} · ${dataBR(p.timestamp)} · ❤ ${nf.format(p.likes)} · 💬 ${nf.format(p.comentarios)}</div>
      </div>
      <div class="eng-total"><b class="num">${nf.format(p.interacoes)}</b><small>interações</small></div>
    </a>`
    )
    .join("");
}

// ---------- planejamento (kanban do kit, somente leitura) ----------
function planejamento(plano) {
  const meta = plano.metaDoMes;
  if (meta) $("metaBadge").textContent = `Meta do mês: ${meta.atual}/${meta.meta} · ${meta.descricao}`;
  else $("metaBadge").hidden = true;
  const cols = plano.colunas || {};
  $("kanban").innerHTML = Object.entries(cols).map(([nome, cartoes]) => `
    <div class="kcol" data-col="${escapar(nome)}">
      <div class="kcol-h">${escapar(nome)}<span class="n">${cartoes.length}</span></div>
      <div class="kbody">
        ${cartoes.length ? cartoes.map((c) => `<div class="kcard ro"><div class="nm">${escapar(c.legenda || c.titulo || "")}</div><div class="row"><span class="chip ${c.conformeOAB === false ? "neg" : "pos"}">${c.conformeOAB === false ? "⚠ Revisar" : "✓ Conforme OAB"}</span></div></div>`).join("") : `<div class="empty vazio">Sem cartões ainda</div>`}
      </div>
    </div>`).join("");

  seguro("meta", () => {
    const anelHost = $("metaAnel"), trilhaHost = $("metaTrilha");
    if (!meta) { anelHost.closest(".card").hidden = true; return; }
    $("metaDesc").textContent = meta.descricao || "";
    if (!KC()) { anelHost.innerHTML = `<div class="meta-num num">${nf.format(meta.atual)} / ${nf.format(meta.meta)}</div>`; return; }
    aoVer(anelHost, () => {
      KC().anel(anelHost, { valor: meta.atual, total: meta.meta, rotulo: `${nf.format(meta.atual)} de ${nf.format(meta.meta)}` });
      if (meta.meta > 0) {
        KC().trilha(trilhaHost, {
          atual: Math.min(meta.atual, meta.meta),
          marcos: [
            { valor: 0, rotulo: "início" },
            { valor: Math.round(meta.meta / 2), rotulo: "metade" },
            { valor: meta.meta, rotulo: "meta" },
          ],
        });
      }
    });
  });

  const oab = plano.pilaresOAB || {};
  $("oabPermitidos").innerHTML = (oab.permitidos || []).map((x) => `<li>${icone("check")}<span>${escapar(x)}</span></li>`).join("");
  $("oabVedados").innerHTML = (oab.vedados || []).map((x) => `<li>${icone("x")}<span>${escapar(x)}</span></li>`).join("");
}

// ---- utilitarios ----
function img(url, cls) {
  if (!url) return `<span class="${cls} thumb-vazia"></span>`;
  return `<img class="${cls}" src="${url}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
}
function escapar(t) {
  return (t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
