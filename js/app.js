let database = null;
let perfilAtual = "COM-01";

const paginas = { inicio: "Visão geral", comercial: "Comercial", riscos: "Análise de riscos", gestao: "Gestão", administracao: "Administração" };
const profissionais = {
    "COM-01": { nome: "Rafael Martins", cargo: "Gerente Comercial", genero: "homem", iniciais: "RM" },
    "COM-02": { nome: "Camila Rocha", cargo: "Gerente Comercial", genero: "mulher", iniciais: "CR" },
    "COM-03": { nome: "Beatriz Lima", cargo: "Gerente Comercial", genero: "mulher", iniciais: "BL" },
    "RIS-01": { nome: "Victor Meneguin", cargo: "Analista de Riscos", genero: "homem", iniciais: "VM" },
    "RIS-02": { nome: "Mariana Costa", cargo: "Analista de Riscos", genero: "mulher", iniciais: "MC" },
    "GES-01": { nome: "Guilherme Alves", cargo: "Gestor de Crédito Atacado", genero: "homem", iniciais: "GA" }
};

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[caractere]);
}
function formatarData(data) {
    if (!data) return "-";
    const partes = String(data).slice(0, 10).split("-");
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : data;
}
function exibirToast(mensagem, erro = false) {
    const toast = document.getElementById("toast");
    toast.textContent = mensagem;
    toast.className = erro ? "toast show error" : "toast show";
    setTimeout(() => { toast.className = "toast"; }, 3500);
}
function abrirModal(titulo, conteudo, classe = "") {
    const modal = document.getElementById("interaction-modal");
    document.getElementById("modal-title").textContent = titulo;
    document.getElementById("modal-body").innerHTML = conteudo;
    modal.className = `modal-overlay is-open ${classe}`.trim();
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
}
function fecharModal() {
    const modal = document.getElementById("interaction-modal");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
}
function renderizarTabelaInsights(solicitacoes) {
    if (!solicitacoes.length) return `<div class="empty-state"><strong>Nenhuma solicitação encontrada</strong></div>`;
    return `<div class="table-container"><table><thead><tr><th>Solicitação</th><th>Empresa</th><th>Tipo</th><th>Etapa</th><th>Prazo</th><th>Analista responsável</th><th>Ação</th></tr></thead><tbody>${solicitacoes.map(item => `<tr data-request-id="${escaparHTML(item.solicitacao_id)}"><td><strong>${escaparHTML(item.solicitacao_id)}</strong></td><td>${escaparHTML(obterNomeEmpresa(item.empresa_id))}</td><td>${escaparHTML(item.tipo)}</td><td>${criarBadge(item.status)}</td><td class="${item.atrasada ? "status-atrasada" : ""}">${formatarData(item.prazo_desejado)}${item.atrasada ? " · Atrasada" : ""}</td><td>${escaparHTML(nomeProfissional(item.analista_responsavel_id))}</td><td><button type="button" class="btn-small" data-insight-open="${escaparHTML(item.solicitacao_id)}">Ver pedido</button></td></tr>`).join("")}</tbody></table></div>`;
}
function abrirListaIndicador(titulo, solicitacoes, descricao = "") {
    abrirModal(titulo, `${descricao ? `<p class="modal-intro">${escaparHTML(descricao)}</p>` : ""}${renderizarTabelaInsights(solicitacoes)}`, "modal-wide");
}
function obterUltimaEtapa(solicitacaoId) {
    const eventos = database.eventos.filter(e => normalizarId(e.solicitacao_id) === normalizarId(solicitacaoId) && String(e.situacao_evento).toUpperCase() === "VIGENTE");
    eventos.sort((a,b) => String(a.data_evento).localeCompare(String(b.data_evento)) || String(a.evento_id).localeCompare(String(b.evento_id), undefined, {numeric:true}));
    return eventos[eventos.length - 1] || null;
}
function chaveAtribuicao(a) { return `${a.solicitacao_id}|${a.novo_responsavel_id}|${a.data}`; }
function renderizarInsightPedidos(titulo, itens, detalhe = () => "") {
    if (!itens.length) return `<section class="insight-section"><h3>${escaparHTML(titulo)} <span>0</span></h3><p class="insight-empty">Nenhum registro.</p></section>`;
    const cabecalho = `<h3>${escaparHTML(titulo)} <span>${itens.length}</span></h3>`;
    if (itens.length > 5) {
        return `<section class="insight-section">${cabecalho}<p class="insight-empty">${itens.length} pedidos nesta categoria.</p><button class="btn-small insight-view-all" type="button" data-insight-view-all="${escaparHTML(titulo)}" data-request-ids="${escaparHTML(itens.map(x => x.solicitacao_id).join('|'))}">Ver ${escaparHTML(titulo.toLowerCase())}</button></section>`;
    }
    return `<section class="insight-section">${cabecalho}<ul class="insight-list">${itens.map(item => `<li><span class="insight-item-copy"><strong>${escaparHTML(item.solicitacao_id)}</strong> · ${escaparHTML(obterNomeEmpresa(item.empresa_id))} ${detalhe(item)}</span><button class="insight-view-one" type="button" data-insight-open="${escaparHTML(item.solicitacao_id)}">Ver</button></li>`).join("")}</ul></section>`;
}
function mostrarInsightsPerfil() {
    const chave = `workbench_last_seen_${perfilAtual}`;
    const anterior = JSON.parse(localStorage.getItem(chave) || "null");
    const idsSolicitacoes = database.solicitacoes.map(s => s.solicitacao_id);
    const idsEventos = database.eventos.map(e => e.evento_id);
    const atribuicoesAtuais = database.atribuicoes.map(chaveAtribuicao);
    const novasSolicitacoes = anterior ? database.solicitacoes.filter(s => !anterior.solicitacoes.includes(s.solicitacao_id)) : [];
    const novosEventos = anterior ? database.eventos.filter(e => !anterior.eventos.includes(e.evento_id)) : [];
    const novasAtribuicoes = anterior ? database.atribuicoes.filter(a => !anterior.atribuicoes.includes(chaveAtribuicao(a))) : [];
    let titulo = `Olá, ${profissionais[perfilAtual].nome}`;
    let blocos = [];
    if (perfilAtual.startsWith("COM-")) {
        const idsMinhas = new Set(database.solicitacoes.filter(s => s.comercial_id === perfilAtual).map(s => s.solicitacao_id));
        const atualizacoes = novosEventos.filter(e => idsMinhas.has(e.solicitacao_id)).map(e => { const pedido = database.solicitacoes.find(s => s.solicitacao_id === e.solicitacao_id); return pedido ? { ...pedido, etapaAtualizada: formatarStatus(e.etapa) } : null; }).filter(Boolean);
        blocos.push(renderizarInsightPedidos("Atualizações dos seus pedidos", atualizacoes, item => `· Etapa: ${item.etapaAtualizada || item.status}`));
    } else if (perfilAtual.startsWith("RIS-")) {
        const idsNovos = new Set(novasAtribuicoes.filter(a => a.novo_responsavel_id === perfilAtual).map(a => a.solicitacao_id));
        const pedidosNovos = database.solicitacoes.filter(s => idsNovos.has(s.solicitacao_id));
        blocos.push(renderizarInsightPedidos("Novos pedidos atribuídos", pedidosNovos, item => `· ${item.status || "Recebida"}`));
    } else {
        const idsNovos = new Set(novasSolicitacoes.map(s => s.solicitacao_id));
        const novos = database.solicitacoes.filter(s => idsNovos.has(s.solicitacao_id));
        const idsFinalizados = new Set(novosEventos.filter(e => formatarStatus(e.etapa) === "Concluída").map(e => e.solicitacao_id));
        const finalizados = database.solicitacoes.filter(s => idsFinalizados.has(s.solicitacao_id));
        const semAnalista = obterResultado().solicitacoes.filter(s => !s.analista_responsavel_id && s.status !== "Concluída");
        const atrasados = obterResultado().solicitacoes.filter(s => s.atrasada);
        blocos.push(renderizarInsightPedidos("Pedidos finalizados desde o último acesso", finalizados, item => `· Etapa: ${item.status}`));
        blocos.push(renderizarInsightPedidos("Pedidos novos desde o último acesso", novos));
        blocos.push(`<section class="insight-section insight-action-required"><h3>Pedidos sem analista <span>${semAnalista.length}</span></h3><p class="insight-empty">${semAnalista.length ? "Necessário Ação: existem pedidos aguardando a distribuição do gestor." : "Nenhum pedido depende de atribuição neste momento."}</p>${semAnalista.length ? `<button class="btn-small" type="button" data-go-unassigned>Ver pedidos sem atribuição</button>` : ""}</section>`);
        blocos.push(renderizarInsightPedidos("Pedidos em atraso", atrasados));
    }
    if (!anterior) blocos.unshift(`<p class="modal-intro">Este é seu primeiro acesso registrado neste navegador. A partir de agora, o painel compara as movimentações com sua última visita.</p>`);
    localStorage.setItem(chave, JSON.stringify({ solicitacoes: idsSolicitacoes, eventos: idsEventos, atribuicoes: atribuicoesAtuais, acessadoEm: new Date().toISOString() }));
    abrirModal(titulo, `<div class="insights-grid">${blocos.join("")}</div>`, "modal-insights");
}

