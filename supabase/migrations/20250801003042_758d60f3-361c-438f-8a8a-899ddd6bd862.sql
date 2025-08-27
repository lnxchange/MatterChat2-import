-- Fix security warnings from Phase 1 migration

-- Update the log_document_parsing_status_change function to have immutable search_path
CREATE OR REPLACE FUNCTION public.log_document_parsing_status_change()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path TO 'public'
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.parsing_status IS DISTINCT FROM NEW.parsing_status THEN
    INSERT INTO public.document_parsing_logs (
      document_id,
      parsing_status,
      error_details,
      performed_by_profile_id
    ) VALUES (
      NEW.id,
      NEW.parsing_status,
      NEW.parsing_error_details,
      NEW.modified_by_profile_id
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Create the trigger for the parsing status change
CREATE TRIGGER trigger_document_parsing_status_change
  AFTER UPDATE ON public.matter_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.log_document_parsing_status_change();