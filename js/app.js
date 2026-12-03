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
        blocos.push(renderizarInsightPedidos("Pedidos sem analista", semAnalista));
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
    const cards = ehGestor ? [
        { label: "Total de solicitações", valor: resultado.length, descricao: "Registros da operação" },
        { label: "Em aberto", valor: abertos, descricao: "Ainda em andamento" },
        { label: "Em atraso", valor: atrasados, descricao: "Prazo ultrapassado", classe: "warning" },
        { label: "Concluídas", valor: concluidas, descricao: "Solicitações finalizadas", classe: "success" }
    ] : [
        { label: "Total na carteira", valor: resultado.length, descricao: "Solicitações vinculadas ao perfil" },
        { label: "Em aberto", valor: abertos, descricao: "Ainda em andamento" },
        { label: "Aguardando documentos", valor: aguardando, descricao: "Pendência de informação", classe: "warning" },
        { label: "Concluídas", valor: concluidas, descricao: "Solicitações finalizadas", classe: "success" }
    ];
    document.getElementById("dashboard-subtitle").textContent = perfilAtual.startsWith("GES-") ? "Visão consolidada de todas as solicitações." : `Olá, ${profissionais[perfilAtual].nome}. Veja o resumo da sua carteira.`;
    const recentes = [...resultado].sort((a, b) => b.solicitacao_id.localeCompare(a.solicitacao_id, undefined, { numeric: true })).slice(0, 8);
    document.getElementById("dashboard-content").innerHTML = `<div class="metric-grid">${cards.map((card, i) => `<button type="button" class="metric-card metric-card-button ${card.classe || ""}" data-dashboard-filter="${(ehGestor ? ["todos", "abertos", "atrasados", "concluidas"] : ["todos", "abertos", "aguardando", "concluidas"])[i]}"><span class="metric-label">${card.label}</span><strong class="metric-value">${card.valor}</strong><p class="metric-description">${card.descricao}</p><span class="metric-hint">Clique para visualizar →</span></button>`).join("")}</div><div class="panel"><div class="panel-heading"><div><span class="section-kicker">ACOMPANHAMENTO</span><h2>${perfilAtual.startsWith("GES-") ? "Solicitações recentes da operação" : "Solicitações recentes da minha carteira"}</h2></div></div>${renderizarTabela(recentes, perfilAtual.startsWith("GES-"))}</div>`;
}