function abrirPedidoDoInsight(id) {
    const item = obterResultado().solicitacoes.find(s => normalizarId(s.solicitacao_id) === normalizarId(id));
    if (!item) { exibirToast(`A solicitação ${id} não foi encontrada.`, true); return; }
    const pagina = perfilAtual.startsWith("COM-") ? "comercial" : perfilAtual.startsWith("RIS-") ? "riscos" : "gestao";
    fecharModal();
    navegar(pagina);
    requestAnimationFrame(() => requestAnimationFrame(() => {
        const paginaAtiva = document.querySelector(".page.active");
        if (!paginaAtiva) { exibirToast("Não foi possível localizar a página do pedido.", true); return; }
        const alvo = [...paginaAtiva.querySelectorAll("[data-request-id]")]
            .find(elemento => normalizarId(elemento.dataset.requestId) === normalizarId(item.solicitacao_id));
        if (!alvo) {
            exibirToast(`O pedido ${item.solicitacao_id} não está visível nesta página ou carteira.`, true);
            return;
        }
        alvo.classList.remove("request-highlight");
        alvo.classList.add("request-highlight");
        alvo.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        window.setTimeout(() => alvo.classList.remove("request-highlight"), 5000);
    }));
}

function obterResultado() { return calcularIndicadores(database); }
function obterEmpresa(id) { return database.empresas.find(item => normalizarId(item.empresa_id) === normalizarId(id)); }
function obterNomeEmpresa(id) { const empresa = obterEmpresa(id); return empresa ? empresa.nome_fantasia || empresa.empresa_id : id; }
function nomeProfissional(id) { return profissionais[id]?.nome || id || "Não atribuído"; }
function avatarHTML(id, tamanho = "normal") {
    const pessoa = profissionais[id] || { genero: "homem", iniciais: "?" };
    return `<span class="avatar avatar-${pessoa.genero} avatar-${tamanho}" aria-hidden="true"><span class="avatar-hair"></span><span class="avatar-head"></span><span class="avatar-body"></span></span>`;
}
function obterClasseStatus(status) {
    return ({ "Em análise": "status-em-analise", "Aguardando documentos": "status-aguardando", "Concluída": "status-concluida" })[status] || "";
}
function criarBadge(status) { return `<span class="status-badge ${obterClasseStatus(status)}">${escaparHTML(status)}</span>`; }
function obterSolicitacoesDoPerfil() {
    const todas = obterResultado().solicitacoes;
    if (perfilAtual.startsWith("COM-")) return todas.filter(item => normalizarId(item.comercial_id) === normalizarId(perfilAtual));
    if (perfilAtual.startsWith("RIS-")) return todas.filter(item => normalizarId(item.analista_responsavel_id) === normalizarId(perfilAtual));
    return todas;
}

