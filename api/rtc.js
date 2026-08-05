/**
 * Proxy serverless (Vercel Function, assinatura Web API) para a Calculadora
 * oficial da Reforma Tributária (RFB/Serpro — piloto do Regime Geral).
 *
 * Existe porque a API oficial bloqueia CORS de origens externas (o preflight
 * responde 403): o browser não pode chamá-la diretamente. Este proxy roda no
 * servidor, repassa a operação e devolve a resposta oficial ao front.
 *
 * Aceita um corpo próprio e mínimo — nunca repassa JSON arbitrário do cliente:
 *   { base: number, ncm: string(8), uf: string(2), municipio: number,
 *     cClassTrib?: string(6), cst?: string(3) }
 */

const ENDPOINT =
  'https://piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api/calculadora/regime-geral';

const erro = (status, mensagem) =>
  Response.json({ erro: mensagem }, { status });

export async function POST(request) {
  let corpo;
  try {
    corpo = await request.json();
  } catch {
    return erro(400, 'Corpo deve ser JSON');
  }

  const { base, ncm, uf, municipio, cClassTrib, cst } = corpo ?? {};

  const baseNum = Number(base);
  if (!Number.isFinite(baseNum) || baseNum <= 0 || baseNum > 1e12) {
    return erro(400, 'base deve ser um número positivo');
  }
  if (!/^\d{8}$/.test(String(ncm ?? ''))) {
    return erro(400, 'ncm deve ter 8 dígitos');
  }
  if (!/^[A-Z]{2}$/.test(String(uf ?? ''))) {
    return erro(400, 'uf deve ter 2 letras maiúsculas');
  }
  const municipioNum = Number(municipio);
  if (!Number.isInteger(municipioNum) || municipioNum < 1100000 || municipioNum > 5300999) {
    return erro(400, 'municipio deve ser um código IBGE válido');
  }
  const classTrib = String(cClassTrib ?? '000001');
  const cstItem = String(cst ?? '000');
  if (!/^\d{6}$/.test(classTrib) || !/^\d{3}$/.test(cstItem)) {
    return erro(400, 'cClassTrib (6 dígitos) ou cst (3 dígitos) inválido');
  }

  const payload = {
    id: `calculadoras-fiscais-${Date.now()}`,
    versao: '0.0.1',
    dataHoraEmissao: new Date().toISOString().replace(/\.\d+Z$/, '-03:00'),
    municipio: municipioNum,
    uf,
    itens: [
      {
        numero: 1,
        ncm: String(ncm),
        cst: cstItem,
        baseCalculo: baseNum,
        quantidade: 1,
        unidade: 'UN',
        cClassTrib: classTrib,
      },
    ],
  };

  try {
    const resposta = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });

    // Repassa o status oficial (200 de cálculo ou 4xx de negócio, como
    // "NCM não encontrada") — o front mostra a mensagem original.
    const texto = await resposta.text();
    if (!resposta.ok) {
      // Vai para os Runtime Logs da Vercel; 4xx de negócio é esperado.
      console.warn(`rtc-proxy: upstream ${resposta.status} para ncm=${ncm} uf=${uf}`);
    }
    return new Response(texto, {
      status: resposta.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (excecao) {
    console.error('rtc-proxy: falha ao alcançar a calculadora oficial', excecao);
    return erro(502, 'A calculadora oficial não respondeu no tempo limite.');
  }
}
