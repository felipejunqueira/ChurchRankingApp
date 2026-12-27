# ChurchRankingApp — Temporada 2027

**Escola Sabatina dos Adolescentes — Base Teen (IASD São Mateus, São Paulo/SP)**  
Acesse o aplicativo publicado: [https://felipejunqueira.github.io/ChurchRankingApp/](https://felipejunqueira.github.io/ChurchRankingApp/)

---

## Sobre o Aplicativo

O **ChurchRankingApp** é um Progressive Web App (PWA) criado para o cálculo, registro e acompanhamento da pontuação semanal da Escola Sabatina dos Adolescentes — Base Teen.

### Temporadas 2027 e Histórico
- **1ª Temporada 2027:** `06/02` a `17/07`
- **2ª Temporada 2027:** `24/07` a `04/12`
- **Arquivo 2026:** preservado integralmente no **GitHub** e no **Supabase** (oculto da interface 2027 para manter o foco na temporada atual).

### Regras, Metas e Critérios de Pontuação
- **Metas Semestrais e Especiais:**
  - `5.000 pts/semestre` para qualificação ao **Top 3** da temporada.
  - `10.000 pts` para acesso a **eventos especiais**.
- **Placar Negativo:** suporta saldo abaixo de zero conforme deduções registradas.
- **4 Requisitos Obrigatórios (`noValue`):** cumpre = ganha pontos; não cumpre = desconta automaticamente (`Livro do Ano`, `Estudo Diário`, `Pontualidade` e `Assinatura da Lição`).
- **2 Penalidades Diretas (`isPenalty`):** Falta à Escola Sabatina sem justificativa (`-50 pts`) e Atraso após 09h10 / não participação na aula (`-25 pts`, com tolerância neutra entre 09h00 e 09h10).
- **Critérios Explícitos de Restrição:** todos os 25 itens do checklist exibem regras claras do que conta e do que não conta, evitando marcações indevidas.
- **Desempate Automático:** em caso de empate na pontuação total, o ranking aplica automaticamente:
  1. `1º` mais **visitas não adventistas**;
  2. `2º` mais **direções de Escola Sabatina**.

### Debate Mensal (Último Sábado)
Aba dedicada ao **Debate Mensal (Último Sábado)** — **100% automática**:
- **Pontuação do Debate (Box Único):** `+95 pts` para participação preparada (com estudo prévio das fontes oficiais, argumentação bíblica e postura respeitosa) e `-75 pts` ao marcar **Não** no último sábado (deixado em branco nos sábados sem debate = `0 pts`).
- **5 Datas e Temas Fixos do 1º Semestre 2027:** seleção automática do próximo debate conforme a data atual, com **fontes verificadas clicáveis** para estudo e referência.
- **Divisão Automática 50/50:** sorteio equilibrado de todos os adolescentes ativos em **Grupo A (Defesa Bíblica & IASD)** vs **Grupo B (Oposição Cultural)**.
- **Roteiro de 30 min (09h30 às 10h00):** 2 min introdução/regras, 5 min Grupo A, 5 min Grupo B, 5 min réplica A, 5 min réplica B e 8 min perguntas abertas + convidados/avaliadores.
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

---

## Direitos Autorais e Licença

**Copyright © 2026–2027 Felipe Junqueira Leite. Todos os direitos reservados (All Rights Reserved).**

A cópia, reprodução, modificação, redistribuição ou uso por terceiros sem autorização prévia por escrito do autor é estritamente proibida. Consulte o arquivo [`LICENSE`](LICENSE).