// PERFIL, IDENTIDADE E NAVEGAÇÃO
function obterPaginasPermitidas() {
    if (perfilAtual.startsWith("COM-")) return ["inicio", "comercial"];
    if (perfilAtual.startsWith("RIS-")) return ["inicio", "riscos"];
    return ["inicio", "gestao", "administracao"];
}
function atualizarSeletorPerfis() {
    const select = document.getElementById("profile-select");
    if (!select) return;
    const atual = perfilAtual;
    select.innerHTML = Object.entries(profissionais).map(([id, pessoa]) =>
        `<option value="${escaparHTML(id)}">${escaparHTML(pessoa.cargo)} · ${escaparHTML(id)}</option>`
    ).join("");
    if (profissionais[atual]) select.value = atual;
}
function atualizarIdentidade() {
    const pessoa = profissionais[perfilAtual];
    document.getElementById("profile-identity").innerHTML = `
        ${avatarHTML(perfilAtual)}
        <span class="profile-identity-copy"><strong>${escaparHTML(pessoa.nome)}</strong><small>${escaparHTML(pessoa.cargo)}</small></span>
        <img class="profile-santander-mark" src="assets/logo-santander-minimal.png" alt="Santander" />
    `;
}
function navegar(pagina) {
    if (!obterPaginasPermitidas().includes(pagina)) { exibirToast("Seu perfil não possui acesso a essa área.", true); return; }
    document.querySelectorAll(".page").forEach(el => el.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach(el => el.classList.remove("active"));
    document.getElementById(`page-${pagina}`).classList.add("active");
    document.querySelector(`.nav-item[data-page="${pagina}"]`)?.classList.add("active");
    document.getElementById("page-title").textContent = paginas[pagina];
    if (pagina === "inicio") renderizarDashboard();
    if (pagina === "comercial") renderizarComercial();
    if (pagina === "riscos") renderizarRiscos();
    if (pagina === "gestao") renderizarGestao();
    if (pagina === "administracao") renderizarAdministracao();
}
function atualizarNavegacao() {
    const permitidas = obterPaginasPermitidas();
    document.querySelectorAll(".nav-item").forEach(botao => { botao.style.display = permitidas.includes(botao.dataset.page) ? "flex" : "none"; });
    atualizarIdentidade();
    atualizarSeletorPerfis();
    navegar("inicio");
}

// TABELAS E DASHBOARD
function renderizarTabela(solicitacoes, mostrarComercial = false) {
    if (!solicitacoes.length) return `<div class="empty-state"><strong>Nenhuma solicitação encontrada</strong><span>Quando houver demandas na sua carteira, elas aparecerão aqui.</span></div>`;
    return `<div class="table-container"><table><thead><tr><th>Solicitação</th><th>Empresa</th><th>Tipo</th><th>Etapa</th><th>Prazo</th>${mostrarComercial ? "<th>Comercial</th>" : ""}<th>Analista responsável</th></tr></thead><tbody>
        ${solicitacoes.map(item => `<tr data-request-id="${escaparHTML(item.solicitacao_id)}"><td><strong>${escaparHTML(item.solicitacao_id)}</strong></td><td>${escaparHTML(obterNomeEmpresa(item.empresa_id))}</td><td>${escaparHTML(item.tipo)}</td><td>${criarBadge(item.status)}</td><td class="${item.atrasada ? "status-atrasada" : ""}">${formatarData(item.prazo_desejado)}${item.atrasada ? " · Atrasada" : ""}</td>${mostrarComercial ? `<td>${escaparHTML(nomeProfissional(item.comercial_id))}</td>` : ""}<td>${escaparHTML(nomeProfissional(item.analista_responsavel_id))}</td></tr>`).join("")}
    </tbody></table></div>`;
}
function renderizarDashboard() {
    const resultado = obterSolicitacoesDoPerfil();
    const abertos = resultado.filter(item => item.aberta).length;
    const aguardando = resultado.filter(item => item.aguardandoDocumentos).length;
    const atrasados = resultado.filter(item => item.atrasada).length;
    const concluidas = resultado.filter(item => item.status === "Concluída").length;
    const ehGestor = perfilAtual.startsWith("GES-");
    const semAnalista = resultado.filter(item => !item.analista_responsavel_id && item.status !== "Concluída").length;
    const cards = ehGestor ? [
        { label: "Total de solicitações", valor: resultado.length, descricao: "Registros da operação", filtro: "todos" },
        { label: "Em aberto", valor: abertos, descricao: "Ainda em andamento", filtro: "abertos" },
        { label: "Em atraso", valor: atrasados, descricao: "Prazo ultrapassado", classe: "warning", filtro: "atrasados" },
        { label: "Concluídas", valor: concluidas, descricao: "Solicitações finalizadas", classe: "success", filtro: "concluidas" },
        { label: "Sem analista", valor: semAnalista, descricao: "Aguardando distribuição", filtro: "sem-analista" },
        { label: "Aguardando documentos", valor: aguardando, descricao: "Pendência de informação", classe: "warning", filtro: "aguardando" }
    ] : [
        { label: "Total na carteira", valor: resultado.length, descricao: "Solicitações vinculadas ao perfil", filtro: "todos" },
        { label: "Em aberto", valor: abertos, descricao: "Ainda em andamento", filtro: "abertos" },
        { label: "Aguardando documentos", valor: aguardando, descricao: "Pendência de informação", classe: "warning", filtro: "aguardando" },
        { label: "Concluídas", valor: concluidas, descricao: "Solicitações finalizadas", classe: "success", filtro: "concluidas" }
    ];
    document.getElementById("dashboard-subtitle").textContent = ehGestor ? "Visão consolidada de todas as solicitações." : `Olá, ${profissionais[perfilAtual].nome}. Veja o resumo da sua carteira.`;
    let conteudoEtapas = "";
    if (ehGestor) {
        const etapas = ["Recebida", "Em análise", "Aguardando documentos", "Concluída"];
        conteudoEtapas = `<div class="stage-tables-panel panel"><div class="panel-heading"><div><span class="section-kicker">ACOMPANHAMENTO OPERACIONAL</span><h2>Solicitações por etapa</h2></div></div>${etapas.map((etapa, i) => {
            const itens = resultado.filter(item => (item.status || "Recebida") === etapa).sort((a,b) => String(a.solicitacao_id).localeCompare(String(b.solicitacao_id), "pt-BR", {numeric:true}));
            return `<details class="stage-group" ${i === 0 ? "open" : ""}><summary><span>${escaparHTML(etapa)}</span><span class="stage-count">${itens.length}</span></summary><div class="stage-group-content">${renderizarTabela(itens, true)}</div></details>`;
        }).join("")}</div>`;
    } else {
        const recentes = [...resultado].sort((a, b) => b.solicitacao_id.localeCompare(a.solicitacao_id, undefined, { numeric: true })).slice(0, 8);
        conteudoEtapas = `<div class="panel"><div class="panel-heading"><div><span class="section-kicker">ACOMPANHAMENTO</span><h2>Solicitações recentes da minha carteira</h2></div></div>${renderizarTabela(recentes)}</div>`;
    }
    document.getElementById("dashboard-content").innerHTML = `<div class="metric-grid ${ehGestor ? "management-overview-metrics" : ""}">${cards.map(card => `<button type="button" class="metric-card metric-card-button ${card.classe || ""}" data-dashboard-filter="${card.filtro}"><span class="metric-label">${card.label}</span><strong class="metric-value">${card.valor}</strong><p class="metric-description">${card.descricao}</p><span class="metric-hint">Clique para visualizar →</span></button>`).join("")}</div>${ehGestor ? renderizarGraficoEvolucao() : ""}${conteudoEtapas}`;
}

// COMERCIAL
function preencherEmpresas() {
    const select = document.getElementById("empresa");
    select.innerHTML = `<option value="">Selecione uma empresa</option>${database.empresas.map(empresa => `<option value="${escaparHTML(empresa.empresa_id)}">${escaparHTML(empresa.nome_fantasia || empresa.empresa_id)}</option>`).join("")}`;
    const opcoesBase = database.opcoesFormulario || {};
    const tipo = document.getElementById("tipo");
    const prioridade = document.getElementById("prioridade");
    const removidos=database.valoresRemovidosFormulario||{};
    const tiposBase=["Nova analise","Revisao","Atualizacao"].filter(v=>!(removidos.tipo||[]).includes(v));
    const prioridadesBase=["Alta","Media","Baixa"].filter(v=>!(removidos.prioridade||[]).includes(v));
    if (tipo) tipo.innerHTML = `<option value="">Selecione</option>${[...new Set([...tiposBase,...(opcoesBase.tipo||[])])].map(v=>`<option value="${escaparHTML(v)}">${escaparHTML(v)}</option>`).join("")}`;
    if (prioridade) prioridade.innerHTML = `<option value="">Selecione</option>${[...new Set([...prioridadesBase,...(opcoesBase.prioridade||[])])].filter(v=>!(removidos.prioridade||[]).includes(v)).map(v=>`<option value="${escaparHTML(v)}">${escaparHTML(v)}</option>`).join("")}`;
    const form = document.getElementById("commercial-form");
    let area = document.getElementById("custom-request-fields");
    if (!area) {
        area = document.createElement("div");
        area.id = "custom-request-fields";
        area.className = "form-grid custom-fields-area";
        form.querySelector(".form-grid").after(area);
    }
    area.innerHTML = (database.camposPersonalizados || []).filter(c => c.ativo !== false).map(c => {
        const tipo = ["text", "number", "date", "email"].includes(c.tipo) ? c.tipo : "text";
        const controle = c.tipo === "select" ? `<select id="campo-extra-${escaparHTML(c.id)}" name="custom_${escaparHTML(c.id)}" ${c.obrigatorio ? "required" : ""}><option value="">Selecione</option>${(c.opcoes || []).map(v=>`<option value="${escaparHTML(v)}">${escaparHTML(v)}</option>`).join("")}</select>` : `<input id="campo-extra-${escaparHTML(c.id)}" name="custom_${escaparHTML(c.id)}" type="${tipo}" ${c.obrigatorio ? "required" : ""} placeholder="${escaparHTML(c.placeholder || "")}">`;
        return `<div class="form-group"><label for="campo-extra-${escaparHTML(c.id)}">${escaparHTML(c.nome)}${c.obrigatorio ? " *" : ""}</label>${controle}</div>`;
    }).join("");
}
function renderizarComercial() {
    preencherEmpresas();
    const minhas = obterSolicitacoesDoPerfil();
    document.getElementById("commercial-list").innerHTML = renderizarTabela(minhas);
}
document.getElementById("commercial-form").addEventListener("submit", event => {
    event.preventDefault();
    try {
        const formData = new FormData(event.target);
        const dados = Object.fromEntries(formData.entries());
        dados.campos_adicionais = {};
        (database.camposPersonalizados || []).filter(c => c.ativo !== false).forEach(c => {
            dados.campos_adicionais[c.id] = String(formData.get(`custom_${c.id}`) || "").trim();
        });
        const nova = criarSolicitacao(database, dados, perfilAtual);
        exibirToast(`Solicitação ${nova.solicitacao_id} cadastrada! Aguarda atribuição do gestor.`);
        event.target.reset();
        renderizarComercial();
        renderizarDashboard();
    } catch (erro) { exibirToast(erro.message, true); }
});

// RISCOS: somente tarefas atribuídas ao analista selecionado
function renderizarRiscos() {
    const tarefas = obterSolicitacoesDoPerfil();
    const abertas = tarefas.filter(item => item.status !== "Concluída");
    const concluidas = tarefas.filter(item => item.status === "Concluída");
    const cards = abertas.map(item => `<article class="risk-card" data-request-id="${escaparHTML(item.solicitacao_id)}">
        <div class="risk-card-header"><div><span class="request-id">${escaparHTML(item.solicitacao_id)} · ${escaparHTML(item.prioridade)} prioridade</span><h3>${escaparHTML(obterNomeEmpresa(item.empresa_id))}</h3><p>${escaparHTML(item.descricao)}</p></div>${criarBadge(item.status)}</div>
        <div class="risk-meta"><span>Prazo <strong>${formatarData(item.prazo_desejado)}</strong></span><span>Comercial <strong>${escaparHTML(nomeProfissional(item.comercial_id))}</strong></span></div>
        <form class="risk-form" data-id="${escaparHTML(item.solicitacao_id)}"><div class="stepper-label">Selecione a nova etapa</div><input type="hidden" name="etapa" value="${escaparHTML(item.status)}"><div class="stage-stepper">${["Recebida", "Em análise", "Aguardando documentos", "Concluída"].map((etapa, i) => `<button type="button" class="stage-step ${etapa === item.status ? "is-current is-selected" : ""}" data-stage="${escaparHTML(etapa)}"><span class="stage-node">${i+1}</span><span class="stage-name">${escaparHTML(etapa)}</span></button>`).join("")}</div><div class="risk-actions"><div class="form-group reason-field"><label>Motivo da pendência</label><input name="motivo" placeholder="Obrigatório ao selecionar Aguardando documentos"></div><button class="btn-primary" type="submit">Salvar etapa</button></div></form>
    </article>`).join("");
    document.getElementById("risks-list").innerHTML = `<div class="workload-strip"><div><span class="workload-label">MINHA CARTEIRA</span><strong>${tarefas.length} solicitações atribuídas</strong></div><div class="workload-counts"><span>${abertas.length} em andamento</span><span>${concluidas.length} concluídas</span></div></div>${cards || `<div class="panel empty-state"><strong>Nenhuma tarefa em aberto atribuída a você</strong><span>Novas tarefas aparecerão aqui quando o gestor fizer a distribuição.</span></div>`}${concluidas.length ? `<div class="panel"><div class="panel-heading"><div><span class="section-kicker">HISTÓRICO</span><h2>Solicitações concluídas</h2></div></div>${renderizarTabela(concluidas)}</div>` : ""}`;
}
document.getElementById("risks-list").addEventListener("submit", event => {
    if (!event.target.matches(".risk-form")) return;
    event.preventDefault();
    try {
        const dados = new FormData(event.target);
        const id = event.target.dataset.id;
        const etapa = dados.get("etapa");
        const motivo = dados.get("motivo");
        const item = obterResultado().solicitacoes.find(s => s.solicitacao_id === id);
        if (!item || item.analista_responsavel_id !== perfilAtual) throw new Error("Essa solicitação não está atribuída ao seu perfil.");
        if (item.status === etapa) { exibirToast("A solicitação já está nessa etapa.", true); return; }
        registrarEvento(database, id, etapa, perfilAtual, motivo);
        renderizarRiscos();
        renderizarDashboard();
        abrirModal("Notificação por e-mail", `<div class="email-confirmation"><div class="email-check">✓</div><h3>E-mail enviado com sucesso!</h3><p>Uma notificação foi registrada para informar a atualização da solicitação <strong>${escaparHTML(id)}</strong>.</p><div class="email-preview"><span>ASSUNTO</span><strong>Atualização de solicitação de crédito · ${escaparHTML(id)}</strong><span>MENSAGEM</span><p>A etapa foi atualizada para <strong>${escaparHTML(etapa)}</strong> por ${escaparHTML(profissionais[perfilAtual].nome)}.</p><small>Simulação demonstrativa — nenhum e-mail real foi enviado.</small></div></div>`, "modal-email");
    } catch (erro) { exibirToast(erro.message, true); }
});

// VISÃO DA EQUIPE: detalhamento expansível na própria página (analista > gerente > pedidos)
function montarVisaoEquipe(analistas, solicitacoes) {
    return `<div class="panel team-panel"><div class="panel-heading"><div><span class="section-kicker">VISÃO DA EQUIPE</span><h2>Analistas de Riscos</h2></div></div><p class="panel-intro team-panel-intro">Acompanhe a carga de trabalho dos profissionais e expanda cada carteira para consultar os pedidos por gerente comercial.</p><div class="table-container"><table class="team-table"><thead><tr><th>Analista</th><th>Pedidos atribuídos</th><th>Em aberto</th><th>Concluídos</th><th>Em atraso</th></tr></thead><tbody>${analistas.map(id => {
        const pedidos = solicitacoes.filter(item => item.analista_responsavel_id === id);
        const abertos = pedidos.filter(item => item.aberta).length;
        const concluidos = pedidos.filter(item => item.status === "Concluída").length;
        const atrasados = pedidos.filter(item => item.atrasada).length;
        const grupos = Object.values(pedidos.reduce((acc,pedido) => {
            const comercial = pedido.comercial_id || "SEM-COMERCIAL";
            (acc[comercial] ||= { id:comercial, nome:nomeProfissional(comercial), pedidos:[] }).pedidos.push(pedido);
            return acc;
        },{})).sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR"));
        const gruposHtml = grupos.length ? `<div class="team-manager-list">${grupos.map(g => {
            const pedidosHtml = [...g.pedidos].sort((a,b)=>String(a.solicitacao_id).localeCompare(String(b.solicitacao_id),"pt-BR",{numeric:true})).map(pedido => `<tr data-request-id="${escaparHTML(pedido.solicitacao_id)}"><td><strong>${escaparHTML(pedido.solicitacao_id)}</strong></td><td>${escaparHTML(obterNomeEmpresa(pedido.empresa_id))}</td><td>${escaparHTML(pedido.tipo)}</td><td>${criarBadge(pedido.status)}</td><td>${formatarData(pedido.prazo_desejado)}${pedido.atrasada ? " · Atrasada" : ""}</td></tr>`).join("");
            return `<div class="team-manager-group"><button type="button" class="team-manager-toggle" data-team-toggle="manager" aria-expanded="false"><span class="team-chevron">›</span><strong>${escaparHTML(g.nome)}</strong><small>${g.pedidos.length} pedido(s)</small></button><div class="team-orders" hidden><div class="table-container"><table><thead><tr><th>Solicitação</th><th>Empresa</th><th>Tipo</th><th>Etapa</th><th>Prazo</th></tr></thead><tbody>${pedidosHtml}</tbody></table></div></div></div>`;
        }).join("")}</div>` : `<div class="team-no-orders">Nenhum pedido atribuído a este analista.</div>`;
        return `<tr class="team-analyst-row"><td><div class="team-analyst-name"><button type="button" class="team-search-toggle" data-team-toggle="analyst" aria-expanded="false" title="Expandir carteira de ${escaparHTML(profissionais[id].nome)}" aria-label="Expandir carteira de ${escaparHTML(profissionais[id].nome)}">⌕</button><span><strong>${escaparHTML(profissionais[id].nome)}</strong><small class="table-subtext">${escaparHTML(id)}</small></span></div></td><td>${pedidos.length}</td><td>${abertos}</td><td>${concluidos}</td><td class="${atrasados ? "status-atrasada" : ""}">${atrasados}</td></tr><tr class="team-analyst-details" hidden><td colspan="5"><div class="team-analyst-details-inner"><div class="team-details-heading">Carteira de ${escaparHTML(profissionais[id].nome)} · pedidos agrupados por gerente comercial</div>${gruposHtml}</div></td></tr>`;
    }).join("")}</tbody></table></div></div>`;
}
function montarSerieMensal() {
    const solicitacoes = database.solicitacoes || [];
    const eventos = database.eventos || [];
    if (!solicitacoes.length) return [];
    const datas = solicitacoes.map(s => String(s.data_abertura || database.dataReferencia).slice(0,10)).filter(Boolean).sort();
    const inicio = new Date(`${datas[0].slice(0,7)}-01T12:00:00`);
    const fimRef = String(database.dataReferencia || new Date().toISOString().slice(0,10)).slice(0,7);
    const fim = new Date(`${fimRef}-01T12:00:00`);
    const meses = [];
    for (let d = new Date(inicio); d <= fim; d.setMonth(d.getMonth()+1)) {
        const ano=d.getFullYear(), mes=d.getMonth();
        const fimMes = new Date(ano, mes+1, 0, 23,59,59);
        const limite = fimMes.toISOString().slice(0,10) > database.dataReferencia ? `${database.dataReferencia}T23:59:59` : fimMes.toISOString();
        const snapshot = solicitacoes.filter(s => String(s.data_abertura || "").slice(0,10) <= limite.slice(0,10));
        let abertos=0, concluidos=0, atrasados=0, semAnalista=0, aguardando=0;
        snapshot.forEach(s => {
            const hist = eventos.filter(e => normalizarId(e.solicitacao_id) === normalizarId(s.solicitacao_id) && String(e.data_evento || "") <= limite)
                .sort((a,b) => String(a.data_evento).localeCompare(String(b.data_evento)) || String(a.evento_id).localeCompare(String(b.evento_id),undefined,{numeric:true}));
            const status = hist.length ? formatarStatus(hist[hist.length-1].etapa) : "Recebida";
            const atribuicoes = (database.atribuicoes || []).filter(a => normalizarId(a.solicitacao_id) === normalizarId(s.solicitacao_id) && String(a.data || "") <= limite)
                .sort((a,b) => String(a.data).localeCompare(String(b.data)));
            const temHistoricoAtribuicao = (database.atribuicoes || []).some(a => normalizarId(a.solicitacao_id) === normalizarId(s.solicitacao_id));
            const responsavel = atribuicoes.length ? atribuicoes[atribuicoes.length-1].novo_responsavel_id : (temHistoricoAtribuicao ? null : (s.analista_responsavel_id || null));
            if (status === "Concluída") concluidos++;
            else {
                abertos++;
                if (!responsavel) semAnalista++;
                if (status === "Aguardando documentos") aguardando++;
                if (s.prazo_desejado && String(s.prazo_desejado).slice(0,10) < limite.slice(0,10)) atrasados++;
            }
        });
        meses.push({ label: d.toLocaleDateString("pt-BR",{month:"short",year:"2-digit"}).replace(".",""), abertos, concluidos, atrasados, semAnalista, aguardando, total:snapshot.length });
    }
    return meses;
}
function renderizarGraficoEvolucao() {
    const dados = montarSerieMensal();
    if (!dados.length) return `<div class="panel chart-panel"><div class="panel-heading"><div><span class="section-kicker">EVOLUÇÃO MENSAL</span><h2>Histórico de solicitações</h2></div></div><div class="empty-state">Ainda não há dados para montar a evolução mensal.</div></div>`;
    const series = [{k:"abertos",n:"Em aberto"},{k:"concluidos",n:"Concluídos"},{k:"atrasados",n:"Em atraso"},{k:"semAnalista",n:"Sem analista"},{k:"aguardando",n:"Aguardando documentos"},{k:"total",n:"Total de pedidos"}];
    const w=900,h=300,left=42,right=18,top=18,bottom=42, max=Math.max(1,...dados.flatMap(d=>series.map(x=>d[x.k]))), x=i=>left+(dados.length===1?0:i*(w-left-right)/(dados.length-1)), y=v=>top+(h-top-bottom)*(1-v/max);
    const ticks=4, grid=Array.from({length:ticks+1},(_,i)=>{const v=Math.round(max*i/ticks); return `<line x1="${left}" y1="${y(v)}" x2="${w-right}" y2="${y(v)}" class="chart-gridline"/><text x="${left-10}" y="${y(v)+4}" text-anchor="end" class="chart-axis-label">${v}</text>`}).join("");
    const offsets=[-12,16,-24,28,-36,40];
    const paths=series.map((serie,si)=>`<polyline class="chart-line chart-${serie.k}" points="${dados.map((d,i)=>`${x(i)},${y(d[serie.k])}`).join(" ")}"/>${dados.map((d,i)=>`<circle class="chart-point chart-${serie.k}" cx="${x(i)}" cy="${y(d[serie.k])}" r="3"><title>${serie.n}: ${d[serie.k]} · ${d.label}</title></circle><text class="chart-data-label chart-label-${serie.k}" x="${x(i)}" y="${Math.max(12,y(d[serie.k])+offsets[si])}" text-anchor="middle">${d[serie.k]}</text>`).join("")}`).join("");
    const labels=dados.map((d,i)=>`<text x="${x(i)}" y="${h-12}" text-anchor="middle" class="chart-axis-label">${escaparHTML(d.label)}</text>`).join("");
    return `<div class="panel chart-panel"><div class="panel-heading"><div><span class="section-kicker">EVOLUÇÃO MENSAL</span><h2>Comportamento da carteira</h2><p class="panel-intro">Posição acumulada ao final de cada mês, considerando abertura, movimentações e atribuições registradas.</p></div></div><div class="chart-legend">${series.map(s=>`<span><i class="legend-${s.k}"></i>${s.n}</span>`).join("")}</div><div class="chart-scroll"><svg class="management-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolução mensal dos pedidos por situação">${grid}${paths}${labels}</svg></div></div>`;
}

// GESTÃO: visão global e distribuição das tarefas
function renderizarGestao() {
    const resultado = obterResultado();
    const semAtribuicao = resultado.solicitacoes.filter(item => !item.analista_responsavel_id && item.status !== "Concluída");
    const analistas = Object.keys(profissionais).filter(id => id.startsWith("RIS-"));
    const atribuicoes = semAtribuicao.map(item => `<tr><td><strong>${escaparHTML(item.solicitacao_id)}</strong><small class="table-subtext">${escaparHTML(obterNomeEmpresa(item.empresa_id))}</small></td><td>${escaparHTML(nomeProfissional(item.comercial_id))}</td><td>${criarBadge(item.status)}</td><td><select class="assignment-select" data-assignment-id="${escaparHTML(item.solicitacao_id)}"><option value="">Selecione um analista</option>${analistas.map(id => `<option value="${escaparHTML(id)}">${escaparHTML(profissionais[id].nome)}</option>`).join("")}</select></td><td><button class="btn-small" data-assign-id="${escaparHTML(item.solicitacao_id)}">Atribuir</button></td></tr>`).join("");
    document.getElementById("management-content").innerHTML = `
        <div class="panel" id="unassigned-panel"><div class="panel-heading"><div><span class="section-kicker">DISTRIBUIÇÃO DE TRABALHO</span><h2>Atribuir solicitações aos analistas</h2></div><span class="assignment-alert">${semAtribuicao.length} ação(ões) necessária(s)</span></div>
            <p class="panel-intro">Esta fila depende de uma ação do gestor. Ao atribuir um analista, o pedido sai automaticamente desta lista e passa para a carteira do profissional.</p>
            ${atribuicoes.length ? `<div class="table-container"><table><thead><tr><th>Solicitação</th><th>Gerente comercial</th><th>Etapa</th><th>Definir analista</th><th>Ação</th></tr></thead><tbody>${atribuicoes}</tbody></table></div>` : `<div class="empty-state"><strong>Nenhuma ação necessária</strong><span>Todos os pedidos em aberto já possuem um analista responsável.</span></div>`}
        </div>
        ${montarVisaoEquipe(analistas, resultado.solicitacoes)}`;
}
document.getElementById("management-content").addEventListener("click", event => {
    const toggle = event.target.closest("[data-team-toggle]");
    if (toggle) {
        const row = toggle.closest("tr");
        if (toggle.dataset.teamToggle === "analyst") {
            const detail = row?.nextElementSibling;
            if (detail?.classList.contains("team-analyst-details")) {
                detail.hidden = !detail.hidden;
                toggle.setAttribute("aria-expanded", String(!detail.hidden));
                toggle.classList.toggle("is-open", !detail.hidden);
            }
        } else {
            const orders = toggle.nextElementSibling;
            if (orders?.classList.contains("team-orders")) {
                orders.hidden = !orders.hidden;
                toggle.setAttribute("aria-expanded", String(!orders.hidden));
                toggle.classList.toggle("is-open", !orders.hidden);
            }
        }
        return;
    }
    const botao = event.target.closest("[data-assign-id]");
    if (!botao) return;
    try {
        const id = botao.dataset.assignId;
        const select = document.querySelector(`[data-assignment-id="${id}"]`);
        if (!select || !select.value) throw new Error("Selecione um analista antes de salvar.");
        atribuirAnalista(database, id, select.value, perfilAtual);
        exibirToast(`Solicitação ${id} atribuída a ${nomeProfissional(select.value)}.`);
        renderizarGestao();
        renderizarDashboard();
    } catch (erro) { exibirToast(erro.message, true); }
});

// ADMINISTRAÇÃO: exportação completa, campos extras e cadastro de equipe
function obterRegistrosExportacao() {
    const resultado = obterResultado();
    const solicitacoes = resultado.solicitacoes.map(s => ({
        ...s,
        ...(s.campos_adicionais || {}),
        empresa_nome: obterNomeEmpresa(s.empresa_id),
        comercial_nome: nomeProfissional(s.comercial_id),
        analista_nome: nomeProfissional(s.analista_responsavel_id)
    }));
    const eventos = database.eventos.map(e => ({ ...e, profissional_nome: nomeProfissional(e.riscos_id) }));
    const funcionarios = Object.entries(profissionais).map(([id, p]) => ({
        funcionario_id: id, nome: p.nome, cargo: p.cargo, genero: p.genero, iniciais: p.iniciais
    }));
    return {
        Empresas: database.empresas || [],
        Solicitacoes: solicitacoes,
        Historico_Eventos: eventos,
        Historico_Atribuicoes: database.atribuicoes || [],
        Funcionarios: funcionarios,
        Campos_Personalizados: database.camposPersonalizados || [],
        Anexos: database.anexos || []
    };
}
function exportarBaseExcel() {
    if (!perfilAtual.startsWith("GES-")) { exibirToast("Somente o gestor pode exportar a base completa.", true); return; }
    if (!window.XLSX) { exibirToast("A biblioteca de Excel não carregou. Verifique sua conexão e tente novamente.", true); return; }
    const workbook = XLSX.utils.book_new();
    const dados = obterRegistrosExportacao();
    Object.entries(dados).forEach(([nome, registros]) => {
        const linhas = registros.length ? registros : [{ Informacao: "Sem registros" }];
        const sheet = XLSX.utils.json_to_sheet(linhas);
        sheet["!cols"] = Object.keys(linhas[0]).map(chave => ({ wch: Math.min(Math.max(chave.length + 3, 14), 34) }));
        XLSX.utils.book_append_sheet(workbook, sheet, nome.slice(0, 31));
    });
    const r = obterResultado();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([{
        Data_Referencia: database.dataReferencia, Total_Solicitacoes: r.total,
        Em_Aberto: r.abertos, Em_Atraso: r.atrasados,
        Aguardando_Documentos: r.aguardandoDocumentos,
        Total_Eventos: database.eventos.length, Total_Atribuicoes: (database.atribuicoes || []).length
    }]), "Resumo");
    XLSX.writeFile(workbook, `Workbench_Credito_Atacado_${database.dataReferencia || "base"}.xlsx`);
    exibirToast("Excel gerado com a base completa e o histórico.");
}
function renderizarAdministracao() {
    if (!perfilAtual.startsWith("GES-")) {
        document.getElementById("administration-content").innerHTML = `<div class="empty-state">Área exclusiva da Gestão.</div>`;
        return;
    }
    const funcionarios = Object.entries(profissionais).map(([id, pessoa]) =>
        `<tr><td><strong>${escaparHTML(pessoa.nome)}</strong><small class="table-subtext">${escaparHTML(id)}</small></td><td>${escaparHTML(pessoa.cargo)}</td><td>${escaparHTML(pessoa.genero === "mulher" ? "Feminino" : "Masculino")}</td><td><div class="admin-row-actions"><button type="button" class="btn-small" data-edit-employee="${escaparHTML(id)}">Editar</button><button type="button" class="btn-small btn-danger-soft" data-remove-employee="${escaparHTML(id)}">Remover</button></div></td></tr>`
    ).join("");
    const campos = (database.camposPersonalizados || []).map(c =>
        `<tr><td><strong>${escaparHTML(c.nome)}</strong></td><td>${escaparHTML(c.tipo || "text")}${c.tipo === "select" ? `<small class="table-subtext">${(c.opcoes || []).map(escaparHTML).join(", ")}</small>` : ""}</td><td>${c.obrigatorio ? "Sim" : "Não"}</td><td>${c.ativo === false ? "Inativo" : "Ativo"}</td><td><button type="button" class="btn-small btn-danger-soft" data-remove-custom-field="${escaparHTML(c.id)}">Remover</button></td></tr>`
    ).join("");
    const employeeOptions = Object.entries(profissionais).map(([id, pessoa]) => `<option value="${escaparHTML(id)}">${escaparHTML(pessoa.nome)} · ${escaparHTML(id)}</option>`).join("");
    const camposComValores = [
        {value:"empresa",label:"Empresa", values:(database.empresas||[]).map(e=>({value:e.empresa_id,label:e.nome_fantasia||e.empresa_id}))},
        {value:"tipo",label:"Tipo de solicitação",values:[...new Set(["Nova analise","Revisao","Atualizacao",...((database.opcoesFormulario||{}).tipo||[])])].map(v=>({value:v,label:v}))},
        {value:"prioridade",label:"Prioridade",values:[...new Set(["Alta","Media","Baixa",...((database.opcoesFormulario||{}).prioridade||[])])].map(v=>({value:v,label:v}))},
        ...(database.camposPersonalizados||[]).filter(c=>c.ativo!==false).map(c=>({value:`custom:${c.id}`,label:c.nome,values:(c.opcoes||[]).map(v=>({value:v,label:v}))}))
    ];
    document.getElementById("administration-content").innerHTML = `
        <div class="panel export-panel"><div class="panel-heading"><div><span class="section-kicker">EXTRAÇÃO DE DADOS</span><h2>Exportar base completa</h2></div><span class="export-mark">XLSX</span></div><p class="panel-intro">Arquivo Excel com empresas, solicitações, status atual, histórico completo de eventos, atribuições, funcionários, campos personalizados e registros de anexos.</p><button type="button" class="btn-primary" id="export-excel-button">↓ Gerar Excel completo</button></div>
        <div class="admin-columns">
            <div class="panel"><div class="panel-heading"><div><span class="section-kicker">FORMULÁRIO COMERCIAL</span><h2>Adicionar informação ao formulário</h2></div></div>
                <p class="panel-intro">Escolha uma ação para exibir somente o formulário correspondente.</p>
                <div class="admin-mode-switch"><button type="button" class="btn-primary is-active" data-admin-mode="field">Novo Campo</button><button type="button" class="btn-secondary" data-admin-mode="value">Novo Valor</button></div>
                <div class="admin-choice-block" data-admin-panel="field"><h3>Novo Campo</h3><p class="panel-intro">Cria uma nova caixa de informação no formulário Comercial.</p>
                    <form id="custom-field-form"><div class="form-group"><label for="custom-field-name">Nome do novo campo *</label><input id="custom-field-name" name="nome" required maxlength="60" placeholder="Ex.: Faturamento anual"></div>
                        <div class="form-grid admin-form-grid"><div class="form-group"><label for="custom-field-type">Tipo de informação</label><select id="custom-field-type" name="tipo"><option value="text">Texto</option><option value="number">Número</option><option value="date">Data</option><option value="email">E-mail</option><option value="select">Lista suspensa</option></select></div><div class="form-group"><label for="custom-field-required">Obrigatoriedade</label><select id="custom-field-required" name="obrigatorio"><option value="false">Opcional</option><option value="true">Obrigatório</option></select></div></div>
                        <div class="form-group admin-field-spaced"><label for="custom-field-placeholder">Texto de orientação</label><input id="custom-field-placeholder" name="placeholder" maxlength="90" placeholder="Ex.: Preencha esta informação"></div><div class="form-group admin-field-spaced" id="custom-field-options-wrap" hidden><label for="custom-field-options">Opções iniciais (separadas por ponto e vírgula)</label><input id="custom-field-options" name="opcoes" placeholder="Ex.: Nacional; Internacional; Misto"></div><div class="form-actions"><button class="btn-primary" type="submit">Adicionar novo campo</button></div>
                    </form>
                </div>
                <div class="admin-choice-block" data-admin-panel="value" hidden><h3>Novo Valor</h3><p class="panel-intro">Adiciona uma opção a um campo que já existe no formulário Comercial.</p>
                    <form id="custom-option-form"><div class="form-group"><label for="existing-field-select">Selecione o campo *</label><select id="existing-field-select" name="campo" required>${camposComValores.map(c=>`<option value="${escaparHTML(c.value)}">${escaparHTML(c.label)}</option>`).join("")}</select></div>
                        <div class="form-group admin-field-spaced"><label for="new-option-value">Insira o novo valor *</label><input id="new-option-value" name="valor" required maxlength="80" placeholder="Digite a nova opção"></div><div class="form-actions"><button class="btn-primary" type="submit">Adicionar valor</button></div></form>
                    <div class="admin-values-manager"><h4>Valores existentes</h4><div id="existing-values-list"></div></div>
                </div>
                <div class="admin-table-wrap">${campos ? `<div class="table-container"><table><thead><tr><th>Campo</th><th>Tipo</th><th>Obrigatório</th><th>Status</th><th>Ação</th></tr></thead><tbody>${campos}</tbody></table></div>` : `<div class="empty-state compact-empty">Nenhum campo personalizado cadastrado.</div>`}</div>
            </div>
            <div class="panel"><div class="panel-heading"><div><span class="section-kicker">EQUIPE</span><h2>Adicionar profissional</h2></div></div><p class="panel-intro">Cadastre novos profissionais ou selecione alguém da equipe para editar seus dados.</p>
                <form id="employee-form"><input type="hidden" name="edit_id" id="employee-edit-id"><div class="form-group"><label for="employee-edit-select">Editar profissional existente</label><select id="employee-edit-select"><option value="">Novo cadastro</option>${employeeOptions}</select></div>
                    <div class="form-group"><label for="employee-name">Nome completo *</label><input id="employee-name" name="nome" required maxlength="80" placeholder="Nome e sobrenome"></div>
                    <div class="form-grid admin-form-grid"><div class="form-group"><label for="employee-role">Área *</label><select id="employee-role" name="perfil"><option value="RIS">Analista de Riscos</option><option value="COM">Gerente Comercial</option><option value="GES">Gestor</option></select></div><div class="form-group"><label for="employee-gender">Avatar</label><select id="employee-gender" name="genero"><option value="homem">Masculino</option><option value="mulher">Feminino</option></select></div></div>
                    <div class="form-actions"><button class="btn-primary" type="submit" id="employee-submit-button">Cadastrar profissional</button><button class="btn-secondary" type="button" id="employee-cancel-edit" hidden>Cancelar edição</button></div>
                </form>
                <div class="admin-table-wrap"><div class="table-container"><table><thead><tr><th>Profissional</th><th>Área</th><th>Avatar</th><th>Ação</th></tr></thead><tbody>${funcionarios}</tbody></table></div></div>
            </div>
        </div>`;
    atualizarListaValoresAdmin();
}
function atualizarListaValoresAdmin() {
    const select=document.getElementById("existing-field-select"), alvo=document.getElementById("existing-values-list");
    if(!select||!alvo) return;
    const campo=select.value; let valores=[];
    if(campo==="empresa") valores=(database.empresas||[]).map(e=>({value:e.empresa_id,label:e.nome_fantasia||e.empresa_id}));
    else if(campo==="tipo"||campo==="prioridade") valores=[...new Set([...(campo==="tipo"?["Nova analise","Revisao","Atualizacao"]:["Alta","Media","Baixa"]),...((database.opcoesFormulario||{})[campo]||[])])].filter(v=>!((database.valoresRemovidosFormulario||{})[campo]||[]).includes(v)).map(v=>({value:v,label:v}));
    else if(campo.startsWith("custom:")){const c=(database.camposPersonalizados||[]).find(x=>x.id===campo.slice(7)); valores=(c?.opcoes||[]).map(v=>({value:v,label:v}));}
    alvo.innerHTML=valores.length?`<ul class="admin-value-list">${valores.map(v=>`<li><span>${escaparHTML(v.label)}</span><button type="button" class="btn-small btn-danger-soft" data-remove-option-field="${escaparHTML(campo)}" data-remove-option-value="${escaparHTML(v.value)}">Remover</button></li>`).join("")}</ul>`:`<p class="empty-state compact-empty">Nenhum valor cadastrado.</p>`;
}
function limparFormularioFuncionario(){const f=document.getElementById("employee-form"); if(!f)return; f.reset(); document.getElementById("employee-edit-id").value=""; document.getElementById("employee-edit-select").value=""; document.getElementById("employee-submit-button").textContent="Cadastrar profissional"; document.getElementById("employee-cancel-edit").hidden=true;}
document.getElementById("administration-content").addEventListener("click", event => {
    if (event.target.closest("#export-excel-button")) { exportarBaseExcel(); return; }
    const mode=event.target.closest("[data-admin-mode]"); if(mode){document.querySelectorAll("[data-admin-mode]").forEach(b=>b.classList.toggle("is-active",b===mode)); document.querySelectorAll("[data-admin-panel]").forEach(p=>p.hidden=p.dataset.adminPanel!==mode.dataset.adminMode); return;}
    const removeField=event.target.closest("[data-remove-custom-field]"); if(removeField){const id=removeField.dataset.removeCustomField; database.camposPersonalizados=(database.camposPersonalizados||[]).filter(c=>c.id!==id); salvarBanco(database); renderizarAdministracao(); preencherEmpresas(); exibirToast("Campo removido dos novos formulários. Dados já registrados foram preservados."); return;}
    const removeValue=event.target.closest("[data-remove-option-field]"); if(removeValue){const field=removeValue.dataset.removeOptionField, value=removeValue.dataset.removeOptionValue; if(!confirm(`Remover o valor “${value}” deste campo?`))return;
        if(field==="empresa"){if((database.solicitacoes||[]).some(s=>String(s.empresa_id)===value)){exibirToast("Esta empresa já possui solicitações vinculadas e não pode ser removida.",true);return;} database.empresas=(database.empresas||[]).filter(e=>String(e.empresa_id)!==value);}
        else if(field.startsWith("custom:")){const c=(database.camposPersonalizados||[]).find(x=>x.id===field.slice(7)); if(c)c.opcoes=(c.opcoes||[]).filter(v=>String(v)!==value);}
        else {database.opcoesFormulario ||= {}; database.valoresRemovidosFormulario ||= {}; const base=field==="tipo"?["Nova analise","Revisao","Atualizacao"]:["Alta","Media","Baixa"]; if(base.includes(value)){database.valoresRemovidosFormulario[field] ||= []; if(!database.valoresRemovidosFormulario[field].includes(value))database.valoresRemovidosFormulario[field].push(value);} database.opcoesFormulario[field]=(database.opcoesFormulario[field]||[]).filter(v=>String(v)!==value);}
        salvarBanco(database); renderizarAdministracao(); preencherEmpresas(); document.querySelector('[data-admin-mode="value"]')?.click(); document.getElementById("existing-field-select").value=field; atualizarListaValoresAdmin(); exibirToast("Valor removido do formulário."); return;
    }
    const edit=event.target.closest("[data-edit-employee]"); if(edit){const id=edit.dataset.editEmployee,p=profissionais[id]; if(!p)return; document.getElementById("employee-edit-select").value=id; document.getElementById("employee-edit-id").value=id; document.getElementById("employee-name").value=p.nome; document.getElementById("employee-role").value=id.split("-")[0]; document.getElementById("employee-gender").value=p.genero; document.getElementById("employee-submit-button").textContent="Salvar alterações"; document.getElementById("employee-cancel-edit").hidden=false; document.getElementById("employee-form").scrollIntoView({behavior:"smooth",block:"center"}); return;}
    const removeEmployee=event.target.closest("[data-remove-employee]"); if(removeEmployee){const id=removeEmployee.dataset.removeEmployee; if(id===perfilAtual){exibirToast("Não é possível remover o perfil que está ativo no momento.",true);return;} const emUso=(database.solicitacoes||[]).some(x=>x.comercial_id===id||x.analista_responsavel_id===id)||(database.eventos||[]).some(x=>x.riscos_id===id)||(database.atribuicoes||[]).some(x=>x.novo_responsavel_id===id||x.responsavel_anterior_id===id); if(emUso){exibirToast("Este profissional possui solicitações ou histórico vinculado e não pode ser removido.",true);return;} if(!confirm(`Remover ${profissionais[id]?.nome||id} da equipe?`))return; delete profissionais[id]; database.funcionariosRemovidos ||= []; if(!database.funcionariosRemovidos.includes(id))database.funcionariosRemovidos.push(id); database.funcionarios=(database.funcionarios||[]).filter(x=>x.id!==id); salvarBanco(database); atualizarSeletorPerfis(); renderizarAdministracao(); exibirToast("Profissional removido."); return;}
});
document.getElementById("administration-content").addEventListener("change", event => {
    if (event.target.id === "custom-field-type") { const wrap=document.getElementById("custom-field-options-wrap"); if(wrap)wrap.hidden=event.target.value!=="select"; }
    if (event.target.id === "existing-field-select") atualizarListaValoresAdmin();
    if (event.target.id === "employee-edit-select") {const id=event.target.value; if(!id){limparFormularioFuncionario();return;} const p=profissionais[id]; if(!p)return; document.getElementById("employee-edit-id").value=id; document.getElementById("employee-name").value=p.nome; document.getElementById("employee-role").value=id.split("-")[0]; document.getElementById("employee-gender").value=p.genero; document.getElementById("employee-submit-button").textContent="Salvar alterações"; document.getElementById("employee-cancel-edit").hidden=false;}
});
document.getElementById("administration-content").addEventListener("click", event => {if(event.target.id==="employee-cancel-edit")limparFormularioFuncionario();});
document.getElementById("administration-content").addEventListener("submit", event => {
    event.preventDefault();
    if (!perfilAtual.startsWith("GES-")) { exibirToast("Ação exclusiva da Gestão.", true); return; }
    try {
        if (event.target.id === "custom-field-form") {
            const dados = Object.fromEntries(new FormData(event.target).entries());
            const nome = dados.nome.trim();
            if (dados.tipo === "select" && !String(dados.opcoes || "").split(";").map(x => x.trim()).filter(Boolean).length) throw new Error("Informe ao menos uma opção inicial para a lista suspensa.");
            if ((database.camposPersonalizados || []).some(c => c.nome.toLowerCase() === nome.toLowerCase())) throw new Error("Já existe um campo com esse nome.");
            database.camposPersonalizados.push({
                id: `campo_${Date.now().toString(36)}`, nome, tipo: dados.tipo,
                obrigatorio: dados.obrigatorio === "true", placeholder: dados.placeholder || "",
                opcoes: dados.tipo === "select" ? String(dados.opcoes || "").split(";").map(x => x.trim()).filter(Boolean) : [],
                ativo: true, criado_por: perfilAtual, criado_em: new Date().toISOString()
            });
            salvarBanco(database);
            renderizarAdministracao();
            exibirToast("Campo adicionado ao formulário Comercial.");
            return;
        }
        if (event.target.id === "custom-option-form") {
            const dados = Object.fromEntries(new FormData(event.target).entries());
            const valor = dados.valor.trim();
            const campo = dados.campo;
            if (!valor) throw new Error("Informe o novo valor.");
            if (campo === "empresa") {
                if ((database.empresas||[]).some(e=>String(e.nome_fantasia||e.empresa_id).toLowerCase()===valor.toLowerCase())) throw new Error("Essa empresa já existe.");
                const baseId=valor.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,24)||"EMPRESA";
                let id=baseId,n=2; while((database.empresas||[]).some(e=>String(e.empresa_id)===id))id=`${baseId}_${n++}`;
                database.empresas.push({empresa_id:id,nome_fantasia:valor});
            } else if (campo.startsWith("custom:")) {
                const id = campo.slice(7);
                const definicao = (database.camposPersonalizados || []).find(c => c.id === id && c.ativo !== false);
                if (!definicao) throw new Error("Selecione um campo válido.");
                if (definicao.tipo !== "select") { definicao.tipo = "select"; definicao.opcoes = []; }
                definicao.opcoes = definicao.opcoes || [];
                if (definicao.opcoes.some(x => String(x).toLowerCase() === valor.toLowerCase())) throw new Error("Esse valor já existe no campo selecionado.");
                definicao.opcoes.push(valor);
            } else {
                database.valoresRemovidosFormulario ||= {}; database.valoresRemovidosFormulario[campo]=(database.valoresRemovidosFormulario[campo]||[]).filter(v=>v!==valor);
                database.opcoesFormulario = database.opcoesFormulario || {};
                database.opcoesFormulario[campo] = database.opcoesFormulario[campo] || [];
                if (database.opcoesFormulario[campo].some(x => String(x).toLowerCase() === valor.toLowerCase())) throw new Error("Esse valor já existe no campo selecionado.");
                database.opcoesFormulario[campo].push(valor);
            }
            salvarBanco(database);
            renderizarAdministracao();
            preencherEmpresas();
            exibirToast("Novo valor adicionado ao campo selecionado.");
            return;
        }
        if (event.target.id === "employee-form") {
            const dados=Object.fromEntries(new FormData(event.target).entries()), editId=dados.edit_id, nome=dados.nome.trim(), prefixo=dados.perfil;
            const duplicado=Object.entries(profissionais).some(([id,p])=>id!==editId&&p.nome.toLowerCase()===nome.toLowerCase()); if(duplicado)throw new Error("Já existe um profissional cadastrado com esse nome.");
            const cargo=prefixo==="RIS"?"Analista de Riscos":prefixo==="COM"?"Gerente Comercial":"Gestor de Crédito Atacado", iniciais=nome.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
            if(editId){const novoIdPrefix=prefixo; const idAtual=editId; let novoId=idAtual;
                if(!idAtual.startsWith(`${novoIdPrefix}-`)){const nums=Object.keys(profissionais).filter(id=>id.startsWith(`${novoIdPrefix}-`)).map(id=>Number((id.match(/(\d+)$/)||[])[1]||0)); novoId=`${novoIdPrefix}-${String(Math.max(0,...nums)+1).padStart(2,"0")}`;
                    for(const pedido of database.solicitacoes||[]){if(pedido.comercial_id===idAtual)pedido.comercial_id=novoId;if(pedido.analista_responsavel_id===idAtual)pedido.analista_responsavel_id=novoId;}
                    for(const ev of database.eventos||[])if(ev.riscos_id===idAtual)ev.riscos_id=novoId;
                    for(const at of database.atribuicoes||[]){if(at.novo_responsavel_id===idAtual)at.novo_responsavel_id=novoId;if(at.responsavel_anterior_id===idAtual)at.responsavel_anterior_id=novoId;}
                    delete profissionais[idAtual]; database.funcionariosRemovidos ||= []; if(!database.funcionariosRemovidos.includes(idAtual))database.funcionariosRemovidos.push(idAtual); const registro=(database.funcionarios||[]).find(x=>x.id===idAtual); if(registro)registro.id=novoId;
                }
                profissionais[novoId]={nome,cargo,genero:dados.genero,iniciais}; let registro=(database.funcionarios||[]).find(x=>x.id===novoId); if(!registro){registro={id:novoId};database.funcionarios.push(registro);} Object.assign(registro,{nome,cargo,genero:dados.genero,iniciais});
                if(perfilAtual===idAtual)perfilAtual=novoId;
                salvarBanco(database); atualizarSeletorPerfis(); atualizarIdentidade(); atualizarNavegacao(); renderizarAdministracao(); exibirToast("Dados do profissional atualizados.");
            } else {const existentes=Object.keys(profissionais).filter(id=>id.startsWith(`${prefixo}-`)).map(id=>Number((id.match(/(\d+)$/)||[])[1]||0)); const novoId=`${prefixo}-${String(Math.max(0,...existentes)+1).padStart(2,"0")}`; database.funcionariosRemovidos=(database.funcionariosRemovidos||[]).filter(id=>id!==novoId); profissionais[novoId]={nome,cargo,genero:dados.genero,iniciais}; database.funcionarios.push({id:novoId,nome,cargo,genero:dados.genero,iniciais,criado_por:perfilAtual,criado_em:new Date().toISOString()}); salvarBanco(database); atualizarSeletorPerfis(); renderizarAdministracao(); exibirToast(`${nome} cadastrado com o perfil ${novoId}.`);}
        }
    } catch (erro) { exibirToast(erro.message, true); }
});

