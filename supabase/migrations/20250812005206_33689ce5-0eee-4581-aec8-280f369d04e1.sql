-- Switch trigger function to run under caller RLS context
ALTER FUNCTION public.ensure_negotiation_thread_after_response() SECURITY INVOKER;