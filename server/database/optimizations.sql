-- Critical Database Performance Optimizations
-- Run these indexes to dramatically improve query performance for high school students

-- 1. User session and authentication optimization
CREATE INDEX CONCURRENTLY IF NOT EXISTS users_email_idx ON users (email);
CREATE INDEX CONCURRENTLY IF NOT EXISTS users_username_idx ON users (username);
CREATE INDEX CONCURRENTLY IF NOT EXISTS users_created_at_idx ON users (created_at);

-- 2. Question bank performance (most critical for student experience)
-- Composite index for question selection queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS items_selection_idx ON items (track, level, bank, active, domain);
-- Subskill filtering for personalized practice
CREATE INDEX CONCURRENTLY IF NOT EXISTS items_subskill_track_idx ON items (subskill, track, active);

-- 3. User attempts optimization (critical for progress tracking)
-- Student progress queries by user and time
CREATE INDEX CONCURRENTLY IF NOT EXISTS attempts_user_recent_idx ON attempts (user_id, started_at DESC);
-- Performance analytics by track
CREATE INDEX CONCURRENTLY IF NOT EXISTS attempts_user_track_correct_idx ON attempts (user_id, track, correct, started_at);
-- Diagnostic session tracking
CREATE INDEX CONCURRENTLY IF NOT EXISTS attempts_session_idx ON attempts (session_id, started_at);

-- 4. Daily drop optimization (engagement feature)
CREATE INDEX CONCURRENTLY IF NOT EXISTS daily_drops_user_date_idx ON daily_drops (user_id, target_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS daily_drops_active_idx ON daily_drops (active, target_date);

-- 5. Passage-question relationship optimization
CREATE INDEX CONCURRENTLY IF NOT EXISTS passage_items_item_idx ON passage_items (item_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS passages_length_active_idx ON passages (length_type, active);

-- 6. Diagnostic session optimization (assessment integrity)
CREATE INDEX CONCURRENTLY IF NOT EXISTS diagnostic_sessions_user_section_idx ON diagnostic_sessions (user_id, section, created_at);
CREATE INDEX CONCURRENTLY IF NOT EXISTS diagnostic_sessions_active_idx ON diagnostic_sessions (user_id, active);

-- 7. User levels and progress optimization
CREATE INDEX CONCURRENTLY IF NOT EXISTS user_levels_user_track_idx ON user_levels (user_id, track);
CREATE INDEX CONCURRENTLY IF NOT EXISTS user_levels_updated_idx ON user_levels (updated_at);

-- 8. Performance monitoring queries
-- Track slow queries and user engagement patterns
CREATE INDEX CONCURRENTLY IF NOT EXISTS attempts_duration_idx ON attempts (response_seconds) WHERE response_seconds > 120;
CREATE INDEX CONCURRENTLY IF NOT EXISTS attempts_recent_activity_idx ON attempts (user_id, started_at DESC) WHERE started_at > NOW() - INTERVAL '7 days';

-- 9. Anti-cheating and security indexes
-- Track suspicious activity patterns
CREATE INDEX CONCURRENTLY IF NOT EXISTS attempts_suspicious_speed_idx ON attempts (user_id, response_seconds) WHERE response_seconds < 5;
CREATE INDEX CONCURRENTLY IF NOT EXISTS attempts_accuracy_pattern_idx ON attempts (user_id, correct, started_at) WHERE started_at > NOW() - INTERVAL '1 day';

-- 10. Subscription and user management
CREATE INDEX CONCURRENTLY IF NOT EXISTS users_subscription_idx ON users (stripe_customer_id, stripe_subscription_id) WHERE stripe_customer_id IS NOT NULL;

-- Performance analysis queries to run after indexing:
-- 1. Check index usage: SELECT schemaname, tablename, indexname, idx_scan FROM pg_stat_user_indexes WHERE idx_scan = 0;
-- 2. Find slow queries: SELECT query, mean_time, calls FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;
-- 3. Check table sizes: SELECT tablename, pg_size_pretty(pg_total_relation_size(tablename::regclass)) FROM pg_tables WHERE schemaname = 'public';

-- Notes:
-- - CONCURRENTLY prevents table locking during index creation
-- - Partial indexes (WHERE clauses) save space and improve performance for filtered queries
-- - Composite indexes are ordered by selectivity (most selective columns first)
-- - These indexes target the most common student interaction patterns identified in the code review