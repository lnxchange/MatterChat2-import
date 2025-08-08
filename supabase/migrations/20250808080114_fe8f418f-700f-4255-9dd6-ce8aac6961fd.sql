-- Create user_sessions table for device/session management
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  session_label TEXT,
  user_agent TEXT,
  ip_address INET,
  device_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID
);

-- Enable RLS
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Policies
DO $$ BEGIN
  -- Users can view their own sessions
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_sessions' AND policyname = 'Users can view their own sessions'
  ) THEN
    CREATE POLICY "Users can view their own sessions"
    ON public.user_sessions
    FOR SELECT
    USING (auth.uid() = user_id);
  END IF;

  -- Users can insert their own sessions
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_sessions' AND policyname = 'Users can insert their own sessions'
  ) THEN
    CREATE POLICY "Users can insert their own sessions"
    ON public.user_sessions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
  END IF;

  -- Users can update their own sessions (revoke)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_sessions' AND policyname = 'Users can update their own sessions'
  ) THEN
    CREATE POLICY "Users can update their own sessions"
    ON public.user_sessions
    FOR UPDATE
    USING (auth.uid() = user_id);
  END IF;

  -- Admins can do everything
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_sessions' AND policyname = 'Admins can manage all sessions'
  ) THEN
    CREATE POLICY "Admins can manage all sessions"
    ON public.user_sessions
    FOR ALL
    USING (has_role(auth.uid(), 'admin'::app_role))
    WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
  END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_active ON public.user_sessions(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_last_active_at ON public.user_sessions(last_active_at);

-- Trigger to auto-deactivate when revoked_at is set and to refresh last_active_at on any update
CREATE OR REPLACE FUNCTION public.handle_user_session_update()
RETURNS trigger AS $$
BEGIN
  -- If revoked_at changed from NULL to a timestamp, ensure is_active becomes false
  IF NEW.revoked_at IS NOT NULL AND (OLD.revoked_at IS NULL OR NEW.revoked_at <> OLD.revoked_at) THEN
    NEW.is_active := false;
    NEW.revoked_by := COALESCE(NEW.revoked_by, auth.uid());
  END IF;

  -- Always bump last_active_at on update unless explicitly set
  IF NEW.last_active_at = OLD.last_active_at OR NEW.last_active_at IS NULL THEN
    NEW.last_active_at := now();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public';

DROP TRIGGER IF EXISTS trg_user_sessions_update ON public.user_sessions;
CREATE TRIGGER trg_user_sessions_update
BEFORE UPDATE ON public.user_sessions
FOR EACH ROW
EXECUTE FUNCTION public.handle_user_session_update();