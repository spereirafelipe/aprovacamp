# Alpha 0.9.2 — estabilização (não homologada)
## Correções
- Banco (migração stabilization_v09 já aplicada): timestamp de tentativas pelo servidor; bloqueio de novas tentativas normativamente pendentes; proteção de conteúdo/gabarito publicado ou respondido; três índices FK. Sete migrações históricas arquivadas em supabase/migrations. Não reaplicar no projeto ativo.
- Cliente: 39 questões armazenadas, 38 elegíveis; pendências normativas não aparecem em treino, mas o mapa histórico conserva itens publicados. Despublicação ainda pode retirar itens das métricas derivadas; não apagar itens com histórico.
- Motor: histórico sem cópias repetidas; procura de melhor candidato em passagem linear; formatter de datas reutilizado. Sem alteração dos critérios psicométricos.
- Escrita: recuperação de rascunho e ID de retry na mesma aba via sessionStorage, limpeza no logout; não é autosave na nuvem nem garantia após fechar a aba. Salvar versão continua essencial.
- Exportação de tentativas, simulados, textos e correções próprias após confirmação; não exporta dados do parceiro. Sem restauração automática.
- Administração editorial: node content/admin.cjs lote.json banco-atual.json. Catálogo atual deve ser exportado pelo administrador, incluindo id/prompt; valida estrutura, matriz e duplicatas, gera apenas SQL de rascunho, sem credenciais ou execução automática. Revisão humana e conferência de referências necessárias.
## Verificação
- Testes anteriores executados com fontes atuais em ambiente JS simulado, não navegador real; testes de escala 600 questões/12.000 tentativas/40 selecionadas; filtro normativo preservando histórico, restauração e isolamento de rascunho, auditoria de lote.
- Rodar localmente: node tests/run-all.cjs. Testes de banco anteriores com rollback.
- 28 novas questões estruturalmente válidas, 28 aguardam revisão humana; dificuldade 2/3/4: 10/5/13; 13 de 64 competências contempladas, 39 de 600 questões-meta.
## Homologação pendente
- Login e sincronização reais, segundo perfil, PWA, teste visual/responsividade/leitor de tela, rede instável, recuperação real de rascunho e fluxo de correção externa. Proteção de senhas vazadas desabilitada (não contratar plano). Sem novos serviços pagos. Não é versão 1.0.
- Migrações não reaplicadas em banco limpo; sementes de questões em database/seed-v05-01.sql (lote 0.5); as 11 questões legadas não estavam em migração de schema.
