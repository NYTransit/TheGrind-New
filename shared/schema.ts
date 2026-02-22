import { sql } from "drizzle-orm";
import { 
  pgTable, 
  text, 
  varchar, 
  integer, 
  timestamp, 
  boolean, 
  jsonb, 
  decimal,
  index,
  serial
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: varchar("username", { length: 20 }).notNull().unique(),
  firstName: varchar("first_name", { length: 50 }),
  email: varchar("email", { length: 255 }).notNull().unique(),
  schoolId: varchar("school_id"),
  schoolName: varchar("school_name", { length: 200 }),
  zipCode: varchar("zip_code", { length: 10 }),
  birthYear: integer("birth_year"),
  grade: varchar("grade", { length: 20 }),
  plannedSatDate: varchar("planned_sat_date", { length: 20 }),
  satDateId: varchar("sat_date_id"), // Reference to SAT date
  satTestDate: varchar("sat_test_date", { length: 10 }), // YYYY-MM-DD format
  satTestDateSource: varchar("sat_test_date_source", { length: 10 }), // "national" or "custom"
  satTestDateSetAt: timestamp("sat_test_date_set_at"),
  baselineCompleted: boolean("baseline_completed").default(false),
  baselineCompletedAt: timestamp("baseline_completed_at"),
  agreeTerms: boolean("agree_terms").default(false),
  status: varchar("status", { length: 20 }).default("active"),
  registrationIp: varchar("registration_ip", { length: 45 }), // IPv4 (15 chars) or IPv6 (45 chars)
  registrationCountry: varchar("registration_country", { length: 100 }),
  registrationRegion: varchar("registration_region", { length: 100 }),
  registrationCity: varchar("registration_city", { length: 100 }),
  stripeCustomerId: varchar("stripe_customer_id", { length: 100 }),
  stripeSubscriptionId: varchar("stripe_subscription_id", { length: 100 }),
  subscriptionStatus: varchar("subscription_status", { length: 20 }).default("free_trial"), // free_trial, active, canceled, past_due
  subscriptionPlan: varchar("subscription_plan", { length: 20 }), // monthly, annual
  subscriptionEndsAt: timestamp("subscription_ends_at"),
  emailVerifiedAt: timestamp("email_verified_at"), // Track email verification for trial start
  referredBy: varchar("referred_by"), // User ID who referred this user
  referralCode: varchar("referral_code"), // The referral code used during signup
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sessions table
export const sessions = pgTable("sessions", {
  id: varchar("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
  ipHash: varchar("ip_hash"),
  uaHash: varchar("ua_hash"),
});

// Diagnostic sessions table for persistent session management
export const diagnosticSessions = pgTable("diagnostic_sessions", {
  id: varchar("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  section: varchar("section", { length: 10 }).notNull(), // 'english' or 'math'
  track: varchar("track", { length: 10 }).notNull(), // 'english' or 'math' (populated from section)
  currentLevel: integer("current_level").notNull(),
  questionsAsked: integer("questions_asked").notNull().default(0),
  reversalCount: integer("reversal_count").notNull().default(0),
  lastDirection: varchar("last_direction", { length: 10 }), // 'up', 'down', or null
  consecutiveMastery: integer("consecutive_mastery").notNull().default(0),
  consecutiveIncorrect: integer("consecutive_incorrect").notNull().default(0),
  consecutiveIncorrectAtLevel: integer("consecutive_incorrect_at_level").notNull().default(0),
  highestLevel: integer("highest_level").notNull(),
  lowestLevel: integer("lowest_level").notNull(),
  isComplete: boolean("is_complete").notNull().default(false),
  stopRule: varchar("stop_rule", { length: 5 }), // 'a', 'b', 'c', 'd'
  baselineScore: integer("baseline_score"),
  confirmNeededAtLevel: integer("confirm_needed_at_level"),
  highestLevelUnconfirmed: integer("highest_level_unconfirmed"),
  startTime: timestamp("start_time").notNull().defaultNow(),
  endTime: timestamp("end_time"),
  // Added fields for save/resume functionality
  currentQuestionId: varchar("current_question_id"), // Current question being attempted
  savedAt: timestamp("saved_at"), // When session was last saved
  totalPauseTime: integer("total_pause_time").default(0), // Total pause time in seconds
  questionStartTime: timestamp("question_start_time"), // When current question was started
  answersGiven: jsonb("answers_given"), // JSON array of all answers given so far
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Magic link tokens table
export const magicTokens = pgTable("magic_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(), // SHA-256 hash
  email: varchar("email", { length: 255 }).notNull(),
  userData: jsonb("user_data"),
  used: boolean("used").default(false),
  usedAt: timestamp("used_at"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("magic_tokens_email_expires_idx").on(table.email, table.expiresAt),
]);

// Refresh tokens table for persistent JWT management
export const refreshTokens = pgTable("refresh_tokens", {
  jti: varchar("jti").primaryKey(), // JWT ID
  userId: varchar("user_id").notNull(),
  sessionId: varchar("session_id").notNull(),
  token: text("token").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  revoked: boolean("revoked").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  revokedAt: timestamp("revoked_at"),
});

export type RefreshToken = typeof refreshTokens.$inferSelect;


// Schools table
export const schools = pgTable("schools", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 200 }).notNull(),
  city: varchar("city", { length: 100 }),
  state: varchar("state", { length: 50 }),
  zip: varchar("zip", { length: 10 }),
  domainAllowlist: text("domain_allowlist").array(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Referrals table to track referral relationships and rewards
export const referrals = pgTable("referrals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  referrerId: varchar("referrer_id").notNull(), // User who made the referral
  referredUserId: varchar("referred_user_id").notNull(), // User who was referred
  referralCode: varchar("referral_code").notNull(), // The actual referral code used
  source: varchar("source").default("link"), // link, manual, signup
  status: varchar("status", { length: 20 }).default("pending"), // pending, completed, rewarded
  productTier: varchar("product_tier"), // Which product tier was subscribed to
  referrerReward: decimal("referrer_reward", { precision: 10, scale: 2 }).default("0.00"),
  referredReward: decimal("referred_reward", { precision: 10, scale: 2 }).default("0.00"),
  rewardedAt: timestamp("rewarded_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// School domains for free_forever grants
export const schoolDomains = pgTable("school_domains", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  domain: varchar("domain", { length: 100 }).notNull().unique(),
  schoolName: varchar("school_name", { length: 200 }),
  active: boolean("active").default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User entitlements - the single source of truth for access control
export const entitlements = pgTable("entitlements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(), // One entitlement per user
  state: varchar("state", { length: 20 }).notNull(), // trial_active, trial_expired, paid_active, paid_grace, free_forever
  trialEndsAt: timestamp("trial_ends_at"),
  periodEnd: timestamp("period_end"),
  graceUntil: timestamp("grace_until"),
  source: varchar("source", { length: 20 }).notNull(), // stripe, school_domain, promo, admin
  lastWebhookAt: timestamp("last_webhook_at"),
  version: integer("version").notNull().default(1), // For cache invalidation
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Audit trail for entitlement changes
export const entitlementAudit = pgTable("entitlement_audit", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  oldState: varchar("old_state", { length: 20 }),
  newState: varchar("new_state", { length: 20 }).notNull(),
  actor: varchar("actor", { length: 100 }), // system, admin_user_id, stripe_webhook
  reason: text("reason").notNull(),
  metadata: jsonb("metadata"), // Additional context (stripe event id, admin notes, etc.)
  createdAt: timestamp("created_at").defaultNow(),
});

// Free mail domains blocklist
export const freeMailDomains = pgTable("free_mail_domains", {
  id: serial("id").primaryKey(),
  domain: varchar("domain", { length: 100 }).notNull().unique(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// SAT dates table
export const satDates = pgTable("sat_dates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  testDate: timestamp("test_date").notNull(),
  regDeadline: timestamp("reg_deadline").notNull(),
  lateDeadline: timestamp("late_deadline").notNull(),
  isFutureCached: boolean("is_future_cached").default(true),
});

// Passages table
export const passages = pgTable("passages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  lengthType: varchar("length_type", { length: 20 }).notNull(),
  textHtml: text("text_html").notNull(),
  readingBand: integer("reading_band"),
  themesJson: jsonb("themes_json"),
  restrictedTopicsJson: jsonb("restricted_topics_json"),
  version: integer("version").default(1),
  active: boolean("active").default(true),
});

// Items table - UNIFIED QUESTION BANK
export const items = pgTable("items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  bank: varchar("bank", { length: 20 }).notNull(), // LEGACY: kept for migration audit trail
  section: varchar("section", { length: 20 }).notNull(), // english, math
  domain: varchar("domain", { length: 50 }).notNull(),
  subskill: varchar("subskill", { length: 50 }).notNull(),
  levelTag: integer("level_tag").notNull(), // 1-12
  levelConfidence: decimal("level_confidence", { precision: 3, scale: 2 }),
  stemHtml: text("stem_html").notNull(),
  stemTex: text("stem_tex"),
  passageHtml: text("passage_html"),
  choiceA: text("choice_a").notNull(),
  choiceB: text("choice_b").notNull(),
  choiceC: text("choice_c").notNull(),
  choiceD: text("choice_d").notNull(),
  correctChoice: varchar("correct_choice", { length: 1 }).notNull(),
  explanationHtml: text("explanation_html"),
  workedSolutionTex: text("worked_solution_tex"),
  expectedSeconds: integer("expected_seconds"),
  calculatorAllowed: boolean("calculator_allowed").default(false),
  seedHash: varchar("seed_hash"),
  source: varchar("source", { length: 20 }).default("generated"),
  version: integer("version").default(1),
  active: boolean("active").default(true),
  // NEW UNIFIED COLUMNS
  satScore: integer("sat_score"), // SAT score level (500, 520, 540, etc.)
  purpose: varchar("purpose", { length: 50 }).array().notNull().default(sql`ARRAY['practice']`), // ['practice', 'diagnostic', 'both']
  sourceBankAudit: varchar("source_bank_audit", { length: 20 }).default("daily_drop"), // Audit trail of original bank
}, (table) => [
  index("items_bank_level_domain_subskill_idx").on(table.bank, table.levelTag, table.domain, table.subskill, table.active),
  index("items_purpose_level_section_idx").on(table.purpose, table.levelTag, table.section, table.active), // New index for unified queries
]);

// Passage items junction table
export const passageItems = pgTable("passage_items", {
  passageId: varchar("passage_id").notNull(),
  itemId: varchar("item_id").notNull(),
  orderIndex: integer("order_index").notNull(),
}, (table) => [
  index("passage_items_passage_id_idx").on(table.passageId),
]);

// Attempts table
export const attempts = pgTable("attempts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  itemId: varchar("item_id").notNull(),
  mode: varchar("mode", { length: 20 }).notNull(), // diagnostic, daily, practice
  track: varchar("track", { length: 20 }).notNull(), // english, math
  servedLevel: integer("served_level").notNull(),
  startedAt: timestamp("started_at").notNull(),
  endedAt: timestamp("ended_at"),
  seconds: integer("seconds"),
  pauseSeconds: integer("pause_seconds").default(0),
  choice: varchar("choice", { length: 1 }),
  correct: boolean("correct"),
  timingBucket: varchar("timing_bucket", { length: 20 }), // fast, normal, slow, timeout
  levelAfter: integer("level_after"),
}, (table) => [
  index("attempts_user_mode_track_started_idx").on(table.userId, table.mode, table.track, table.startedAt),
]);

// Baseline question logs table - detailed logging for baseline/diagnostic testing
export const baselineQuestionLogs = pgTable("baseline_question_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  sessionId: varchar("session_id").notNull(),
  section: varchar("section", { length: 10 }).notNull(), // english, math
  questionId: varchar("question_id").notNull(),
  questionNumber: integer("question_number").notNull(), // 1-12 sequence in session
  presentedLevel: integer("presented_level").notNull(), // Level question was presented at
  domain: varchar("domain", { length: 50 }).notNull(),
  subskill: varchar("subskill", { length: 50 }).notNull(),
  stemHtml: text("stem_html").notNull(), // Store actual question stem for audit
  choicesJson: jsonb("choices_json").notNull(), // Store all choices for audit
  correctChoice: varchar("correct_choice", { length: 1 }).notNull(),
  userChoice: varchar("user_choice", { length: 1 }),
  isCorrect: boolean("is_correct"),
  responseTimeMs: integer("response_time_ms"),
  timingBucket: varchar("timing_bucket", { length: 20 }), // fast, on-pace, slow
  performanceState: varchar("performance_state", { length: 20 }), // strong, moderate, weak
  levelAfter: integer("level_after"), // Level moved to after this question
  levelChange: integer("level_change"), // +80, +40, 0, -40, -80
  startedAt: timestamp("started_at").notNull(),
  answeredAt: timestamp("answered_at"),
  calculatorAllowed: boolean("calculator_allowed").default(false),
  hadPassage: boolean("had_passage").default(false),
  passageId: varchar("passage_id"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("baseline_logs_user_session_idx").on(table.userId, table.sessionId),
  index("baseline_logs_session_question_idx").on(table.sessionId, table.questionNumber),
]);

// User levels table
export const userLevels = pgTable("user_levels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  track: varchar("track", { length: 20 }).notNull(), // english, math
  level: integer("level").notNull(),
  xp: integer("xp").default(0),
  lastChangeAt: timestamp("last_change_at").defaultNow(),
});

// Daily drops table
export const dailyDrops = pgTable("daily_drops", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  date: timestamp("date").notNull(),
  itemCount: integer("item_count").notNull(),
  completed: boolean("completed").default(false),
  streakAfter: integer("streak_after").default(0),
  xpAwarded: integer("xp_awarded").default(0),
  accuracyPercent: integer("accuracy_percent"),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

// Daily drop items table
export const dailyDropItems = pgTable("daily_drop_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dropId: varchar("drop_id").notNull(),
  itemId: varchar("item_id").notNull(),
  orderIndex: integer("order_index").notNull(),
});

// Friendships table
export const friendships = pgTable("friendships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  friendUserId: varchar("friend_user_id").notNull(),
  status: varchar("status", { length: 20 }).notNull(), // pending, accepted, declined
  createdAt: timestamp("created_at").defaultNow(),
});

// User streaks table
export const userStreaks = pgTable("user_streaks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  currentStreak: integer("current_streak").default(0),
  longestStreak: integer("longest_streak").default(0),
  lastCompletedDate: timestamp("last_completed_date"),
});

// Support requests table
export const supportRequests = pgTable("support_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 200 }).notNull(),
  category: varchar("category", { length: 50 }).notNull(),
  subject: varchar("subject", { length: 300 }),
  message: text("message").notNull(),
  status: varchar("status", { length: 20 }).default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  userId: varchar("user_id"), // Optional - in case user is logged in
});

// Analytics events table
export const analyticsEvents = pgTable("analytics_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  event: varchar("event", { length: 100 }).notNull(),
  payloadJson: jsonb("payload_json"),
  ts: timestamp("ts").defaultNow(),
});

// Practice test sessions table (Digital SAT format)
export const practiceTestSessions = pgTable("practice_test_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  state: varchar("state", { length: 20 }).notNull(), // not_started, in_progress_m1, in_break, in_progress_m2, completed
  section: varchar("section", { length: 20 }).notNull(), // reading_writing, math
  moduleNumber: integer("module_number").notNull().default(1), // 1 or 2
  routeTaken: varchar("route_taken", { length: 10 }), // null, easy, hard (for module 2)
  startTime: timestamp("start_time").notNull().defaultNow(),
  endTime: timestamp("end_time"),
  breakStartTime: timestamp("break_start_time"),
  remainingTime: integer("remaining_time"), // seconds left in current module
  shuffleSeed: varchar("shuffle_seed"),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`), // stores module scores, timings, etc.
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Practice test attempts table (for individual question responses)
export const practiceTestAttempts = pgTable("practice_test_attempts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  itemId: varchar("item_id").notNull(),
  moduleNumber: integer("module_number").notNull(),
  questionNumber: integer("question_number").notNull(), // 1-27 for RW, 1-22 for Math
  choice: varchar("choice", { length: 1 }),
  correct: boolean("correct"),
  flagged: boolean("flagged").default(false),
  startedAt: timestamp("started_at").notNull(),
  answeredAt: timestamp("answered_at"),
  seconds: integer("seconds"),
  calculatorUsed: boolean("calculator_used").default(false), // for math sections
}, (table) => [
  index("practice_test_attempts_session_idx").on(table.sessionId),
]);

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  attempts: many(attempts),
  userLevels: many(userLevels),
  dailyDrops: many(dailyDrops),
  friendships: many(friendships, { relationName: "userFriendships" }),
  friendOf: many(friendships, { relationName: "friendOfUser" }),
  streak: one(userStreaks),
}));

export const attemptsRelations = relations(attempts, ({ one }) => ({
  user: one(users, {
    fields: [attempts.userId],
    references: [users.id],
  }),
  item: one(items, {
    fields: [attempts.itemId],
    references: [items.id],
  }),
}));

export const userLevelsRelations = relations(userLevels, ({ one }) => ({
  user: one(users, {
    fields: [userLevels.userId],
    references: [users.id],
  }),
}));

export const dailyDropsRelations = relations(dailyDrops, ({ one, many }) => ({
  user: one(users, {
    fields: [dailyDrops.userId],
    references: [users.id],
  }),
  items: many(dailyDropItems),
}));

export const dailyDropItemsRelations = relations(dailyDropItems, ({ one }) => ({
  drop: one(dailyDrops, {
    fields: [dailyDropItems.dropId],
    references: [dailyDrops.id],
  }),
  item: one(items, {
    fields: [dailyDropItems.itemId],
    references: [items.id],
  }),
}));

export const friendshipsRelations = relations(friendships, ({ one }) => ({
  user: one(users, {
    fields: [friendships.userId],
    references: [users.id],
    relationName: "userFriendships",
  }),
  friend: one(users, {
    fields: [friendships.friendUserId],
    references: [users.id],
    relationName: "friendOfUser",
  }),
}));

// Passage relations
export const passagesRelations = relations(passages, ({ many }) => ({
  passageItems: many(passageItems),
}));

export const passageItemsRelations = relations(passageItems, ({ one }) => ({
  passage: one(passages, {
    fields: [passageItems.passageId],
    references: [passages.id],
  }),
  item: one(items, {
    fields: [passageItems.itemId],
    references: [items.id],
  }),
}));

export const itemsRelations = relations(items, ({ many }) => ({
  attempts: many(attempts),
  passageItems: many(passageItems),
  practiceTestAttempts: many(practiceTestAttempts),
}));

// Practice test relations
export const practiceTestSessionsRelations = relations(practiceTestSessions, ({ one, many }) => ({
  user: one(users, {
    fields: [practiceTestSessions.userId],
    references: [users.id],
  }),
  attempts: many(practiceTestAttempts),
}));

export const practiceTestAttemptsRelations = relations(practiceTestAttempts, ({ one }) => ({
  session: one(practiceTestSessions, {
    fields: [practiceTestAttempts.sessionId],
    references: [practiceTestSessions.id],
  }),
  item: one(items, {
    fields: [practiceTestAttempts.itemId],
    references: [items.id],
  }),
}));

// Type exports
export type Passage = typeof passages.$inferSelect;
export type PassageItem = typeof passageItems.$inferSelect;

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAttemptSchema = createInsertSchema(attempts).omit({
  id: true,
});

export const insertBaselineQuestionLogSchema = createInsertSchema(baselineQuestionLogs).omit({
  id: true,
  createdAt: true,
});

export const insertDailyDropSchema = createInsertSchema(dailyDrops).omit({
  id: true,
  createdAt: true,
});

export const insertFriendshipSchema = createInsertSchema(friendships).omit({
  id: true,
  createdAt: true,
});

export const insertSatDateSchema = createInsertSchema(satDates).omit({
  id: true,
});

export const insertSupportRequestSchema = createInsertSchema(supportRequests).omit({
  id: true,
  createdAt: true,
  status: true,
});

export const insertSchoolSchema = createInsertSchema(schools).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFreeMailDomainSchema = createInsertSchema(freeMailDomains).omit({
  id: true,
  createdAt: true,
});

export const insertEntitlementSchema = createInsertSchema(entitlements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSchoolDomainSchema = createInsertSchema(schoolDomains).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEntitlementAuditSchema = createInsertSchema(entitlementAudit).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type School = typeof schools.$inferSelect;
export type InsertSchool = z.infer<typeof insertSchoolSchema>;
export type FreeMailDomain = typeof freeMailDomains.$inferSelect;
export type InsertFreeMailDomain = z.infer<typeof insertFreeMailDomainSchema>;
export type SatDate = typeof satDates.$inferSelect;
export type InsertSatDate = z.infer<typeof insertSatDateSchema>;
export type Item = typeof items.$inferSelect;
export type Attempt = typeof attempts.$inferSelect;
export type BaselineQuestionLog = typeof baselineQuestionLogs.$inferSelect;
export type InsertBaselineQuestionLog = typeof baselineQuestionLogs.$inferInsert;
export type InsertAttempt = z.infer<typeof insertAttemptSchema>;
export type UserLevel = typeof userLevels.$inferSelect;
export type DailyDrop = typeof dailyDrops.$inferSelect;
export type InsertDailyDrop = z.infer<typeof insertDailyDropSchema>;
export type PracticeTestSession = typeof practiceTestSessions.$inferSelect;
export type InsertPracticeTestSession = typeof practiceTestSessions.$inferInsert;
export type PracticeTestAttempt = typeof practiceTestAttempts.$inferSelect;
export type InsertPracticeTestAttempt = typeof practiceTestAttempts.$inferInsert;

// Referral types
export type Referral = typeof referrals.$inferSelect;
export type InsertReferral = typeof referrals.$inferInsert;
export type Friendship = typeof friendships.$inferSelect;
export type InsertFriendship = z.infer<typeof insertFriendshipSchema>;
export type UserStreak = typeof userStreaks.$inferSelect;
export type SupportRequest = typeof supportRequests.$inferSelect;
export type InsertSupportRequest = z.infer<typeof insertSupportRequestSchema>;
export type Entitlement = typeof entitlements.$inferSelect;
export type InsertEntitlement = z.infer<typeof insertEntitlementSchema>;
export type SchoolDomain = typeof schoolDomains.$inferSelect;
export type InsertSchoolDomain = z.infer<typeof insertSchoolDomainSchema>;
export type EntitlementAudit = typeof entitlementAudit.$inferSelect;
export type InsertEntitlementAudit = z.infer<typeof insertEntitlementAuditSchema>;

// Diagnostic session types
export type DbDiagnosticSession = typeof diagnosticSessions.$inferSelect;
export const insertDiagnosticSessionSchema = createInsertSchema(diagnosticSessions).omit({
  createdAt: true,
  updatedAt: true,
});
export type InsertDbDiagnosticSession = z.infer<typeof insertDiagnosticSessionSchema>;

// Magic token insert schema
export const insertMagicTokenSchema = createInsertSchema(magicTokens).omit({
  id: true,
  used: true,
  usedAt: true,
  createdAt: true,
});
export type MagicToken = typeof magicTokens.$inferSelect;
export type InsertMagicToken = z.infer<typeof insertMagicTokenSchema>;

// Refresh token types for bulletproof authentication
export const insertRefreshTokenSchema = createInsertSchema(refreshTokens).omit({
  createdAt: true,
});
export type InsertRefreshToken = z.infer<typeof insertRefreshTokenSchema>;
