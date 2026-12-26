-- =====================================================================
-- ChurchRankingApp — Roteiro Opcional de Arquivamento Temporada 2026
-- Execute no SQL Editor do Supabase APENAS se desejar mover fisicamente
-- os registros antigos de 2026 para uma tabela de arquivo separada.
--
-- OBSERVAÇÃO IMPORTANTE:
-- O ChurchRankingApp (v2027) JÁ separa automaticamente as temporadas sem
-- precisar apagar nada no banco:
--   • 1ª Temporada 2027: 2027-02-06 a 2027-07-17
--   • 2ª Temporada 2027: 2027-07-24 a 2027-12-04
--   • Arquivo 2026 (Somente Leitura): date < '2027-02-06'
-- Os sorteios do Debate Mensal também são salvos na própria tabela
-- `teen_scores` usando o prefixo `portal_debate_*`, já isolado do ranking.
-- =====================================================================

-- 1. (Opcional) Criar tabela de backup/arquivo da Temporada 2026
CREATE TABLE IF NOT EXISTS public.teen_scores_archive_2026 (
  LIKE public.teen_scores INCLUDING ALL
);

-- 1.1. Habilitar RLS e garantir acesso somente leitura (SELECT) no arquivo 2026
ALTER TABLE public.teen_scores_archive_2026 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "archive_2026_read_only" ON public.teen_scores_archive_2026;
CREATE POLICY "archive_2026_read_only"
  ON public.teen_scores_archive_2026
  FOR SELECT
  USING (true);

-- 2. (Opcional) Copiar todos os registros de adolescentes anteriores a 2027-02-06
INSERT INTO public.teen_scores_archive_2026
SELECT *
FROM public.teen_scores
WHERE date < '2027-02-06'
  AND id NOT ILIKE 'portal_%'
ON CONFLICT (id) DO NOTHING;

-- 3. Conferir quantos registros foram arquivados antes de qualquer exclusão
SELECT COUNT(*) AS arquivados_2026 FROM public.teen_scores_archive_2026;

-- 4. ATENÇÃO — AÇÃO DESTRUTIVA (MANTIDA COMENTADA POR SEGURANÇA):
--    Execute APENAS após confirmar que `arquivados_2026` bate exatamente
--    com todos os registros históricos de 2026 e que você possui backup.
-- DELETE FROM public.teen_scores
-- WHERE date < '2027-02-06'
--   AND id NOT ILIKE 'portal_%';
