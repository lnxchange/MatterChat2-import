-- Fix security warnings by setting search_path for functions
DROP FUNCTION IF EXISTS convert_profile_id_to_auth_id(UUID);
CREATE OR REPLACE FUNCTION convert_profile_id_to_auth_id(input_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    -- First check if it's already an auth ID
    IF EXISTS (SELECT 1 FROM auth.users WHERE id = input_id) THEN
        RETURN input_id;
    END IF;
    
    -- If not, look it up in profiles
    RETURN (
        SELECT user_id 
        FROM profiles 
        WHERE id = input_id
    );
END;
$$;

DROP FUNCTION IF EXISTS validate_user_access(UUID);
CREATE OR REPLACE FUNCTION validate_user_access(check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    RETURN check_user_id = auth.uid() OR 
           check_user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid());
END;
$$;