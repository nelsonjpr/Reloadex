-- =============================================================
-- Reloadex — blindar public.app_meta
-- =============================================================
-- app_meta contiene borradores del panel admin (admin_pending_changes),
-- el historial de releases y contadores internos. No debe ser legible
-- por anon/authenticated: las anon keys de Supabase son públicas por diseño.
--
-- El backend FastAPI usa SUPABASE_SERVICE_ROLE_KEY, que bypassa RLS,
-- así que NO necesita ninguna política para anon ni authenticated.
-- Los endpoints públicos (/api/v1/meta/version y /meta/release) siguen
-- funcionando porque pasan por el backend.
--
-- Idempotente: se puede ejecutar varias veces.
-- =============================================================

drop policy if exists "public read app_meta" on public.app_meta;
drop policy if exists "admin write app_meta" on public.app_meta;

revoke all on table public.app_meta from anon, authenticated;
grant all on table public.app_meta to service_role;

-- Verificación (debe devolver 0 filas):
-- select policyname, roles
-- from pg_policies
-- where schemaname = 'public' and tablename = 'app_meta';
