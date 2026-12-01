# 0.13.4 — Planejador Inteligente da Content Factory

Conta → Central Editorial → Abrir planejador inteligente (admin). Usa matriz v1, cobertura v2, registro v2 e bibliografia pendente do repositório, com revisão fixa do Validador v2. O planejamento não altera a biblioteca, não gera questões, não aprova e não publica.

## Inventário mínimo (exportação administrativa manual, somente leitura)
No SQL Editor autorizado, exporte o resultado como JSON, sem enunciados, gabaritos, usuários ou pareceres. Não envie o inventário à IA.

```sql
select jsonb_build_object('as_of',now(),'items',coalesce(jsonb_agg(jsonb_build_object(
'id',q.id,'track_id',q.track_id,'competency',q.competency,'difficulty',q.difficulty,
'family_id',q.content_meta->>'family_id','published',q.published,'study_enabled',q.study_enabled,
'normative_status',q.normative_status) order by q.id),'[]'::jsonb)) from public.questions q;
```

Cole o objeto JSON no planejador, selecione lote vazio existente e informe cotas inteiras por trilha (1–40 no total). Metas por competência são divisão inteira da meta do eixo (resto na ordem da matriz). Prioridade = déficit proporcional × prioridade da matriz; conta publicados elegíveis e privados não retidos; demais são reportados separadamente. Recortes retidos ou sem associação explícita bloqueiam produção. Lacunas documentais mostram bibliografia pendente, não fonte validada. Famílias novas de até três variantes (reconhecimento 2, aplicação 3, transferência 4), IDs por lote/trilha sem colisão com inventário; cotas não preenchidas são explícitas e não são transferidas. Esta distribuição de dificuldades é uma heurística pré-edital, não uma estatística de banca. Os níveis 1 e 5 permanecem contabilizados no inventário. A geração é determinística para o mesmo inventário, mas não reserva IDs no servidor. Exporte novamente antes de uma nova encomenda; o importador V2 continua sendo autoridade final. O inventário é um snapshot manual, não sincronização automática, e não é persistido. Data e registros não mapeados são visíveis.

Copie o prompt para uma IA de sua escolha, sem API nem contratação; exporte o plano JSON separadamente. O prompt solicita exclusivamente rascunhos privados compatíveis com o Validador V2 e não inclui o inventário. O resultado da IA requer importação privada e revisão humana real. Nenhuma integração com serviço externo ou alteração de banco. 
