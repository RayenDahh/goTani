-- Revoke direct client execution of internal SECURITY DEFINER trigger functions.
-- Existing triggers continue to invoke these functions.

REVOKE EXECUTE ON FUNCTION public.handle_new_user()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
FROM PUBLIC, anon, authenticated;
