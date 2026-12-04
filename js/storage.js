const STORAGE_KEY = "workbench_credito_atacado";

async function carregarBanco() {
    const dadosSalvos = localStorage.getItem(STORAGE_KEY);
    let database;

    if (dadosSalvos) {
        database = JSON.parse(dadosSalvos);
    } else {
        const resposta = await fetch("./data/database.json");
        if (!resposta.ok) throw new Error("Não foi possível carregar a base inicial.");
        database = await resposta.json();
    }

    database.camposPersonalizados ||= [];
    database.funcionarios ||= [];
    database.anexos ||= [];
    database.atribuicoes ||= [];

    // Migração: solicitações antigas recebem como responsável o último analista
    // registrado em um evento válido. Não altera os eventos originais.
    database.solicitacoes.forEach(solicitacao => {
        if (!Object.prototype.hasOwnProperty.call(solicitacao, "analista_responsavel_id")) {
            const estado = obterEstadoAtual(solicitacao, database.eventos, database.dataReferencia);
            solicitacao.analista_responsavel_id = estado.analistaId || null;
        }
    });

    salvarBanco(database);
    return database;
}

function salvarBanco(database) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
}

function gerarProximoId(database, campo, prefixo) {
    const chave = campo === "solicitacoes" ? "solicitacao_id" : "evento_id";
    const numeros = (database[campo] || []).map(item => {
        const resultado = String(item[chave] || "").match(/\d+/);
        return resultado ? Number(resultado[0]) : 0;
    });
    return `${prefixo}-${String(Math.max(0, ...numeros) + 1).padStart(3, "0")}`;
}

function gerarIdSolicitacao(database) { return gerarProximoId(database, "solicitacoes", "SOL"); }
function gerarIdEvento(database) { return gerarProximoId(database, "eventos", "EVT"); }

function criarSolicitacao(database, dados, perfilId) {
    const camposObrigatorios = ["empresa_id", "tipo", "descricao", "prioridade", "prazo_desejado"];
    for (const campo of camposObrigatorios) {
        if (!String(dados[campo] ?? "").trim()) throw new Error(`O campo ${campo} é obrigatório.`);
    }
    if (!String(perfilId).startsWith("COM-")) throw new Error("Somente o Comercial pode cadastrar solicitações.");

    const novaSolicitacao = {
        solicitacao_id: gerarIdSolicitacao(database),
        empresa_id: normalizarId(dados.empresa_id),
        tipo: dados.tipo,
        descricao: dados.descricao.trim(),
        prioridade: dados.prioridade,
        data_abertura: database.dataReferencia,
        prazo_desejado: dados.prazo_desejado,
        comercial_id: normalizarId(perfilId),
        analista_responsavel_id: null,
        campos_adicionais: dados.campos_adicionais || {}
    };

    database.solicitacoes.push(novaSolicitacao);
    try {
        registrarEvento(database, novaSolicitacao.solicitacao_id, "Recebida", perfilId);
    } catch (erro) {
        database.solicitacoes = database.solicitacoes.filter(item => item.solicitacao_id !== novaSolicitacao.solicitacao_id);
        throw erro;
    }
    salvarBanco(database);
    return novaSolicitacao;
}

function registrarEvento(database, solicitacaoId, etapa, perfilId, motivo = null) {
    const etapasPermitidas = ["Recebida", "Em análise", "Aguardando documentos", "Concluída"];
    if (!etapasPermitidas.includes(etapa)) throw new Error("Etapa inválida.");
    if (etapa === "Aguardando documentos" && !String(motivo ?? "").trim()) throw new Error("Informe o motivo da pendência.");

    const solicitacao = database.solicitacoes.find(item => normalizarId(item.solicitacao_id) === normalizarId(solicitacaoId));
    if (!solicitacao) throw new Error("Solicitação não encontrada.");

    const eventoInicialComercial = etapa === "Recebida" && String(perfilId).startsWith("COM-") &&
        !database.eventos.some(item => normalizarId(item.solicitacao_id) === normalizarId(solicitacaoId));
    if (!String(perfilId).startsWith("RIS-") && !eventoInicialComercial) {
        throw new Error("Somente um analista de riscos pode movimentar a etapa.");
    }

    const novoEvento = {
        evento_id: gerarIdEvento(database),
        solicitacao_id: normalizarId(solicitacaoId),
        data_evento: database.dataReferencia + "T23:59:59",
        etapa,
        situacao_evento: "Vigente",
        riscos_id: String(perfilId).startsWith("RIS-") ? perfilId : null,
        motivo: motivo ? motivo.trim() : null
    };
    database.eventos.push(novoEvento);
    salvarBanco(database);
    return novoEvento;
}

function atribuirAnalista(database, solicitacaoId, novoAnalistaId, gestorId) {
    if (!String(gestorId).startsWith("GES-")) throw new Error("Somente o gestor pode atribuir solicitações.");
    if (!String(novoAnalistaId).startsWith("RIS-")) throw new Error("Selecione um analista de Riscos válido.");

    const solicitacao = database.solicitacoes.find(item => normalizarId(item.solicitacao_id) === normalizarId(solicitacaoId));
    if (!solicitacao) throw new Error("Solicitação não encontrada.");

    const responsavelAnterior = solicitacao.analista_responsavel_id || null;
    if (responsavelAnterior === novoAnalistaId) throw new Error("Essa solicitação já está atribuída a esse analista.");

    database.atribuicoes.push({
        solicitacao_id: solicitacao.solicitacao_id,
        responsavel_anterior_id: responsavelAnterior,
        novo_responsavel_id: novoAnalistaId,
        gestor_id: gestorId,
        data: database.dataReferencia + "T23:59:59"
    });
    solicitacao.analista_responsavel_id = novoAnalistaId;
    salvarBanco(database);
    return solicitacao;
}
