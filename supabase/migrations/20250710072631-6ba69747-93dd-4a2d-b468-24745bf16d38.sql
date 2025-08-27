-- Add new urgency level values to support the updated Post Job form
ALTER TYPE urgency_level ADD VALUE 'standard';
ALTER TYPE urgency_level ADD VALUE 'flexible';