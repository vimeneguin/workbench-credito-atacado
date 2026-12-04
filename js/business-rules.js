
const STATUS = {
    RECEBIDA: "Recebida",
    EM_ANALISE: "Em análise",
    AGUARDANDO_DOCUMENTOS: "Aguardando documentos",
    CONCLUIDA: "Concluída"
};

// Normaliza IDs para evitar problemas com espaços e diferenças de caixa.
function normalizarId(valor) {
    return String(valor ?? "").trim().toUpperCase();
}

// Converte os status da base para os rótulos da interface.
function formatarStatus(status) {
    const mapa = {
        "RECEBIDA": STATUS.RECEBIDA,
        "EM ANALISE": STATUS.EM_ANALISE,
        "AGUARDANDO DOCUMENTOS": STATUS.AGUARDANDO_DOCUMENTOS,
        "CONCLUIDA": STATUS.CONCLUIDA
    };

    return mapa[String(status ?? "").trim().toUpperCase()] || status;
}

// Retorna os eventos válidos de uma solicitação.
function obterEventosValidos(solicitacao, eventos, dataReferencia) {
    const solicitacaoId = normalizarId(solicitacao.solicitacao_id);

    return eventos
        .filter(evento => {
            return (
                normalizarId(evento.solicitacao_id) === solicitacaoId &&
                String(evento.situacao_evento).trim().toUpperCase() === "VIGENTE" &&
                String(evento.data_evento).slice(0, 10) <= dataReferencia
            );
        })
        .sort((a, b) => {
            const dataA = String(a.data_evento);
            const dataB = String(b.data_evento);

            if (dataA !== dataB) {
                return dataA.localeCompare(dataB);
            }

            // Em caso de empate, prevalece o maior evento_id.
            return a.evento_id.localeCompare(
                b.evento_id,
                undefined,
                { numeric: true }
            );
        });
}

// Calcula o estado atual de uma solicitação.
function obterEstadoAtual(solicitacao, eventos, dataReferencia) {
    const eventosValidos = obterEventosValidos(
        solicitacao,
        eventos,
        dataReferencia
    );

    const ultimoEvento = eventosValidos[eventosValidos.length - 1];

    return {
        status: ultimoEvento
            ? formatarStatus(ultimoEvento.etapa)
            : STATUS.RECEBIDA,

        analistaId: ultimoEvento?.riscos_id || null,

        ultimoEvento: ultimoEvento || null
    };
}

// Calcula os indicadores gerais do sistema.
function calcularIndicadores(database) {
    const dataReferencia = database.dataReferencia;

    const solicitacoes = database.solicitacoes.map(solicitacao => {
        const estado = obterEstadoAtual(
            solicitacao,
            database.eventos,
            dataReferencia
        );

        const prazo = String(solicitacao.prazo_desejado).slice(0, 10);

        return {
            ...solicitacao,
            ...estado,
            aberta: estado.status !== STATUS.CONCLUIDA,
            aguardandoDocumentos:
                estado.status === STATUS.AGUARDANDO_DOCUMENTOS,
            atrasada:
                estado.status !== STATUS.CONCLUIDA &&
                prazo < dataReferencia
        };
    });

    return {
        solicitacoes,

        total: solicitacoes.length,

        abertos: solicitacoes.filter(
            item => item.aberta
        ).length,

        aguardandoDocumentos: solicitacoes.filter(
            item => item.aguardandoDocumentos
        ).length,

        atrasados: solicitacoes.filter(
            item => item.atrasada
        ).length
    };
}