// INTERAÇÕES GLOBAIS: cards, etapas e modais

document.getElementById("dashboard-content").addEventListener("click", event => {
    const card = event.target.closest("[data-dashboard-filter]");
    if (!card) return;
    const lista = obterSolicitacoesDoPerfil();
    const chave = card.dataset.dashboardFilter;
    const filtradas = ({
        todos: lista,
        abertos: lista.filter(s => s.aberta),
        aguardando: lista.filter(s => s.aguardandoDocumentos),
        atrasados: lista.filter(s => s.atrasada),
        concluidas: lista.filter(s => s.status === "Concluída"),
        "sem-analista": lista.filter(s => !s.analista_responsavel_id && s.status !== "Concluída")
    })[chave] || [];
    const titulos = { todos: "Todas as solicitações", abertos: "Solicitações em aberto", aguardando: "Aguardando documentos", atrasados: "Solicitações em atraso", concluidas: "Solicitações concluídas", "sem-analista": "Solicitações sem analista" };
    abrirListaIndicador(titulos[chave], filtradas, `${filtradas.length} solicitação(ões) encontrada(s) na carteira.`);
});
document.getElementById("risks-list").addEventListener("click", event => {
    const etapa = event.target.closest("[data-stage]");
    if (!etapa) return;
    const form = etapa.closest(".risk-form");
    form.querySelector('[name="etapa"]').value = etapa.dataset.stage;
    form.querySelectorAll(".stage-step").forEach(botao => botao.classList.toggle("is-selected", botao === etapa));
});
document.getElementById("modal-body").addEventListener("click", event => {
    const goUnassigned = event.target.closest("[data-go-unassigned]");
    if (goUnassigned) { fecharModal(); navegar("gestao"); requestAnimationFrame(()=>requestAnimationFrame(()=>document.getElementById("unassigned-panel")?.scrollIntoView({behavior:"smooth",block:"start"}))); return; }
    const individual = event.target.closest("[data-insight-open]");
    if (individual) { abrirPedidoDoInsight(individual.dataset.insightOpen); return; }
    const todos = event.target.closest("[data-insight-view-all]");
    if (todos) {
        const ids = todos.dataset.requestIds.split("|");
        const lista = obterResultado().solicitacoes.filter(s => ids.includes(s.solicitacao_id));
        abrirListaIndicador(todos.dataset.insightViewAll, lista, `${lista.length} pedido(s) encontrado(s). Clique em uma solicitação para abri-la.`);
    }
});
document.getElementById("interaction-modal").addEventListener("click", event => {
    if (event.target.matches("[data-modal-close]") || event.target.classList.contains("modal-overlay")) fecharModal();
});
document.addEventListener("keydown", event => { if (event.key === "Escape") fecharModal(); });

