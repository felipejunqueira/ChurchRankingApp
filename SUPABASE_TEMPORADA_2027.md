# Roteiro de Atualização — ChurchRankingApp (Temporada 2027)

## O que mudou nesta versão
1. **Duas Temporadas Oficiais em 2027 na UI + Arquivo 2026 preservado no GitHub/Supabase:**
   - **1ª Temporada 2027:** `06/02/2027` a `17/07/2027` (`2027-02-06` a `2027-07-17`) — ativa por padrão no 1º semestre.
   - **2ª Temporada 2027:** `24/07/2027` a `04/12/2027` (`2027-07-24` a `2027-12-04`) — selecionada automaticamente a partir de `2027-07-24`.
   - **Arquivo 2026:** registros anteriores a `2027-02-06` permanecem preservados integralmente no **GitHub** (`js/data.js`) e no **Supabase**, porém ocultos da interface 2027 para manter o foco nas duas temporadas ativas.
   - **Metas e Desempate:** premiação (Top 3) a partir de **5.000 pts/semestre**, eventos especiais a partir de **10.000 pts**; desempate por: 1º mais visitas não adventistas, 2º mais direções de Escola Sabatina.
2. **Lista oficial atualizada (12 adolescentes):** Removidos **Juan** e **Isac** (com S), mantendo **Izaque** (com Z).
3. **4 Itens Obrigatórios com Pontuação Sim/Não (`noValue`):**
   - Resumo Manuscrito do Livro do Ano (*O Grande Conflito*) + Explicação Oral: **+100 pts** se entregue · **-15 pts** se não entregar
   - Estudo Diário da Lição e da Bíblia: **+50 pts** se cumpriu · **-15 pts** se não estudou diariamente
   - Pontualidade (até as 08:59h): **+55 pts** se pontual · **-10 pts** se atrasar (entre 09h00 e 09h10 não aplica a penalidade de -25 pts; após 09h10 aplica -25 pts)
   - Assinatura ativa da Lição Teen: **+5 pts** se tiver · **-5 pts** se não tiver
4. **Debate Mensal (Box Único) + 2 Penalidades Diretas (25 itens no checklist):**
   - Debate Mensal (Último Sábado — box único): **+95 pts** se marcar Sim (participação preparada com estudo prévio das fontes oficiais, argumentação bíblica e postura respeitosa) · **-75 pts** se marcar Não no último sábado · **0 pts** se deixado em branco nos sábados sem debate
   - Faltou à Escola Sabatina sem justificativa: **-50 pts**
   - Atraso após 09h10 (acima de 10 min) ou não participação na aula: **-25 pts** (quem chega entre 09h00 e 09h10 tem tolerância neutra — não ganha nem perde nesta penalidade)
5. **Debates Mensais 100% Automáticos — 5 Datas e Temas Fixos (Último Sábado do Mês — 1º Semestre 2027):**
   - **27/02/2027 (Fev):** Sexualidade, Identidade e Homossexualidade
   - **27/03/2027 (Mar):** Pornografia, Dopamina e Pureza da Mente
   - **24/04/2027 (Abr):** Namoro Cristão e Sexo Fora do Casamento
   - **29/05/2027 (Mai):** Drogas, Álcool e Cigarro Eletrônico (Vape)
   - **26/06/2027 (Jun):** Temperança, Alimentação e Estilo de Vida
   - A aba de Debates seleciona automaticamente o próximo tema com base na data atual e divide os adolescentes ativos de forma equilibrada (**50/50**) entre **Grupo A** e **Grupo B**.
   - Cada tema traz referências da **Bíblia**, links diretos verificados de **Ellen G. White (Centro White PDF)**, **Manual da Igreja 2025 / IASD**, **Ciência/Saúde** e **Vídeos**, além do roteiro de **30 minutos em sala (09h30–10h00)** (Introdução e Regras 2 min · 1ª Fala Grupo A 5 min · 1ª Fala Grupo B 5 min · Réplica Grupo A 5 min · Réplica Grupo B 5 min · Perguntas Abertas & Avaliadores 8 min).

## Uso Seguro do Script `scripts/sync_supabase.js`
- **Auditoria somente leitura (padrão — não grava nem sobrescreve nada):**
  ```bash
  node scripts/sync_supabase.js
  ```
  Exibe a contagem isolada por temporada (`Arquivo 2026`, `1ª Temp 2027`, `2ª Temp 2027` e `portal_debate_*`), registros sem `answers` e eventuais duplicatas.
- **Simular enriquecimento de `answers` sem gravar (`--dry-run`):**
  ```bash
  node scripts/sync_supabase.js --enrich-cloud --dry-run
  ```
- **Aplicar enriquecimento de `answers` na nuvem:**
  ```bash
  node scripts/sync_supabase.js --enrich-cloud
  ```
- **Reimportar explicitamente o seed histórico de 2026 (somente quando necessário):**
  ```bash
  node scripts/sync_supabase.js --seed-2026
  ```

## Roteiro do Supabase (Zero Migração Obrigatória!)
- **Para começar imediatamente:** Você **não precisa alterar nenhuma tabela nem apagar nada no Supabase**.
  - A **1ª Temporada 2027** filtra `2027-02-06` a `2027-07-17`; a **2ª Temporada 2027** filtra `2027-07-24` a `2027-12-04`; e os registros do **Arquivo 2026** (`date < '2027-02-06'`) permanecem preservados no GitHub e no Supabase, ocultos da UI de 2027.
  - Os sorteios da aba **Debates & Sorteio** são gravados na própria tabela `teen_scores` com `id = 'portal_debate_<YYYY-MM-DD>'`, aproveitando o isolamento nativo `portal_*` já existente — sincronizando ao vivo via Realtime em todos os celulares.
- **Arquivamento físico opcional:** Se quiser copiar os registros de 2026 (`date < '2027-02-06'`) para uma tabela `teen_scores_archive_2026` com RLS somente leitura no banco, use o script em `sql/supabase_temporada_2027.sql` no SQL Editor do Supabase.
