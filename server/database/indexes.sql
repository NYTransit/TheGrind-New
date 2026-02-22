-- Performance Indexes for The Grind Database
-- Created: August 16, 2025
-- Purpose: Optimize frequently queried data patterns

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
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sessions_cleanup 
    ON sessions(expires_at) WHERE expires_at < NOW();

-- Diagnostic session indexes (critical for performance)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_diagnostic_sessions_user_section 
    ON diagnostic_sessions(user_id, section, is_complete);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_diagnostic_sessions_active 
    ON diagnostic_sessions(user_id, section) WHERE is_complete = false;
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_diagnostic_sessions_completed 
    ON diagnostic_sessions(user_id, section, baseline_score) WHERE is_complete = true;

-- Attempts table indexes (heavily queried)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_user_track_type 
    ON attempts(user_id, track, type, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_user_diagnostic 
    ON attempts(user_id, track) WHERE type = 'diagnostic';
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_user_daily 
    ON attempts(user_id, created_at DESC) WHERE type = 'daily_drop';
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_question_performance 
    ON attempts(item_id, is_correct, response_time_ms);

-- User levels indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_levels_user_track 
    ON user_levels(user_id, track);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_levels_leaderboard 
    ON user_levels(track, level DESC, xp DESC);

-- Daily drops indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_daily_drops_user_date 
    ON daily_drops(user_id, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_daily_drops_completion 
    ON daily_drops(user_id, is_completed, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_daily_drops_focus 
    ON daily_drops(focus_section, created_at DESC);

-- Items and passages indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_items_diagnostic_selection 
    ON items(track, level, type, is_active) WHERE type = 'diagnostic';
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_items_daily_selection 
    ON items(track, skill, level, is_active) WHERE type = 'daily_drop';
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_items_passage_lookup 
    ON items(passage_id) WHERE passage_id IS NOT NULL;
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_passage_items_passage 
    ON passage_items(passage_id, item_id);

-- Entitlements indexes (critical for access control)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlements_user_state 
    ON entitlements(user_id, state);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlements_trial_expiry 
    ON entitlements(trial_ends_at) WHERE state = 'trial_active';
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlements_paid_expiry 
    ON entitlements(paid_ends_at) WHERE state IN ('paid_active', 'paid_grace');
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlements_maintenance 
    ON entitlements(state, updated_at);

-- School domains indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_school_domains_lookup 
    ON school_domains(domain) WHERE active = true;

-- Analytics events indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_analytics_events_user_date 
    ON analytics_events(user_id, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_analytics_events_type_date 
    ON analytics_events(event_type, created_at DESC);

-- Magic tokens cleanup index
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_magic_tokens_expiry 
    ON magic_tokens(expires_at) WHERE expires_at < NOW();

-- Friendships indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_friendships_user_status 
    ON friendships(user_id, status);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_friendships_friend_status 
    ON friendships(friend_id, status);

-- User streaks indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_streaks_user_track 
    ON user_streaks(user_id, track);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_streaks_leaderboard 
    ON user_streaks(track, current_streak DESC, longest_streak DESC);

-- Audit indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlement_audit_user_date 
    ON entitlement_audit(user_id, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_entitlement_audit_old_state 
    ON entitlement_audit(old_state, created_at DESC);

-- Composite indexes for complex queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_registration_location 
    ON users(registration_country, registration_region, registration_city);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_performance_analysis 
    ON attempts(user_id, track, skill, is_correct, created_at DESC);
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_diagnostic_progress_complete 
    ON diagnostic_sessions(user_id, section, is_complete, baseline_score, end_time);

-- Partial indexes for active data only
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_items_active_diagnostic 
    ON items(track, level, created_at DESC) 
    WHERE is_active = true AND type = 'diagnostic';
    
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_items_active_daily_drop 
    ON items(track, skill, level, created_at DESC) 
    WHERE is_active = true AND type = 'daily_drop';

-- Covering indexes for frequently accessed data
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attempts_user_summary 
    ON attempts(user_id, track, type) 
    INCLUDE (is_correct, response_time_ms, created_at);

-- Create statistics for query planner
ANALYZE users;
ANALYZE sessions;
ANALYZE diagnostic_sessions;
ANALYZE attempts;
ANALYZE user_levels;
ANALYZE daily_drops;
ANALYZE items;
ANALYZE entitlements;
ANALYZE analytics_events;

-- Vacuum and reindex for optimal performance
VACUUM ANALYZE;

-- Comments for documentation
COMMENT ON INDEX idx_attempts_user_track_type IS 'Optimizes user progress queries by track and type';
COMMENT ON INDEX idx_diagnostic_sessions_user_section IS 'Critical for diagnostic completion checks';
COMMENT ON INDEX idx_entitlements_user_state IS 'Essential for access control middleware';
COMMENT ON INDEX idx_items_diagnostic_selection IS 'Optimizes diagnostic question selection';
COMMENT ON INDEX idx_daily_drops_user_date IS 'Speeds up daily drop retrieval and history';