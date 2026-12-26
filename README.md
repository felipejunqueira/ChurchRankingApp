# ChurchRankingApp — Temporada 2027

**Escola Sabatina dos Adolescentes — Base Teen (IASD São Mateus, São Paulo/SP)**  
Acesse o aplicativo publicado: [https://felipejunqueira.github.io/ChurchRankingApp/](https://felipejunqueira.github.io/ChurchRankingApp/)

---

## Sobre o Aplicativo

O **ChurchRankingApp** é um Progressive Web App (PWA) criado para o cálculo, registro e acompanhamento da pontuação semanal da Escola Sabatina dos Adolescentes — Base Teen.

### Temporadas 2027 e Histórico
- **1ª Temporada 2027:** `06/02` a `17/07`
- **2ª Temporada 2027:** `24/07` a `04/12`
- **Arquivo 2026:** consulta histórica em modo **somente leitura**, preservando os resultados do ano anterior sem risco de alteração.

### Regras, Metas e Critérios de Pontuação
- **Metas Semestrais e Especiais:**
  - `2.000 pts/semestre` para qualificação ao **Top 3** da temporada.
  - `5.000 pts` para acesso a **eventos especiais**.
- **Placar Negativo:** suporta saldo abaixo de zero conforme deduções registradas.
- **4 Requisitos Obrigatórios (`noValue`):** itens de acompanhamento sem soma direta de pontos, registrados para controle da liderança.
- **3 Penalidades Diretas (`isPenalty`):** descontos aplicados diretamente na pontuação do lançamento.
- **Desempate Automático:** em caso de empate na pontuação total, o ranking aplica automaticamente:
  1. `1º` maior número de **visitas não adventistas**;
  2. `2º` maior número de **direções de ES**.

### Debate Mensal (Último Sábado)
Aba dedicada ao **Debate Mensal (Último Sábado)** com suporte completo para condução em sala:
- **Sorteio de Grupos:** divisão automática em **Grupo A vs Grupo B**.
- **Roteiro de 25 min:** estrutura cronometrada para abertura, argumentação, réplicas e fechamento.
- **5 Temas Oficiais do 1º Semestre 2027:** curadoria temática com **fontes verificadas clicáveis** para estudo e referência.
- **Envio no WhatsApp:** geração de resumo formatado pronto para compartilhamento com a turma e a liderança.

### Interface, PWA Offline e Tempo Real
- **Interface Modernizada (Light Mode):** design estritamente em **Light Mode**, focado em legibilidade (**WCAG AA**) e experiência **mobile-first**.
- **PWA Offline-First:** funcionamento offline via **Service Worker** (`sw.js`), instalável em Android, iOS e desktop.
- **Sincronização Supabase Realtime:** atualizações ao vivo entre dispositivos, fila de sincronização offline e exportação de dados.

---

## Configuração e Banco de Dados (Supabase)

Para migração, estrutura de tabelas e sincronização da Temporada 2027, consulte:
- Guia completo de configuração: [`SUPABASE_TEMPORADA_2027.md`](SUPABASE_TEMPORADA_2027.md)
- Script SQL de migração/schema: [`sql/supabase_temporada_2027.sql`](sql/supabase_temporada_2027.sql)
- Script auxiliar de sincronização: [`scripts/sync_supabase.js`](scripts/sync_supabase.js)
