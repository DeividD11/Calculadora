-- El event trigger sigue activo para habilitar RLS en tablas nuevas de public.
-- Su función no debe ser ejecutable por ningún rol de aplicación, incluido
-- service_role. El trigger se ejecuta como su propietario.
revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role;
