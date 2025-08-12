-- Ensure extensions schema exists and is accessible
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO PUBLIC;

-- Move any relocatable extensions currently installed in public to the extensions schema
DO $$
DECLARE
  ext RECORD;
BEGIN
  FOR ext IN
    SELECT e.extname
    FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE n.nspname = 'public'
  LOOP
    BEGIN
      EXECUTE format('ALTER EXTENSION %I SET SCHEMA extensions', ext.extname);
    EXCEPTION WHEN OTHERS THEN
      -- If the extension is not relocatable or move fails, skip it safely
      RAISE NOTICE 'Skipping moving extension % due to: %', ext.extname, SQLERRM;
    END;
  END LOOP;
END $$;