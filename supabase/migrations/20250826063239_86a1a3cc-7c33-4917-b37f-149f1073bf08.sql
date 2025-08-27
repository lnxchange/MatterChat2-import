-- Phase 1: Create utility function to convert profile IDs to auth user IDs
CREATE OR REPLACE FUNCTION convert_profile_id_to_auth_id(input_id UUID)
RETURNS UUID AS $$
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
$$ LANGUAGE plpgsql;

-- Phase 2: Data Migration - Fix notifications table (convert profile IDs to auth user IDs)
UPDATE notifications 
SET user_id = convert_profile_id_to_auth_id(user_id)
WHERE user_id IS NOT NULL 
  AND user_id NOT IN (SELECT id FROM auth.users);

-- Phase 3: Update RLS Policies for notifications to handle both ID types during transition
DROP POLICY IF EXISTS "Users can view their own notifications" ON notifications;
CREATE POLICY "Users can view their own notifications" ON notifications
    FOR SELECT USING (
        user_id = auth.uid() OR 
        user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Users can update their own notifications" ON notifications;
CREATE POLICY "Users can update their own notifications" ON notifications
    FOR UPDATE USING (
        user_id = auth.uid() OR 
        user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    );

-- Phase 3: Add performance indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id_created_at ON notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles (user_id);

-- Phase 4: Add validation function for user access
CREATE OR REPLACE FUNCTION validate_user_access(check_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN check_user_id = auth.uid() OR 
           check_user_id IN (SELECT id FROM profiles WHERE user_id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;