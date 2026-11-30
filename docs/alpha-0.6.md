# Alpha 0.6 — simulados estratégicos

- Mini-simulado de 5/10/15 itens: metade aproximadamente comum (arredondada para cima), restante de uma especialidade. 2 min/item, escolha editorial.
- FCC Campinas 2016: 10 Português, 15 Pedagogia/Atualidades, 25 específicos; pesos 1/1/2.
- Vunesp Campinas 2022: 10 Português, 5 Matemática, 10 Pedagogia/Legislação, 25 específicos; pontuação por bloco 20/10/10/60 Ciências; 20/5/10/65 Português/Inglês.
- Vunesp Campinas 2023: 10 Português, 4 Matemática, 3 Informática, 3 Atualidades, 10 Pedagogia/Legislação, 20 específicos; pontuação bruta nesta versão.
- Fonte dos modelos: relatório documental AprovaCamp de 30/11/2026. Modelos autorais inspirados em estrutura histórica, não reproduções de provas; tempo de 180 min para 50 itens é parâmetro próprio, não duração oficial. A opção Português FCC 2016/2023 é extrapolação de estrutura, não prova histórica daquela especialidade. Sem redação/títulos neste módulo. Novo edital não configurado.
- Cobertura exigida por bloco. Exclui itens com status normativo revisar/superada/historica. Sem completar com repetição ou outras especialidades. A classificação de blocos depende dos nomes atuais de competências (sincronizar regra no banco e no JS ao expandir).
- Rascunho sessionStorage por conta/aba; recarregar mesma aba pode recuperar, fechar aba/sair perde rascunho; cronômetro não pausa. Sem feedback até entrega. Não é ambiente de prova fiscalizado; gabaritos já existem no cliente para treino.
- Entregas na tabela simulation_runs, RLS por proprietário, sem update/delete via cliente. Trigger invoker valida itens, versão, track, quotas, gabarito e guarda snapshot canônico. Não altera attempts/XP/domínio. Resultado histórico por bloco, acertos/erros/brancos e correção.
- Validação: testes do motor, sintaxe, transação SQL com rollback (snapshot, itens duplicados, prova incompleta, outro perfil, isolamento); teste real do navegador e sincronização pendentes. Não há serviço pago novo.
