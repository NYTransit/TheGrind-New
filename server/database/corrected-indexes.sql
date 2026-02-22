-- Corrected Performance Indexes for The Grind Database
-- Created: August 16, 2025
-- Purpose: Optimize frequently queried data patterns with correct column names

-- User-related indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email_active 
    ON users(email) WHERE status = 'active';
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_stripe_customer 
    ON users(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_subscription_status 
    ON users(subscription_status, subscription_ends_at);

-- Session indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sessions_user_expires 
    ON sessions(user_id, expires_at);

-- Diagnostic session indexes (critical for performance)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_diagnostic_sessions_user_section 
    ON diagnostic_sessions(user_id, section, is_complete);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_diagnostic_sessions_active 
    ON diagnostic_sessions(user_id, section) WHERE is_complete = false;
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_diagnostic_sessions_completed 
    ON diagnostic_sessions(user_id, section, baseline_score) WHERE is_complete = true;

-- Attempts table indexes (heavily queried) - using correct column names
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_user_track_created 
    ON attempts(user_id, track, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_question_performance 
    ON attempts(item_id, correct, response_time_ms);

-- User levels indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_levels_user_track 
    ON user_levels(user_id, track);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_levels_leaderboard 
    ON user_levels(track, level DESC, xp DESC);

-- Daily drops indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_daily_drops_user_date 
    ON daily_drops(user_id, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_daily_drops_completion 
    ON daily_drops(user_id, completed, created_at DESC);

-- Items indexes - using correct column names
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_items_track_level_active 
    ON items(track, level, active) WHERE active = true;

-- Entitlements indexes (critical for access control)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlements_user_state 
    ON entitlements(user_id, state);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlements_trial_expiry 
    ON entitlements(trial_ends_at) WHERE state = 'trial_active';

-- School domains indexes - using correct column name
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_school_domains_lookup 
    ON school_domains(domain) WHERE is_active = true;

-- Magic tokens cleanup index
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_magic_tokens_expiry 
    ON magic_tokens(expires_at);

-- Friendships indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_friendships_user_status 
    ON friendships(user_id, status);

-- User streaks indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_streaks_user_track 
    ON user_streaks(user_id, track);

-- Audit indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlement_audit_user_date 
    ON entitlement_audit(user_id, created_at DESC);

-- Composite indexes for complex queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_registration_location 
    ON users(registration_country, registration_region, registration_city);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_performance_analysis 
    ON attempts(user_id, track, correct, created_at DESC);

-- Partial indexes for active data only
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_items_active_by_track 
    ON items(track, level, created_at DESC) 
    WHERE active = true;

-- Create statistics for query planner
ANALYZE users;
ANALYZE sessions;
ANALYZE diagnostic_sessions;
ANALYZE attempts;
ANALYZE user_levels;
ANALYZE daily_drops;
ANALYZE items;
ANALYZE entitlements;

-- Comments for documentation
COMMENT ON INDEX idx_attempts_user_track_created IS 'Optimizes user progress queries by track and creation date';
COMMENT ON INDEX idx_diagnostic_sessions_user_section IS 'Critical for diagnostic completion checks';
COMMENT ON INDEX idx_entitlements_user_state IS 'Essential for access control middleware';
COMMENT ON INDEX idx_daily_drops_user_date IS 'Speeds up daily drop retrieval and history';