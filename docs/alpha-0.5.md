# Alpha 0.5 — matriz e produção de conteúdo
Base: Pesquisa documental e arquitetura de estudos para o concurso da Prefeitura de Campinas, 30/11/2026. FCC 03/2016 como referência de estilo; Vunesp 02/2022 e 06/2023 como histórico de conteúdo. FCC Português em Campinas não localizado no relatório. Não inferir pesos do edital futuro nem incidência por assunto da amostra de 10 itens.

## Plano editorial
Meta inicial de 600 itens: 240 comuns, 160 Ciências, 100 Português, 100 Inglês. Metas propostas, não estoque, nem pesos oficiais. Matriz por eixo com competência compatível com o Adaptive.key (trilha + competência). Prioridade 3 núcleo; 1 bloco variável. Cada competência deve receber ao menos 3 itens distintos para permitir evidência consistente. Dificuldade 1 reconhecimento direto, 2 compreensão/aplicação simples, 3 aplicação contextual, 4 análise de evidências/casos, 5 avaliação integrativa; estimativa editorial, não IRT. Meta sugerida de distribuição 15/25/30/25/5% após expansão, não imposta ao lote piloto.

## Protocolo
1. Definir competência, objetivo observável, fonte curricular e bibliografia de conteúdo.
2. Elaborar item autoral com cinco opções, contexto necessário, uma resposta defensável, distratores associados a erros plausíveis e feedback por alternativa. Não transcrever cadernos históricos.
3. Resolver sem olhar gabarito e comparar justificativas. Revisar ambiguidade, linguagem, pistas, cálculos, pertinência e nível cognitivo. Registrar status e data. Revisão por IA não substitui revisão humana.
4. Validar formato e duplicatas, publicar apenas itens autorizados e com referência. Normas: verificar texto oficial, versão/data; não publicar 'revisar', 'superada' ou 'historica' como legislação vigente. A trava de banco se aplica aos IDs ac05-; legado permanece inalterado.
5. Manter ID/versão e gabarito dos itens com histórico; correção substantiva requer novo ID e política de arquivamento/versionamento. Não alterar gabarito sob o mesmo ID. Não copiar dados pessoais para GitHub.
6. Pós-uso: analisar erros por alternativa, dificuldade empírica e tempo, com amostra suficiente; não calcular discriminação psicométrica a partir de dois usuários.
7. Próximos lotes: legislação municipal e documentos da SME (https://educa.campinas.sp.gov.br/biblioteca e https://educa.campinas.sp.gov.br/bases-legais); BNCC (https://downloadbncc.mec.gov.br/); ECA, conteúdos específicos restantes. Verificação documental por seção antes de liberar. Bibliografia histórica: Carvalho, Futuyma, Atkins/Jones, GREF; Antunes, Bakhtin, Koch, Marcuschi, Kleiman, Geraldi, Rojo, Dolz/Schneuwly, Bortoni-Ricardo; Almeida Filho, Brown, Harmer, Larsen-Freeman, Paiva, Rajagopalan. Não afirmar leitura integral ou bibliografia oficial atual. Fontes complementares do lote estão em cada registro.

## Integração
Sem alteração de RLS, Auth ou tentativas. Novos itens compartilham chaves de competências existentes e duas novas competências. A 0.4 seleciona por dificuldade, revisão, erro, novidade e diversidade. Prioridades de eixo são planejamento editorial, ainda não pesos no algoritmo. A interface mostra fonte, objetivo e status editorial após resposta. A migração e o seed são versionados em content/ e database/; a carga é idempotente por ID. Os 11 itens legados permanecem; o c1 ainda requer revisão normativa formal. Banco experimental; validação real em dispositivos pendente.
