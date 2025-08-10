-- Enable realtime for timesheets and matter_milestones safely
-- Ensure full row data for updates
ALTER TABLE public.timesheets REPLICA IDENTITY FULL;
ALTER TABLE public.matter_milestones REPLICA IDENTITY FULL;

-- Add to supabase_realtime publication if not already present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'timesheets'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.timesheets';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'matter_milestones'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.matter_milestones';
  END IF;
END$$;