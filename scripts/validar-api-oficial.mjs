/**
 * Valida o motor local contra a Calculadora oficial da Reforma Tributária
 * (RFB/Serpro, piloto do Regime Geral).
 *
 *   npm run validar:oficial
 *
 * Chama a API pública do piloto com operações de tributação integral e compara
 * o resultado com `calcularOperacao` (ano 2026). Divergência de mais de 1
 * centavo derruba o script com exit 1.
 *
 * Requer rede. Não faz parte do `npm test` de propósito: teste unitário não
 * deve depender de serviço externo.
 */

import { calcularOperacao } from '../src/lib/reforma.ts';

const ENDPOINT =
  'https://piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api/calculadora/regime-geral';

// Casos de tributação integral (cClassTrib 000001) com bases variadas.
// NCM 2402.10.00 consta na tabela oficial do piloto.
const CASOS = [1000, 250.5, 87.33, 12345.67];

function montarPayload(base, indice) {
  return {
    id: `validacao-calculadoras-fiscais-${indice}`,
    versao: '0.0.1',
    dataHoraEmissao: new Date().toISOString().replace(/\.\d+Z$/, '-03:00'),
    municipio: 3550308,
    uf: 'SP',
    itens: [
      {
        numero: 1,
        ncm: '24021000',
        cst: '000',
        baseCalculo: base,
        quantidade: 1,
        unidade: 'LT',
        cClassTrib: '000001',
      },
    ],
  };
}

let falhas = 0;

for (const [indice, base] of CASOS.entries()) {
  const resposta = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(montarPayload(base, indice)),
  });

  if (!resposta.ok) {
    console.log(`FALHA base=${base}: API oficial respondeu ${resposta.status}`);
    falhas++;
    continue;
  }

  const corpo = await resposta.json();
  const tot = corpo.total?.tribCalc?.IBSCBSTot;
  const oficialCbs = Number(tot?.gCBS?.vCBS);
  const oficialIbs = Number(tot?.gIBS?.vIBS);

  const local = calcularOperacao({ ano: 2026, valorOperacao: base, tratamento: 'padrao' });

  const okCbs = Math.abs(oficialCbs - local.debitoCbs) <= 0.01;
  const okIbs = Math.abs(oficialIbs - local.debitoIbs) <= 0.01;
  if (!okCbs || !okIbs) falhas++;

  console.log(
    `${okCbs && okIbs ? 'OK  ' : 'FALHA'} base=${base}: oficial CBS=${oficialCbs.toFixed(2)} IBS=${oficialIbs.toFixed(2)} | local CBS=${local.debitoCbs.toFixed(2)} IBS=${local.debitoIbs.toFixed(2)}`,
  );
}

if (falhas) {
  console.log(`\n${falhas} divergencia(s) com a calculadora oficial`);
  process.exit(1);
}
console.log('\nMotor local validado contra a Calculadora oficial RFB/Serpro (Regime Geral, 2026)');
