
import pandas as pd
import json
from pathlib import Path

# Caminhos dos arquivos
BASE_DIR = Path(__file__).resolve().parent.parent
ARQUIVO_EXCEL = BASE_DIR / "data" / "original" / "Case_Recrutamento_DATABASE.xlsx"
ARQUIVO_JSON = BASE_DIR / "data" / "database.json"


# Normaliza identificadores
def normalizar_id(valor):
    if pd.isna(valor):
        return None

    return str(valor).strip().upper()


# Converte os dados para formato JSON
def converter_registros(df):
    registros = df.to_dict(orient="records")
    resultado = []

    for registro in registros:
        novo = {}

        for campo, valor in registro.items():
            if pd.isna(valor):
                novo[campo] = None
            elif isinstance(valor, (pd.Timestamp,)):
                novo[campo] = valor.isoformat()
            else:
                novo[campo] = valor

        resultado.append(novo)

    return resultado


# Carrega as abas do Excel
empresas = pd.read_excel(ARQUIVO_EXCEL, sheet_name="Empresas")
solicitacoes = pd.read_excel(ARQUIVO_EXCEL, sheet_name="Solicitacoes")
eventos = pd.read_excel(ARQUIVO_EXCEL, sheet_name="Eventos")
configuracao = pd.read_excel(
    ARQUIVO_EXCEL,
    sheet_name="Configuracao",
    header=None
)


# Normaliza os identificadores
empresas["empresa_id"] = empresas["empresa_id"].apply(normalizar_id)

solicitacoes["solicitacao_id"] = solicitacoes["solicitacao_id"].apply(normalizar_id)
solicitacoes["empresa_id"] = solicitacoes["empresa_id"].apply(normalizar_id)

eventos["evento_id"] = eventos["evento_id"].apply(normalizar_id)
eventos["solicitacao_id"] = eventos["solicitacao_id"].apply(normalizar_id)


# Verifica duplicidades
duplicados = solicitacoes[
    solicitacoes.duplicated(subset="solicitacao_id", keep=False)
]

# Não permite descartar registros conflitantes silenciosamente
for identificador, grupo in duplicados.groupby("solicitacao_id"):
    if len(grupo.drop_duplicates()) > 1:
        raise ValueError(
            f"Existem dados conflitantes para o pedido {identificador}"
        )

# Remove repetições do mesmo pedido
solicitacoes = solicitacoes.drop_duplicates(
    subset="solicitacao_id",
    keep="first"
)


# Organiza as datas
for coluna in ["data_abertura", "prazo_desejado"]:
    solicitacoes[coluna] = pd.to_datetime(
        solicitacoes[coluna]
    ).dt.strftime("%Y-%m-%d")

eventos["data_evento"] = pd.to_datetime(
    eventos["data_evento"]
).dt.strftime("%Y-%m-%dT%H:%M:%S")

data_referencia = pd.to_datetime(
    configuracao.iloc[0, 1]
).strftime("%Y-%m-%d")


# Monta a estrutura final
database = {
    "dataReferencia": data_referencia,
    "empresas": converter_registros(empresas),
    "solicitacoes": converter_registros(solicitacoes),
    "eventos": converter_registros(eventos)
}


# Exporta o JSON
with open(ARQUIVO_JSON, "w", encoding="utf-8") as arquivo:
    json.dump(database, arquivo, ensure_ascii=False, indent=4)


# Relatório do processamento
print("Tratamento concluído!")
print(f"Empresas: {len(empresas)}")
print(f"Solicitações únicas: {len(solicitacoes)}")
print(f"Eventos preservados: {len(eventos)}")
print(f"Data de referência: {data_referencia}")
print(f"Arquivo gerado: {ARQUIVO_JSON}")