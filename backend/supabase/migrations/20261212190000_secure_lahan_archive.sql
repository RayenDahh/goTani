-- Prevent permanent deletion of land by authenticated users.
-- Land deletion must use the archived_at soft-delete mechanism.

REVOKE DELETE ON TABLE public.lahan FROM authenticated;

DROP POLICY IF EXISTS lahan_delete_own ON public.lahan;