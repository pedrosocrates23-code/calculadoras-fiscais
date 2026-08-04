// Prova real: compara o output do código com exemplos publicados pela Receita
// e valores derivados diretamente das normas. Rode com:
//   node --experimental-strip-types scripts/prova-real.mjs
import {
  calcularInssEmpregado,
  calcularRedutor,
  calcularSalarioLiquido,
} from '../src/lib/irpf.ts';
import { calcularSimples, calcularLucroPresumido } from '../src/lib/pj.ts';

const casos = [
  ['INSS salario minimo (7,5% de 1.621,00)', calcularInssEmpregado(1621).total, 121.58],
  ['INSS teto (desconto maximo Portaria 13/2026)', calcularInssEmpregado(8475.55).total, 988.09],
  ['Redutor em 6.000 (exemplo oficial da Receita)', calcularRedutor(6000), 179.75],
  ['Redutor zera em 7.350', calcularRedutor(7350), 0],
  ['IRRF zero em 5.000 (isencao Lei 15.270)', calcularSalarioLiquido({ salarioBruto: 5000 }).ir.irrf, 0],
  ['Salario liquido de 5.000', calcularSalarioLiquido({ salarioBruto: 5000 }).liquido, 4498.49],
  ['Sem redutor acima de 7.350', calcularSalarioLiquido({ salarioBruto: 10000 }).ir.redutor, 0],
  [
    'Simples III, RBT12 360k: aliquota efetiva 8,60%',
    Math.round(calcularSimples({ receitaMensal: 30000, rbt12: 360000, anexo: 'III' }).aliquotaEfetiva * 10000) / 100,
    8.6,
  ],
  [
    'Presumido 100k/mes, ISS 2%: total mensal',
    calcularLucroPresumido({ receitaMensal: 100000, aliquotaIss: 0.02 }).totalMensal,
    14530,
  ],
];

let falhas = 0;
for (const [nome, obtido, esperado] of casos) {
  const ok = Math.abs(obtido - esperado) < 0.005;
  if (!ok) falhas++;
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${nome}: obtido=${obtido} esperado=${esperado}`);
}
console.log(falhas ? `\n${falhas} divergencia(s)` : '\nTodos os casos batem com os valores publicados');
process.exit(falhas ? 1 : 0);
