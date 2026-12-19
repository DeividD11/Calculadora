-- Covers the user_id foreign key for cleanup and user-scoped challenge maintenance.
-- Applied to project pelanbadatwmwsutssjh on 2026-12-19.
CREATE INDEX IF NOT EXISTS app_login_challenges_user_id_idx
ON public.app_login_challenges (user_id);