// COMERCIAL
function preencherEmpresas() {
    const select = document.getElementById("empresa");
    select.innerHTML = `<option value="">Selecione uma empresa</option>${database.empresas.map(empresa => `<option value="${escaparHTML(empresa.empresa_id)}">${escaparHTML(empresa.nome_fantasia || empresa.empresa_id)}</option>`).join("")}`;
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
        return `<div class="form-group"><label for="campo-extra-${escaparHTML(c.id)}">${escaparHTML(c.nome)}${c.obrigatorio ? " *" : ""}</label><input id="campo-extra-${escaparHTML(c.id)}" name="custom_${escaparHTML(c.id)}" type="${tipo}" ${c.obrigatorio ? "required" : ""} placeholder="${escaparHTML(c.placeholder || "")}"></div>`;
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

// GESTÃO: visão global e distribuição das tarefas
function renderizarGestao() {
    const resultado = obterResultado();
    const concluidas = resultado.solicitacoes.filter(item => item.status === "Concluída").length;
    const naoAtribuidas = resultado.solicitacoes.filter(item => !item.analista_responsavel_id && item.status !== "Concluída").length;
    const linhasFuncionarios = Object.keys(profissionais).filter(id => id.startsWith("COM-") || id.startsWith("RIS-")).map(id => {
        const pedidos = resultado.solicitacoes.filter(item => id.startsWith("COM-") ? item.comercial_id === id : item.analista_responsavel_id === id);
        return { id, nome: profissionais[id].nome, tipo: id.startsWith("COM-") ? "Comercial" : "Riscos", total: pedidos.length, abertos: pedidos.filter(item => item.aberta).length, concluidos: pedidos.filter(item => item.status === "Concluída").length, atrasados: pedidos.filter(item => item.atrasada).length };
    });
    const analistas = Object.keys(profissionais).filter(id => id.startsWith("RIS-"));
    const atribuicoes = resultado.solicitacoes.filter(item => item.status !== "Concluída").map(item => `<tr><td><strong>${escaparHTML(item.solicitacao_id)}</strong><small class="table-subtext">${escaparHTML(obterNomeEmpresa(item.empresa_id))}</small></td><td>${escaparHTML(nomeProfissional(item.comercial_id))}</td><td>${criarBadge(item.status)}</td><td><select class="assignment-select" data-assignment-id="${escaparHTML(item.solicitacao_id)}"><option value="">Não atribuído</option>${analistas.map(id => `<option value="${id}" ${item.analista_responsavel_id === id ? "selected" : ""}>${escaparHTML(profissionais[id].nome)}</option>`).join("")}</select></td><td><button class="btn-small" data-assign-id="${escaparHTML(item.solicitacao_id)}">Salvar</button></td></tr>`).join("");

    document.getElementById("management-content").innerHTML = `
        <div class="metric-grid management-metrics">
            <button type="button" class="metric-card metric-card-button" data-management-filter="todos"><span class="metric-label">Total de solicitações</span><strong class="metric-value">${resultado.total}</strong><p class="metric-description">Registros na base</p><span class="metric-hint">Clique para visualizar →</span></button>
            <button type="button" class="metric-card metric-card-button" data-management-filter="abertos"><span class="metric-label">Em aberto</span><strong class="metric-value">${resultado.abertos}</strong><p class="metric-description">Em andamento</p><span class="metric-hint">Clique para visualizar →</span></button>
            <button type="button" class="metric-card metric-card-button success" data-management-filter="concluidas"><span class="metric-label">Concluídas</span><strong class="metric-value">${concluidas}</strong><p class="metric-description">Finalizadas</p><span class="metric-hint">Clique para visualizar →</span></button>
            <button type="button" class="metric-card metric-card-button warning" data-management-filter="atrasados"><span class="metric-label">Em atraso</span><strong class="metric-value">${resultado.atrasados}</strong><p class="metric-description">Prazo ultrapassado</p><span class="metric-hint">Clique para visualizar →</span></button>
            <button type="button" class="metric-card metric-card-button" data-management-filter="nao-atribuidos"><span class="metric-label">Sem analista</span><strong class="metric-value">${naoAtribuidas}</strong><p class="metric-description">Aguardando distribuição</p><span class="metric-hint">Clique para visualizar →</span></button>
            <button type="button" class="metric-card metric-card-button" data-management-filter="aguardando"><span class="metric-label">Aguardando documentos</span><strong class="metric-value">${resultado.aguardandoDocumentos}</strong><p class="metric-description">Pendência de informação</p><span class="metric-hint">Clique para visualizar →</span></button>
        </div>
        <div class="panel"><div class="panel-heading"><div><span class="section-kicker">DISTRIBUIÇÃO DE TRABALHO</span><h2>Atribuir solicitações aos analistas</h2></div><span class="assignment-alert">${naoAtribuidas} sem responsável</span></div>
            <p class="panel-intro">Selecione o analista responsável por cada solicitação. A transferência não apaga o histórico de movimentações.</p>
            ${atribuicoes.length ? `<div class="table-container"><table><thead><tr><th>Solicitação</th><th>Comercial</th><th>Etapa</th><th>Analista responsável</th><th>Ação</th></tr></thead><tbody>${atribuicoes}</tbody></table></div>` : `<div class="empty-state">Não há solicitações em aberto para distribuir.</div>`}
        </div>
        <div class="panel"><div class="panel-heading"><div><span class="section-kicker">VISÃO DA EQUIPE</span><h2>Desempenho por funcionário</h2></div></div><div class="table-container"><table><thead><tr><th>Funcionário</th><th>Área</th><th>Total associado</th><th>Em aberto</th><th>Concluídos</th><th>Vencidos</th></tr></thead><tbody>${linhasFuncionarios.map(item => `<tr><td><strong>${escaparHTML(item.nome)}</strong><small class="table-subtext">${item.id}</small></td><td>${item.tipo}</td><td>${item.total}</td><td>${item.abertos}</td><td>${item.concluidos}</td><td class="${item.atrasados ? "status-atrasada" : ""}">${item.atrasados}</td></tr>`).join("")}</tbody></table></div><p class="metric-description">Comercial é contabilizado pelas solicitações cadastradas; Riscos, pelas solicitações atualmente atribuídas.</p></div>
        <div class="panel"><div class="panel-heading"><div><span class="section-kicker">BASE OPERACIONAL</span><h2>Todas as solicitações</h2></div></div>${renderizarTabela(resultado.solicitacoes, true)}</div>`;
}
document.getElementById("management-content").addEventListener("click", event => {
    const filtro = event.target.closest("[data-management-filter]");
    if (filtro) {
        const lista = obterResultado().solicitacoes;
        const chave = filtro.dataset.managementFilter;
        const filtradas = ({ todos: lista, abertos: lista.filter(s => s.aberta), concluidas: lista.filter(s => s.status === "Concluída"), atrasados: lista.filter(s => s.atrasada), "nao-atribuidos": lista.filter(s => !s.analista_responsavel_id && s.status !== "Concluída"), aguardando: lista.filter(s => s.aguardandoDocumentos) })[chave] || [];
        const titulos = { todos: "Todas as solicitações", abertos: "Solicitações em aberto", concluidas: "Solicitações concluídas", atrasados: "Solicitações em atraso", "nao-atribuidos": "Solicitações sem analista", aguardando: "Aguardando documentos" };
        abrirListaIndicador(titulos[chave], filtradas, `${filtradas.length} solicitação(ões) encontrada(s).`);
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
    const funcionarios = Object.entries(profissionais).map(([id, p]) =>
        `<tr><td><strong>${escaparHTML(p.nome)}</strong><small class="table-subtext">${escaparHTML(id)}</small></td><td>${escaparHTML(p.cargo)}</td><td>${escaparHTML(p.genero === "mulher" ? "Feminino" : "Masculino")}</td></tr>`
    ).join("");
    const campos = (database.camposPersonalizados || []).map(c =>
        `<tr><td><strong>${escaparHTML(c.nome)}</strong></td><td>${escaparHTML(c.tipo || "text")}</td><td>${c.obrigatorio ? "Sim" : "Não"}</td><td>${c.ativo === false ? "Inativo" : "Ativo"}</td><td><button type="button" class="btn-small btn-danger-soft" data-remove-custom-field="${escaparHTML(c.id)}">Remover</button></td></tr>`
    ).join("");
    document.getElementById("administration-content").innerHTML = `
        <div class="panel export-panel">
            <div class="panel-heading"><div><span class="section-kicker">EXTRAÇÃO DE DADOS</span><h2>Exportar base completa</h2></div><span class="export-mark">XLSX</span></div>
            <p class="panel-intro">Arquivo Excel com empresas, solicitações, status atual, histórico completo de eventos, atribuições, funcionários, campos personalizados e registros de anexos.</p>
            <button type="button" class="btn-primary" id="export-excel-button">↓ Gerar Excel completo</button>
        </div>
        <div class="admin-columns">
            <div class="panel">
                <div class="panel-heading"><div><span class="section-kicker">FORMULÁRIO COMERCIAL</span><h2>Adicionar informação ao formulário</h2></div></div>
                <p class="panel-intro">Os campos cadastrados aparecem em novas solicitações e seus valores ficam registrados no pedido e no Excel.</p>
                <form id="custom-field-form">
                    <div class="form-group"><label for="custom-field-name">Nome do campo *</label><input id="custom-field-name" name="nome" required maxlength="60" placeholder="Ex.: Faturamento anual"></div>
                    <div class="form-grid admin-form-grid">
                        <div class="form-group"><label for="custom-field-type">Tipo</label><select id="custom-field-type" name="tipo"><option value="text">Texto</option><option value="number">Número</option><option value="date">Data</option><option value="email">E-mail</option></select></div>
                        <div class="form-group"><label for="custom-field-required">Obrigatoriedade</label><select id="custom-field-required" name="obrigatorio"><option value="false">Opcional</option><option value="true">Obrigatório</option></select></div>
                    </div>
                    <div class="form-group admin-field-spaced"><label for="custom-field-placeholder">Texto de orientação</label><input id="custom-field-placeholder" name="placeholder" maxlength="90" placeholder="Ex.: Informe o valor em reais"></div>
                    <div class="form-actions"><button class="btn-primary" type="submit">Adicionar campo</button></div>
                </form>
                <div class="admin-table-wrap">${campos ? `<div class="table-container"><table><thead><tr><th>Campo</th><th>Tipo</th><th>Obrigatório</th><th>Status</th><th>Ação</th></tr></thead><tbody>${campos}</tbody></table></div>` : `<div class="empty-state compact-empty">Nenhum campo personalizado cadastrado.</div>`}</div>
            </div>
            <div class="panel">
                <div class="panel-heading"><div><span class="section-kicker">EQUIPE</span><h2>Adicionar profissional</h2></div></div>
                <p class="panel-intro">Novos analistas ficam disponíveis para atribuição; todos os perfis aparecem no seletor do ambiente.</p>
                <form id="employee-form">
                    <div class="form-group"><label for="employee-name">Nome completo *</label><input id="employee-name" name="nome" required maxlength="80" placeholder="Nome e sobrenome"></div>
                    <div class="form-grid admin-form-grid">
                        <div class="form-group"><label for="employee-role">Perfil *</label><select id="employee-role" name="perfil"><option value="RIS">Analista de Riscos</option><option value="COM">Gerente Comercial</option><option value="GES">Gestor</option></select></div>
                        <div class="form-group"><label for="employee-gender">Avatar</label><select id="employee-gender" name="genero"><option value="homem">Masculino</option><option value="mulher">Feminino</option></select></div>
                    </div>
                    <div class="form-actions"><button class="btn-primary" type="submit">Cadastrar profissional</button></div>
                </form>
                <div class="admin-table-wrap"><div class="table-container"><table><thead><tr><th>Profissional</th><th>Área</th><th>Avatar</th></tr></thead><tbody>${funcionarios}</tbody></table></div></div>
            </div>
        </div>`;
}
document.getElementById("administration-content").addEventListener("click", event => {
    if (event.target.closest("#export-excel-button")) { exportarBaseExcel(); return; }
    const remover = event.target.closest("[data-remove-custom-field]");
    if (remover) {
        const id = remover.dataset.removeCustomField;
        database.camposPersonalizados = (database.camposPersonalizados || []).filter(c => c.id !== id);
        salvarBanco(database);
        renderizarAdministracao();
        exibirToast("Campo removido dos novos formulários. Dados já salvos nos pedidos foram preservados.");
    }
});
document.getElementById("administration-content").addEventListener("submit", event => {
    event.preventDefault();
    if (!perfilAtual.startsWith("GES-")) { exibirToast("Ação exclusiva da Gestão.", true); return; }
    try {
        if (event.target.id === "custom-field-form") {
            const dados = Object.fromEntries(new FormData(event.target).entries());
            const nome = dados.nome.trim();
            if ((database.camposPersonalizados || []).some(c => c.nome.toLowerCase() === nome.toLowerCase())) throw new Error("Já existe um campo com esse nome.");
            database.camposPersonalizados.push({
                id: `campo_${Date.now().toString(36)}`, nome, tipo: dados.tipo,
                obrigatorio: dados.obrigatorio === "true", placeholder: dados.placeholder || "",
                ativo: true, criado_por: perfilAtual, criado_em: new Date().toISOString()
            });
            salvarBanco(database);
            renderizarAdministracao();
            exibirToast("Campo adicionado ao formulário Comercial.");
            return;
        }
        if (event.target.id === "employee-form") {
            const dados = Object.fromEntries(new FormData(event.target).entries());
            const prefixo = dados.perfil;
            const existentes = Object.keys(profissionais).filter(id => id.startsWith(`${prefixo}-`)).map(id => Number((id.match(/(\d+)$/) || [])[1] || 0));
            const novoId = `${prefixo}-${String(Math.max(0, ...existentes) + 1).padStart(2, "0")}`;
            const nome = dados.nome.trim();
            if (Object.values(profissionais).some(p => p.nome.toLowerCase() === nome.toLowerCase())) throw new Error("Já existe um profissional cadastrado com esse nome.");
            const cargo = prefixo === "RIS" ? "Analista de Riscos" : prefixo === "COM" ? "Gerente Comercial" : "Gestor de Crédito Atacado";
            const iniciais = nome.split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase();
            profissionais[novoId] = { nome, cargo, genero: dados.genero, iniciais };
            database.funcionarios.push({ id: novoId, nome, cargo, genero: dados.genero, iniciais, criado_por: perfilAtual, criado_em: new Date().toISOString() });
            salvarBanco(database);
            atualizarSeletorPerfis();
            renderizarAdministracao();
            exibirToast(`${nome} cadastrado com o perfil ${novoId}.`);
        }
    } catch (erro) { exibirToast(erro.message, true); }
});

// INTERAÇÕES GLOBAIS: cards, etapas e modais

document.getElementById("dashboard-content").addEventListener("click", event => {
    const card = event.target.closest("[data-dashboard-filter]");
    if (!card) return;
    const lista = obterSolicitacoesDoPerfil();
    const chave = card.dataset.dashboardFilter;
    const filtradas = ({ todos: lista, abertos: lista.filter(s => s.aberta), aguardando: lista.filter(s => s.aguardandoDocumentos), atrasados: lista.filter(s => s.atrasada), concluidas: lista.filter(s => s.status === "Concluída") })[chave] || [];
    const titulos = { todos: "Todas as solicitações da carteira", abertos: "Solicitações em aberto", aguardando: "Aguardando documentos", atrasados: "Solicitações em atraso", concluidas: "Solicitações concluídas" };
    abrirListaIndicador(titulos[chave], filtradas, `${filtradas.length} solicitação(ões) encontrada(s) na sua carteira.`);
});
document.getElementById("risks-list").addEventListener("click", event => {
    const etapa = event.target.closest("[data-stage]");
    if (!etapa) return;
    const form = etapa.closest(".risk-form");
    form.querySelector('[name="etapa"]').value = etapa.dataset.stage;
    form.querySelectorAll(".stage-step").forEach(botao => botao.classList.toggle("is-selected", botao === etapa));
});
document.getElementById("modal-body").addEventListener("click", event => {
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
        (database.funcionarios || []).forEach(p => {
            if (p.id && p.nome) profissionais[p.id] = {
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
