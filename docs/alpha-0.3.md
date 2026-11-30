# AprovaCamp Alpha 0.3

- Interface de jornada, mapa por tema, revisão e erros.
- Níveis: 100 XP por nível; XP calculado a partir das tentativas do servidor.
- Sequência: dias consecutivos com tentativa, com o dia atual em aberto; conquista de sequência acompanha o estado atual.
- Cobertura = questões distintas já respondidas, não domínio.
- Missão diária respeita a meta cadastrada e o que já foi praticado.
- PWA: manifesto, ícones PNG 192/512 e página offline estática. O service worker não armazena requisições do Supabase nem respostas pessoais.
- Mantidos Auth, regras RLS, banco e versão local. Nenhuma migração nesta versão.
- Verificações executadas: sintaxe JS, cálculo de XP/intervalo/sequência, renderização simulada de três telas e escape de HTML.
- Pendentes: teste real de login e sincronização em dois dispositivos; instalação e renderização em navegador real; autorização do segundo usuário; banco de questões ampliado e motor de domínio.
