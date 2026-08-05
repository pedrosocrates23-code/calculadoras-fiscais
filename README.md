# Calculadoras Fiscais 2026

Duas calculadoras em Astro, sem framework de UI e sem dependência de runtime:

| Rota | O que faz |
|------|-----------|
| `/calculadora-tributaria/` | Aba **PF**: INSS progressivo + IRRF com o redutor da Lei 15.270/2025. Aba **PJ**: DAS do Simples Nacional (Anexos I, III e V, com Fator R), Lucro Presumido de serviços e a retirada líquida do sócio. |
| `/calculadora-clt-vs-pj/` | Pacote CLT completo (13º, férias + 1/3, FGTS, benefícios) contra a retirada líquida da PJ, com o **ponto de equilíbrio** de faturamento resolvido por busca numérica. |

## Comandos

```bash
npm install
npm run dev      # servidor local
npm test         # 29 testes de conformidade legal
npm run check    # type-check (astro check)
npm run build    # gera dist/
```

## Arquitetura

```
src/
├─ lib/
│  ├─ tabelas-2026.ts   ← FONTE ÚNICA DA VERDADE: todo parâmetro legal, com a norma citada
│  ├─ format.ts         ← moeda, percentual, parse de entrada e arredondamento
│  ├─ irpf.ts           ← INSS (empregado e pró-labore), IRRF, redutor, salário líquido
│  ├─ pj.ts             ← Fator R, Simples Nacional, Lucro Presumido, retirada do sócio
│  ├─ clt-pj.ts         ← pacote CLT anual, custo do empregador, comparação e equilíbrio
│  └─ calc.test.ts      ← testes que travam os números publicados
├─ layouts/Base.astro   ← shell, SEO, JSON-LD (WebApplication + FAQPage)
├─ pages/               ← as três rotas
└─ styles/global.css    ← tema claro/escuro, zero dependência externa
```

**Quando a lei mudar, mexa só em `tabelas-2026.ts`.** As duas calculadoras leem de lá,
e `calc.test.ts` avisa se alguma conta deixou de bater.

## Base legal implementada

| Parâmetro | Valor em 2026 | Norma |
|-----------|---------------|-------|
| Salário mínimo | R$ 1.621,00 | Portaria Interministerial MPS/MF nº 13/2026 |
| Faixas do INSS | 7,5% / 9% / 12% / 14% | Portaria Interministerial MPS/MF nº 13/2026 |
| Teto do INSS | R$ 8.475,55 (desconto máx. R$ 988,09) | Portaria Interministerial MPS/MF nº 13/2026 |
| Tabela do IRRF | isento até R$ 2.428,80; topo em 27,5% | Lei nº 15.191/2025 |
| Dedução por dependente | R$ 189,59 | Lei nº 15.191/2025 |
| Desconto simplificado | R$ 607,20/mês | Lei nº 15.191/2025 |
| Redutor do IRRF | 978,62 − (0,133145 × bruto), zera em R$ 7.350 | Lei nº 15.270/2025 |
| IRRF sobre dividendos | 10% acima de R$ 50 mil/mês, sobre o total | Lei nº 15.270/2025 |
| Anexos I, III e V do Simples | inalterados; limite de R$ 4,8 mi | LC nº 123/2006 (red. LC nº 155/2016) |
| Fator R | corte em 28% | LC nº 123/2006, art. 18, §5º-J e §5º-M |
| Presunção de serviços | 32%, majorada a 35,2% acima de R$ 5 mi/ano | Lei nº 9.249/1995; LC nº 224/2025 |
| CBS/IBS — ano-teste | 0,9% / 0,1%, recolhimento dispensado | EC nº 132/2023; LC nº 214/2025 |

## Duas armadilhas que o código trata explicitamente

**1. O degrau dos dividendos.** O IRRF de 10% incide sobre o *total* distribuído no mês
assim que ultrapassa R$ 50 mil — não sobre o excedente. Isso cria uma faixa em que
faturar mais deixa o sócio com menos. A função de ponto de equilíbrio faz varredura
grossa antes da bisseção justamente porque a curva **não é monotônica**, e
`detectarDegrauDividendos()` localiza e exibe o degrau ao usuário.

**2. Arredondamento de meio exato.** `1621 × 0,075` dá `121.57499999999999` em ponto
flutuante, e um `Math.round(x * 100)` ingênuo devolveria R$ 121,57 — um centavo abaixo
do valor publicado. `round2()` normaliza a precisão antes de deslocar o expoente. Há
teste travando esse comportamento.

## Integração com a Calculadora oficial da Receita Federal

O motor de IBS/CBS é integrado à Calculadora da Reforma Tributária (RFB/Serpro,
piloto do Regime Geral em `piloto-cbs.tributos.gov.br`) em duas camadas:

1. **Validação automatizada** — `npm run validar:oficial` envia operações reais à
   API oficial e compara com o motor local, centavo a centavo. Falha com exit 1
   se houver divergência.
2. **Conferência em runtime** — a página IBS/CBS tem o botão "Consultar API
   oficial", que envia a operação (valor + NCM + UF + município) à fonte oficial
   e mostra o resultado dela ao lado do nosso, incluindo a memória de cálculo
   oficial. Como a API bloqueia CORS de origens externas (preflight 403), a
   chamada passa pelo proxy serverless `api/rtc.js` (Vercel Function) — em host
   estático sem proxy, o botão degrada com aviso explicativo.

A API oficial não exige autenticação no piloto, mas há sinalização pública de
que Receita/Serpro poderão cobrar pelo uso futuramente — se acontecer, o proxy
é o único ponto a ajustar.

## Antes de publicar

1. Ajuste `site` em `astro.config.mjs` para o domínio real (canonical e JSON-LD dependem disso).
2. Revise a alíquota de ISS padrão conforme o município-alvo (o padrão é o piso de 2%).
3. `dist/` é estático puro — serve em qualquer host, sem runtime Node.

## Limites conhecidos

- O Lucro Presumido está implementado para **serviços em geral** (presunção de 32%).
  Comércio, indústria, transporte e revenda de combustível usam presunções distintas.
- Não há apuração de IRPFM (tributação mínima da alta renda, soma anual acima de
  R$ 600 mil) — é cálculo anual e declaratório, fora do escopo mensal destas telas.
- A retenção de 11% do INSS sobre serviços prestados por PJ a tomador pessoa jurídica
  (cessão de mão de obra, IN RFB 2.110/2022) não é aplicada: depende da natureza do
  contrato e não pode ser inferida do faturamento.
