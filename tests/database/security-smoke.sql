-- Ejecutar manualmente en una base de pruebas DESPUÉS de aplicar migraciones.
-- Comprueba aislamiento público, RLS, privilegios de service_role y funciones privadas.
DO $$
DECLARE
  table_name text;
  relation_oid regclass;
  rls_enabled boolean;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'app_users', 'user_sessions', 'calculation_history',
    'favorite_calculations', 'user_preferences',
    'password_reset_tokens', 'app_rate_limits', 'email_change_tokens',
    'math_templates', 'saved_graphs', 'saved_analyses', 'saved_projects',
    'saved_favorite_collections'
  ] LOOP
    relation_oid := to_regclass('public.' || table_name);
    IF relation_oid IS NULL THEN
      RAISE EXCEPTION 'Falta la tabla public.%', table_name;
    END IF;
    SELECT relrowsecurity INTO rls_enabled FROM pg_class WHERE oid = relation_oid;
    IF NOT rls_enabled THEN
      RAISE EXCEPTION 'RLS no está habilitado en public.%', table_name;
    END IF;
    IF has_table_privilege('anon', relation_oid, 'SELECT')
       OR has_table_privilege('authenticated', relation_oid, 'SELECT') THEN
      RAISE EXCEPTION 'Un rol público puede leer public.%', table_name;
    END IF;
    IF NOT has_table_privilege('service_role', relation_oid, 'SELECT') THEN
      RAISE EXCEPTION 'service_role no puede leer public.%', table_name;
    END IF;
  END LOOP;

  IF has_function_privilege('anon', 'public.consume_rate_limit(text,integer,integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.consume_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Una función interna de rate limit está expuesta';
  END IF;
  IF has_function_privilege('anon', 'public.complete_password_reset(text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.complete_password_reset(text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'La función de recuperación de contraseña está expuesta';
  END IF;
END;
$$;