// INICIALIZAÇÃO
async function iniciarAplicacao() {
    try {
        database = await carregarBanco();
        (database.funcionariosRemovidos || []).forEach(id => { delete profissionais[id]; });
        (database.funcionarios || []).forEach(p => {
            if (p.id && p.nome && !(database.funcionariosRemovidos || []).includes(p.id)) profissionais[p.id] = {
                nome: p.nome,
                cargo: p.cargo || (p.id.startsWith("RIS-") ? "Analista de Riscos" : p.id.startsWith("GES-") ? "Gestor de Crédito Atacado" : "Gerente Comercial"),
                genero: p.genero || "homem",
                iniciais: p.iniciais || p.nome.split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase()
            };
        });
        atualizarSeletorPerfis();
        document.getElementById("reference-date").textContent = formatarData(database.dataReferencia);
        document.getElementById("profile-select").value = perfilAtual;
        document.getElementById("navigation").addEventListener("click", event => {
            const botao = event.target.closest("[data-page]");
            if (botao) navegar(botao.dataset.page);
        });
        document.getElementById("profile-select").addEventListener("change", event => {
            perfilAtual = event.target.value;
            atualizarNavegacao();
            mostrarInsightsPerfil();
        });
        atualizarNavegacao();
        mostrarInsightsPerfil();
        console.log("Workbench iniciado:", database);
    } catch (erro) {
        console.error("Erro ao iniciar o Workbench:", erro);
        exibirToast("Não foi possível iniciar a aplicação. Verifique o console.", true);
    }
}
iniciarAplicacao();
