import {
  users,
  sessions,
  diagnosticSessions,
  schools,
  freeMailDomains,
  satDates,
  items,
  passages,
  passageItems,
  attempts,
  baselineQuestionLogs,
  userLevels,
  dailyDrops,
  dailyDropItems,
  friendships,
  userStreaks,
  supportRequests,
  analyticsEvents,
  magicTokens,
  referrals,
  type User,
  type InsertUser,
  type School,
  type InsertSchool,
  type FreeMailDomain,
  type SatDate,
  type Item,
  type Passage,
  type Attempt,
  type InsertAttempt,
  type BaselineQuestionLog,
  type InsertBaselineQuestionLog,
  type UserLevel,
  type DailyDrop,
  type InsertDailyDrop,
  type Friendship,
  type InsertFriendship,
  type UserStreak,
  type SupportRequest,
  type InsertSupportRequest,
  type InsertSatDate,
  type MagicToken,
  type InsertMagicToken,
  type DbDiagnosticSession,
  type InsertDbDiagnosticSession,
  type Referral,
  type InsertReferral,
  entitlements,
  schoolDomains,
  entitlementAudit,
  type Entitlement,
  type InsertEntitlement,
  type SchoolDomain,
  type InsertSchoolDomain,
  type EntitlementAudit,
  type InsertEntitlementAudit,
  refreshTokens,
  type RefreshToken,
  type InsertRefreshToken,
  practiceTestSessions,
  practiceTestAttempts,
  type PracticeTestSession,
  type InsertPracticeTestSession,
  type PracticeTestAttempt,
  type InsertPracticeTestAttempt,
} from "../shared/schema.js";
import { db } from "./db";
import { eq, and, desc, asc, gte, lte, lt, sql, inArray, isNotNull } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserById(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<InsertUser>): Promise<User>;
  updateUserStripeInfo(userId: string, stripeInfo: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    subscriptionStatus?: string;
    subscriptionPlan?: string;
    subscriptionEndsAt?: Date;
  }): Promise<User>;
  getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined>;
  
  // Session operations
  createSession(sessionId: string, userId: string, expiresAt: Date): Promise<void>;
  getSession(sessionId: string): Promise<{ userId: string } | undefined>;
  deleteSession(sessionId: string): Promise<void>;
  cleanupExpiredSessions(): Promise<void>;

  // Refresh token operations for bulletproof JWT
  storeRefreshToken(token: InsertRefreshToken): Promise<RefreshToken>;
  getRefreshToken(jti: string): Promise<RefreshToken | undefined>;
  revokeRefreshToken(jti: string): Promise<void>;
  revokeAllUserTokens(userId: string): Promise<void>;
  cleanupExpiredRefreshTokens(): Promise<void>;
  
  // Diagnostic session operations
  saveDiagnosticSession(session: InsertDbDiagnosticSession): Promise<DbDiagnosticSession>;
  getDiagnosticSession(userId: string, section: string): Promise<DbDiagnosticSession | undefined>;
  getDiagnosticSession(sessionId: string): Promise<DbDiagnosticSession | undefined>;
  getUserDiagnosticSessions(userId: string): Promise<DbDiagnosticSession[]>;
  updateDiagnosticSession(sessionId: string, updates: Partial<InsertDbDiagnosticSession>): Promise<void>;
  deleteDiagnosticSession(sessionId: string): Promise<void>;
  
  // Additional item operations for save/resume functionality
  getItem(id: string): Promise<Item | undefined>;
  
  // Progress tracking operations
  getUserProgress(userId: string): Promise<{
    diagnostics: {
      english: { completed: boolean; baselineScore: number | null };
      math: { completed: boolean; baselineScore: number | null };
    };
    dailyDrops: {
      completed: number;
      streak: number;
    };
    levels: {
      english: number;
      math: number;
    };
  } | undefined>;
  
  // Magic token operations
  createMagicToken(token: InsertMagicToken): Promise<MagicToken>;
  getMagicToken(token: string): Promise<MagicToken | undefined>;
  
  // Practice test session operations
  createPracticeTestSession(session: InsertPracticeTestSession): Promise<PracticeTestSession>;
  getPracticeTestSession(sessionId: string): Promise<PracticeTestSession | undefined>;
  getActivePracticeTestSession(userId: string, section: string): Promise<PracticeTestSession | undefined>;
  updatePracticeTestSession(sessionId: string, updates: Partial<InsertPracticeTestSession>): Promise<void>;
  savePracticeTestAnswers(sessionId: string, answers: any[]): Promise<void>;
  getPracticeTestAttempts(sessionId: string): Promise<PracticeTestAttempt[]>;
  deleteMagicToken(token: string): Promise<void>;
  
  // School operations
  searchSchools(query: string): Promise<School[]>;
  getAllSchools(): Promise<School[]>;
  createSchoolFromName(name: string): Promise<School>;
  createSchool(school: InsertSchool): Promise<School>;
  searchUserSchoolNames(query: string): Promise<string[]>;
  getSchoolByDomain(domain: string): Promise<School | undefined>;
  checkFreeMailDomain(domain: string): Promise<boolean>;
  getSchoolById(id: string): Promise<School | undefined>;
  
  // SAT dates operations
  getFutureSatDates(): Promise<SatDate[]>;
  getSatDate(id: string): Promise<SatDate | undefined>;
  createSatDate(satDate: InsertSatDate): Promise<SatDate>;
  
  // Item operations
  getItemsByBank(bank: string, level: number, subskill?: string, section?: string): Promise<Item[]>; // LEGACY - use getItemsByPurpose
  getItemsByPurpose(purpose: 'practice' | 'diagnostic' | 'both', level: number, section?: string, subskill?: string): Promise<Item[]>; // UNIFIED
  getItemById(id: string): Promise<Item | undefined>;
  getItemWithPassage(id: string): Promise<{ item: Item; passage?: Passage } | undefined>;
  getPracticeQuestions(userId: string, params: {
    track: string;
    domain: string;
    skillFocus: string;
    difficulty: string;
    count: number;
  }): Promise<Item[]>;
  getRandomPracticeQuestion(userId: string, sessionId: string, questionIndex: number): Promise<Item | undefined>;
  addUserXP(userId: string, track: string, xpToAdd: number): Promise<void>;
  
  // Attempt operations
  createAttempt(attempt: InsertAttempt): Promise<Attempt>;
  getUserAttempts(userId: string, mode?: string, track?: string): Promise<Attempt[]>;
  getAttemptsByUserAndMode(userId: string, mode: string): Promise<Attempt[]>;
  
  // Baseline question logging operations
  createBaselineQuestionLog(log: InsertBaselineQuestionLog): Promise<BaselineQuestionLog>;
  getBaselineQuestionLogs(userId: string, sessionId?: string): Promise<BaselineQuestionLog[]>;
  
  // User level operations
  getUserLevels(userId: string): Promise<UserLevel[]>;
  updateUserLevel(userId: string, track: string, level: number, xp: number): Promise<UserLevel>;
  
  // Daily drop operations
  createDailyDrop(drop: InsertDailyDrop): Promise<DailyDrop>;
  getTodaysDrop(userId: string): Promise<DailyDrop | undefined>;
  getWeeklyDrops(userId: string): Promise<DailyDrop[]>;
  addItemsToDrop(dropId: string, itemIds: string[]): Promise<void>;
  getDropItems(dropId: string): Promise<Item[]>;
  
  // Friendship operations
  createFriendship(friendship: InsertFriendship): Promise<Friendship>;
  getUserFriends(userId: string): Promise<User[]>;
  getFriendRequests(userId: string): Promise<User[]>;
  
  // Streak operations
  getUserStreak(userId: string): Promise<UserStreak | undefined>;
  updateStreak(userId: string, currentStreak: number, longestStreak: number): Promise<UserStreak>;
  
  // Data export operations
  getUserDataExport(userId: string): Promise<{
    profile: User;
    attempts: Attempt[];
    levels: UserLevel[];
    drops: DailyDrop[];
    friends: User[];
    streak: UserStreak | undefined;
  }>;
  
  // Support operations
  createSupportRequest(request: InsertSupportRequest): Promise<SupportRequest>;
  
  // Analytics
  logEvent(userId: string | undefined, event: string, payload?: any): Promise<void>;
  
  // Entitlement operations
  getEntitlement(userId: string): Promise<Entitlement | undefined>;
  createEntitlement(entitlement: InsertEntitlement): Promise<Entitlement>;
  updateEntitlement(userId: string, updates: Partial<InsertEntitlement>): Promise<Entitlement>;
  getAllActiveEntitlements(): Promise<Entitlement[]>;
  
  // School domain operations
  getSchoolDomain(domain: string): Promise<SchoolDomain | undefined>;
  createSchoolDomain(schoolDomain: InsertSchoolDomain): Promise<SchoolDomain>;
  
  // Entitlement audit operations
  createEntitlementAudit(audit: InsertEntitlementAudit): Promise<EntitlementAudit>;
  getEntitlementAuditHistory(userId: string): Promise<EntitlementAudit[]>;
  
  // Diagnostic session operations
  storeDiagnosticSession(session: any): Promise<void>;
  getDiagnosticSession(sessionId: string): Promise<any | null>;
  updateDiagnosticSession(sessionId: string, updates: any): Promise<void>;
  
  // Bulletproof auth operations
  cleanupExpiredSessions(): Promise<void>;
  storeRefreshToken(tokenData: InsertRefreshToken): Promise<RefreshToken>;
  getRefreshToken(jti: string): Promise<RefreshToken | undefined>;
  revokeRefreshToken(jti: string): Promise<void>;
  revokeAllUserTokens(userId: string): Promise<void>;
  cleanupExpiredRefreshTokens(): Promise<void>;
  
  // Referral operations
  createReferral(referral: InsertReferral): Promise<Referral>;
  getReferralByCode(referralCode: string): Promise<Referral | undefined>;
  getUserReferrals(userId: string): Promise<Referral[]>;
  getReferralsReferredByUser(referrerId: string): Promise<Referral[]>;
  updateReferralStatus(referralId: string, status: string, rewards?: { referrerReward?: number; referredReward?: number }): Promise<Referral>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserById(id: string): Promise<User | undefined> {
    return this.getUser(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username.toLowerCase()));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({ ...insertUser, username: insertUser.username.toLowerCase() })
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<InsertUser>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateUserStripeInfo(userId: string, stripeInfo: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    subscriptionStatus?: string;
    subscriptionPlan?: string;
    subscriptionEndsAt?: Date;
  }): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ 
        ...stripeInfo, 
        updatedAt: new Date() 
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async createSession(sessionId: string, userId: string, expiresAt: Date): Promise<void> {
    await db.insert(sessions).values({
      id: sessionId,
      userId,
      expiresAt,
    });
  }

  async getSession(sessionId: string): Promise<{ userId: string } | undefined> {
    const [session] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), gte(sessions.expiresAt, new Date())));
    return session ? { userId: session.userId } : undefined;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  async createMagicToken(insertToken: InsertMagicToken): Promise<MagicToken> {
    const [token] = await db
      .insert(magicTokens)
      .values(insertToken)
      .returning();
    return token;
  }

  async getMagicTokenByHash(tokenHash: string): Promise<MagicToken | undefined> {
    const [magicToken] = await db
      .select()
      .from(magicTokens)
      .where(and(
        eq(magicTokens.tokenHash, tokenHash),
        gte(magicTokens.expiresAt, new Date())
      ));
    return magicToken;
  }

  async markMagicTokenUsed(tokenHash: string): Promise<void> {
    await db
      .update(magicTokens)
      .set({ 
        used: true, 
        usedAt: new Date(),
      })
      .where(eq(magicTokens.tokenHash, tokenHash));
  }

  async deleteMagicTokenByHash(tokenHash: string): Promise<void> {
    await db.delete(magicTokens).where(eq(magicTokens.tokenHash, tokenHash));
  }

  // Legacy function for backwards compatibility during migration
  async getMagicToken(token: string): Promise<MagicToken | undefined> {
    // This is kept for any remaining old token format usage
    return undefined;
  }

  async deleteMagicToken(token: string): Promise<void> {
    // Legacy function - no-op for security
  }

  async searchSchools(query: string): Promise<School[]> {
    return await db
      .select()
      .from(schools)
      .where(sql`${schools.name} ILIKE ${`%${query}%`}`)
      .limit(20);
  }

  async getAllSchools(): Promise<School[]> {
    return await db
      .select()
      .from(schools)
      .orderBy(asc(schools.name))
      .limit(100);
  }

  async createSchoolFromName(name: string): Promise<School> {
    const [school] = await db
      .insert(schools)
      .values({ name: name.trim() })
      .returning();
    return school;
  }

  async createSchool(school: InsertSchool): Promise<School> {
    const [created] = await db
      .insert(schools)
      .values(school)
      .returning();
    return created;
  }

  async getSchoolByDomain(domain: string): Promise<School | undefined> {
    const [school] = await db
      .select()
      .from(schools)
      .where(sql`${domain} = ANY(${schools.domainAllowlist})`)
      .limit(1);
    return school;
  }

  async checkFreeMailDomain(domain: string): Promise<boolean> {
    const [result] = await db
      .select()
      .from(freeMailDomains)
      .where(and(eq(freeMailDomains.domain, domain), eq(freeMailDomains.isActive, true)))
      .limit(1);
    return !!result;
  }

  async getSchoolById(id: string): Promise<School | undefined> {
    const [school] = await db
      .select()
      .from(schools)
      .where(eq(schools.id, id))
      .limit(1);
    return school;
  }

  async searchUserSchoolNames(query: string): Promise<string[]> {
    try {
      const searchPattern = `%${query.toLowerCase()}%`;
      
      // Search both the schools table and user-entered school names
      const [schoolResults, userResults] = await Promise.all([
        // Search schools table
        db.select({ name: schools.name })
          .from(schools)
          .where(sql`LOWER(${schools.name}) LIKE ${searchPattern}`)
          .limit(5),
        
        // Search user-entered school names
        db.selectDistinct({ schoolName: users.schoolName })
          .from(users)
          .where(
            and(
              sql`${users.schoolName} IS NOT NULL`,
              sql`LOWER(${users.schoolName}) LIKE ${searchPattern}`
            )
          )
          .limit(5)
      ]);
      
      // Combine and deduplicate results
      const allSchools = new Set<string>();
      
      // Add school results
      schoolResults.forEach(s => allSchools.add(s.name));
      
      // Add user results
      userResults
        .map(r => r.schoolName)
        .filter((name): name is string => name !== null)
        .forEach(name => allSchools.add(name));
      
      // Return sorted unique results
      return Array.from(allSchools).sort().slice(0, 10);
    } catch (error) {
      console.error("Error in searchUserSchoolNames:", error);
      return [];
    }
  }

  async getFutureSatDates(): Promise<SatDate[]> {
    return await db
      .select()
      .from(satDates)
      .where(gte(satDates.testDate, new Date()))
      .orderBy(asc(satDates.testDate));
  }

  async getSatDate(id: string): Promise<SatDate | undefined> {
    const [satDate] = await db
      .select()
      .from(satDates)
      .where(eq(satDates.id, id));
    return satDate;
  }

  async createSatDate(satDate: InsertSatDate): Promise<SatDate> {
    const [created] = await db.insert(satDates).values(satDate).returning();
    return created;
  }

  async getItemsByBank(bank: string, level: number, subskill?: string, section?: string): Promise<Item[]> {
    const conditions = [
      eq(items.bank, bank),
      eq(items.levelTag, level),
      eq(items.active, true),
    ];
    
    if (subskill) {
      conditions.push(eq(items.subskill, subskill));
    }
    
    if (section) {
      conditions.push(eq(items.section, section));
    }
    

    
    const results = await db
      .select()
      .from(items)
      .where(and(...conditions))
      .limit(100);
    

    return results;
  }

  // UNIFIED QUESTION BANK METHOD
  async getItemsByPurpose(purpose: 'practice' | 'diagnostic' | 'both', level: number, section?: string, subskill?: string): Promise<Item[]> {
    const conditions = [
      eq(items.levelTag, level),
      eq(items.active, true),
    ];
    
    // Handle purpose filtering
    if (purpose === 'both') {
      // Get questions from both purposes - no additional filter needed
    } else {
      // Use array contains operator to check if purpose array contains the requested purpose
      conditions.push(sql`${items.purpose} @> ARRAY[${purpose}]::varchar[]`);
    }
    
    if (section) {
      conditions.push(eq(items.section, section));
    }
    
    if (subskill) {
      conditions.push(eq(items.subskill, subskill));
    }
    
    const results = await db
      .select()
      .from(items)
      .where(and(...conditions))
      .limit(100);
    
    return results;
  }

  async getItemById(id: string): Promise<Item | undefined> {
    const [item] = await db.select().from(items).where(eq(items.id, id));
    return item;
  }

  async getItemWithPassage(id: string): Promise<{ item: Item; passage?: Passage } | undefined> {
    const [item] = await db.select().from(items).where(eq(items.id, id));
    if (!item) return undefined;

    // First check if the question stem contains embedded passages (higher priority)
    if (item.stemHtml && item.stemHtml.includes('Passage')) {

      // Let the frontend handle embedded passage extraction
      return { item };
    }

    // Then check if this item has an embedded passage in passage_html
    if (item.passageHtml && item.passageHtml.trim()) {
      // Create a pseudo-passage object for embedded passages that matches the Passage type
      const embeddedPassage: Passage = {
        id: `embedded-${id}`,
        textHtml: item.passageHtml,
        lengthType: 'embedded',
        readingBand: null,
        themesJson: null,
        restrictedTopicsJson: null,
        version: null,
        active: null
      };
      return { item, passage: embeddedPassage };
    }

    // Finally check if this item has a linked passage through passage_items
    const passageLink = await db
      .select({ passageId: passageItems.passageId })
      .from(passageItems)
      .where(eq(passageItems.itemId, id))
      .limit(1);

    if (passageLink.length === 0) {
      return { item };
    }

    const [passage] = await db
      .select()
      .from(passages)
      .where(eq(passages.id, passageLink[0].passageId));

    return { item, passage };
  }

  async getPracticeQuestions(userId: string, params: {
    track: string;
    domain: string;
    skillFocus: string;
    difficulty: string;
    count: number;
  }): Promise<Item[]> {
    try {
      // Convert track to section based on actual database schema
      const section = params.track === 'english' ? 'english' : 'math';
      
      // Base conditions that all queries must have
      const baseConditions = [
        eq(items.section, section),
        isNotNull(items.stemHtml), // Ensure questions have content
        eq(items.active, true) // Only active questions
      ];

      // Add domain filter if specified and not 'all'
      if (params.domain && params.domain !== 'all') {
        // Map UI domain names to database domain names
        let domainName = params.domain;
        if (params.domain === 'Grammar') {
          domainName = 'Standard English Conventions';
        } else if (params.domain === 'Reading') {
          domainName = 'Reading and Writing';
        }
        baseConditions.push(eq(items.domain, domainName));
      }

      // Add difficulty level filtering based on skillFocus and difficulty
      // levelTag appears to be SAT score ranges (500, 520, 540, etc.)
      let levelConditions: any[] = [];
      
      if (params.difficulty === 'chill' || params.difficulty === 'Chill' || params.difficulty === 'easy') {
        levelConditions.push(lte(items.levelTag, 580)); // Easier questions (lower SAT score range)
      } else if (params.difficulty === 'crank' || params.difficulty === 'Crank It' || params.difficulty === 'hard') {
        levelConditions.push(gte(items.levelTag, 660)); // Harder questions (higher SAT score range)
      } else {
        levelConditions.push(and(gte(items.levelTag, 540), lte(items.levelTag, 640))); // Balanced (middle SAT score range)
      }

      // Add skill focus filtering
      if (params.skillFocus === 'developing') {
        levelConditions.push(lte(items.levelTag, 600)); // Focus on developing skills (easier)
      } else if (params.skillFocus === 'mastered') {
        levelConditions.push(gte(items.levelTag, 680)); // Mastered/Boss level (hardest)
      }
      
      const allConditions = [...baseConditions, ...levelConditions];

      // Get questions with randomized order
      const results = await db
        .select()
        .from(items)
        .where(and(...allConditions))
        .orderBy(sql`RANDOM()`)
        .limit(params.count);



      // Return results or use fallback if no questions found
      if (results.length === 0) {

        // Fallback: Try with just section and basic conditions
        const fallbackResults = await db
          .select()
          .from(items)
          .where(and(eq(items.section, section), isNotNull(items.stemHtml), eq(items.active, true)))
          .orderBy(sql`RANDOM()`)
          .limit(params.count);
        

        if (fallbackResults.length > 0) {
          return fallbackResults;
        }
      }

      return results;
    } catch (error) {
      console.error('Error in getPracticeQuestions:', error);
      throw new Error('Failed to get practice questions');
    }
  }

  async getRandomPracticeQuestion(userId: string, sessionId: string, questionIndex: number): Promise<Item | undefined> {
    try {
      // For practice, get a variety of questions from different sections and difficulty levels

      
      // Get a mix of math and english questions for practice
      const section = questionIndex % 2 === 0 ? 'math' : 'english';
      
      const questions = await db
        .select()
        .from(items)
        .where(and(
          eq(items.section, section),
          isNotNull(items.stemHtml),
          eq(items.active, true),
          isNotNull(items.correctChoice)
        ))
        .orderBy(sql`RANDOM()`)
        .limit(5); // Get 5 options and pick based on index

      if (questions.length === 0) {
        // Fallback to any available question
        const fallbackQuestions = await db
          .select()
          .from(items)
          .where(and(
            isNotNull(items.stemHtml),
            eq(items.active, true),
            isNotNull(items.correctChoice)
          ))
          .orderBy(sql`RANDOM()`)
          .limit(1);
        
        return fallbackQuestions[0];
      }

      // Select question based on index to provide some consistency
      const selectedQuestion = questions[questionIndex % questions.length];

      
      return selectedQuestion;
    } catch (error) {
      console.error('Error in getRandomPracticeQuestion:', error);
      return undefined;
    }
  }

  async createAttempt(attempt: InsertAttempt): Promise<Attempt> {
    const [newAttempt] = await db.insert(attempts).values(attempt).returning();
    return newAttempt;
  }

  async getUserAttempts(userId: string, mode?: string, track?: string): Promise<Attempt[]> {
    const conditions = [eq(attempts.userId, userId)];
    
    if (mode) conditions.push(eq(attempts.mode, mode));
    if (track) conditions.push(eq(attempts.track, track));
    
    return await db
      .select()
      .from(attempts)
      .where(and(...conditions))
      .orderBy(desc(attempts.startedAt));
  }

  async getAttemptsByUserAndMode(userId: string, mode: string): Promise<Attempt[]> {
    return await db
      .select()
      .from(attempts)
      .where(and(eq(attempts.userId, userId), eq(attempts.mode, mode)))
      .orderBy(desc(attempts.startedAt));
  }

  // Baseline question logging operations
  async createBaselineQuestionLog(log: InsertBaselineQuestionLog): Promise<BaselineQuestionLog> {
    const [created] = await db
      .insert(baselineQuestionLogs)
      .values(log)
      .returning();
    return created;
  }

  async getBaselineQuestionLogs(userId: string, sessionId?: string): Promise<BaselineQuestionLog[]> {
    const whereConditions = sessionId 
      ? and(eq(baselineQuestionLogs.userId, userId), eq(baselineQuestionLogs.sessionId, sessionId))
      : eq(baselineQuestionLogs.userId, userId);
      
    return await db
      .select()
      .from(baselineQuestionLogs)
      .where(whereConditions)
      .orderBy(asc(baselineQuestionLogs.questionNumber));
  }

  async getUserLevels(userId: string): Promise<UserLevel[]> {
    return await db.select().from(userLevels).where(eq(userLevels.userId, userId));
  }

  async updateUserLevel(userId: string, track: string, level: number, xp: number): Promise<UserLevel> {
    const [existing] = await db
      .select()
      .from(userLevels)
      .where(and(eq(userLevels.userId, userId), eq(userLevels.track, track)));

    if (existing) {
      const [updated] = await db
        .update(userLevels)
        .set({ level, xp, lastChangeAt: new Date() })
        .where(eq(userLevels.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(userLevels)
        .values({ userId, track, level, xp })
        .returning();
      return created;
    }
  }

  async createDailyDrop(drop: InsertDailyDrop): Promise<DailyDrop> {
    const [newDrop] = await db.insert(dailyDrops).values(drop).returning();
    return newDrop;
  }

  async getTodaysDrop(userId: string): Promise<DailyDrop | undefined> {
    // Use Eastern Time (NYC) for consistent daily resets
    const now = new Date();
    const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
    
    const today = new Date(easternTime);
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [drop] = await db
      .select()
      .from(dailyDrops)
      .where(
        and(
          eq(dailyDrops.userId, userId),
          gte(dailyDrops.date, today),
          lt(dailyDrops.date, tomorrow)
        )
      );
    return drop;
  }

  async getWeeklyDrops(userId: string): Promise<DailyDrop[]> {
    // Use Eastern Time (NYC) for consistent daily resets
    const now = new Date();
    const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
    
    const today = new Date(easternTime);
    today.setHours(23, 59, 59, 999);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    weekAgo.setHours(0, 0, 0, 0);

    const drops = await db
      .select()
      .from(dailyDrops)
      .where(
        and(
          eq(dailyDrops.userId, userId),
          gte(dailyDrops.date, weekAgo),
          lte(dailyDrops.date, today)
        )
      )
      .orderBy(desc(dailyDrops.date));
    return drops;
  }

  async addItemsToDrop(dropId: string, itemIds: string[]): Promise<void> {
    const dropItemsData = itemIds.map((itemId, index) => ({
      dropId,
      itemId,
      orderIndex: index,
    }));
    
    await db.insert(dailyDropItems).values(dropItemsData);
  }

  async getDropItems(dropId: string): Promise<Item[]> {
    const result = await db
      .select({ item: items })
      .from(dailyDropItems)
      .innerJoin(items, eq(dailyDropItems.itemId, items.id))
      .where(eq(dailyDropItems.dropId, dropId))
      .orderBy(asc(dailyDropItems.orderIndex));
    
    return result.map(r => r.item);
  }

  async createFriendship(friendship: InsertFriendship): Promise<Friendship> {
    const [newFriendship] = await db.insert(friendships).values(friendship).returning();
    return newFriendship;
  }

  async createMutualFriendship(userId1: string, userId2: string, status: string = 'accepted'): Promise<void> {
    // Create friendship in both directions for mutual friendship
    await Promise.all([
      // User1 -> User2
      db.insert(friendships).values({
        userId: userId1,
        friendUserId: userId2,
        status,
      }).onConflictDoNothing(),
      // User2 -> User1
      db.insert(friendships).values({
        userId: userId2,
        friendUserId: userId1,
        status,
      }).onConflictDoNothing()
    ]);
  }

  async getUserFriends(userId: string): Promise<User[]> {
    const result = await db
      .select({ friend: users })
      .from(friendships)
      .innerJoin(users, eq(friendships.friendUserId, users.id))
      .where(and(eq(friendships.userId, userId), eq(friendships.status, "accepted")));
    
    return result.map(r => r.friend);
  }

  async getFriendRequests(userId: string): Promise<User[]> {
    const result = await db
      .select({ requester: users })
      .from(friendships)
      .innerJoin(users, eq(friendships.userId, users.id))
      .where(and(eq(friendships.friendUserId, userId), eq(friendships.status, "pending")));
    
    return result.map(r => r.requester);
  }

  async getUserStreak(userId: string): Promise<UserStreak | undefined> {
    const [streak] = await db.select().from(userStreaks).where(eq(userStreaks.userId, userId));
    return streak;
  }

  async updateStreak(userId: string, currentStreak: number, longestStreak: number): Promise<UserStreak> {
    const [existing] = await db.select().from(userStreaks).where(eq(userStreaks.userId, userId));
    
    if (existing) {
      const [updated] = await db
        .update(userStreaks)
        .set({ 
          currentStreak, 
          longestStreak: Math.max(longestStreak, existing.longestStreak || 0),
          lastCompletedDate: new Date()
        })
        .where(eq(userStreaks.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(userStreaks)
        .values({ 
          userId, 
          currentStreak, 
          longestStreak,
          lastCompletedDate: new Date()
        })
        .returning();
      return created;
    }
  }

  async createSupportRequest(request: InsertSupportRequest): Promise<SupportRequest> {
    const [supportRequest] = await db.insert(supportRequests).values(request).returning();
    return supportRequest;
  }

  async logEvent(userId: string | undefined, event: string, payload?: any): Promise<void> {
    await db.insert(analyticsEvents).values({
      userId,
      event,
      payloadJson: payload,
    });
  }

  async getUserDataExport(userId: string): Promise<{
    profile: User;
    attempts: Attempt[];
    levels: UserLevel[];
    drops: DailyDrop[];
    friends: User[];
    streak: UserStreak | undefined;
  }> {
    // Get user profile
    const profile = await this.getUser(userId);
    if (!profile) {
      throw new Error("User not found");
    }

    // Get all user data in parallel
    const [userAttempts, userLevels, userDrops, userFriends, userStreak] = await Promise.all([
      this.getUserAttempts(userId),
      this.getUserLevels(userId),
      db.select().from(dailyDrops).where(eq(dailyDrops.userId, userId)).orderBy(desc(dailyDrops.createdAt)),
      this.getUserFriends(userId),
      this.getUserStreak(userId)
    ]);

    return {
      profile,
      attempts: userAttempts,
      levels: userLevels,
      drops: userDrops,
      friends: userFriends,
      streak: userStreak
    };
  }

  // Diagnostic session operations
  async saveDiagnosticSession(session: InsertDbDiagnosticSession): Promise<DbDiagnosticSession> {
    const [savedSession] = await db
      .insert(diagnosticSessions)
      .values(session)
      .onConflictDoUpdate({
        target: diagnosticSessions.id,
        set: {
          ...session,
          updatedAt: new Date(),
        },
      })
      .returning();
    return savedSession;
  }

  async getDiagnosticSession(userIdOrSessionId: string, section?: string): Promise<DbDiagnosticSession | undefined> {
    if (section) {
      // Called with userId and section - find active session
      const [session] = await db
        .select()
        .from(diagnosticSessions)
        .where(and(
          eq(diagnosticSessions.userId, userIdOrSessionId),
          eq(diagnosticSessions.section, section),
          eq(diagnosticSessions.isComplete, false)
        ))
        .orderBy(desc(diagnosticSessions.createdAt))
        .limit(1);
      return session;
    } else {
      // Called with sessionId only - find specific session
      const [session] = await db
        .select()
        .from(diagnosticSessions)
        .where(eq(diagnosticSessions.id, userIdOrSessionId))
        .limit(1);
      return session;
    }
  }

  async updateDiagnosticSession(sessionId: string, updates: Partial<InsertDbDiagnosticSession>): Promise<void> {
    await db
      .update(diagnosticSessions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(diagnosticSessions.id, sessionId));
  }

  async getUserDiagnosticSessions(userId: string): Promise<DbDiagnosticSession[]> {
    return await db
      .select()
      .from(diagnosticSessions)
      .where(eq(diagnosticSessions.userId, userId))
      .orderBy(desc(diagnosticSessions.createdAt));
  }

  async deleteDiagnosticSession(sessionId: string): Promise<void> {
    await db.delete(diagnosticSessions).where(eq(diagnosticSessions.id, sessionId));
  }

  // Additional item operations for save/resume functionality
  async getItem(id: string): Promise<Item | undefined> {
    return this.getItemById(id);
  }

  // Get English diagnostic questions with passages for quality control
  async getEnglishDiagnosticQuestionsWithPassages(limit: number = 50): Promise<any[]> {
    const query = `
      SELECT 
        i.id,
        i.stem_html,
        i.choice_a,
        i.choice_b,
        i.choice_c,
        i.choice_d,
        i.correct_choice,
        p.text_html as passage_text
      FROM items i
      LEFT JOIN passage_items pi ON i.id = pi.item_id
      LEFT JOIN passages p ON pi.passage_id = p.id
      WHERE i.section = 'english' 
        AND i.bank = 'diagnostic'
        AND p.text_html IS NOT NULL
      ORDER BY RANDOM()
      LIMIT ${limit}
    `;
    
    const result = await db.execute(sql.raw(query));
    return result.rows as any[];
  }

  // Fixed method for V2 diagnostic sessions
  async storeDiagnosticSession(session: any): Promise<void> {
    // Calculate highest and lowest levels from session results
    const levels = session.results?.map((r: any) => r.presentedLevel) || [session.currentLevel];
    const highestLevel = Math.max(...levels, session.currentLevel);
    const lowestLevel = Math.min(...levels, session.currentLevel);
    
    const sessionData = {
      id: session.sessionId,
      userId: session.userId,
      section: session.section,
      track: session.section, // Populate track from section
      currentLevel: session.currentLevel,
      questionsAsked: session.questionsAsked,
      reversalCount: 0, // Default for new V2 sessions
      lastDirection: null, // Not used in V2
      consecutiveMastery: session.consecutiveStrong || 0,
      consecutiveIncorrect: session.consecutiveWeak || 0,
      consecutiveIncorrectAtLevel: session.consecutiveWeakAtLevel || 0,
      highestLevel: highestLevel,
      lowestLevel: lowestLevel,
      isComplete: session.isComplete,
      stopRule: session.stopRule,
      baselineScore: session.baselineScore,
      confirmNeededAtLevel: session.confirmNeededAtLevel,
      highestLevelUnconfirmed: null, // Not used in V2
      startTime: session.startTime,
      endTime: session.endTime,
    };

    await db
      .insert(diagnosticSessions)
      .values(sessionData)
      .onConflictDoUpdate({
        target: diagnosticSessions.id,
        set: {
          ...sessionData,
          updatedAt: new Date(),
        },
      });
  }

  // Legacy method for backward compatibility - renamed to avoid conflict
  async getFullDiagnosticSession(sessionId: string): Promise<any | null> {
    const [dbSession] = await db
      .select()
      .from(diagnosticSessions)
      .where(eq(diagnosticSessions.id, sessionId));

    if (!dbSession) return null;

    // Convert DB format to DiagnosticSession format with results from attempts
    const attempts = await this.getUserAttempts(dbSession.userId, "diagnostic", dbSession.section);
    const sessionAttempts = attempts.filter(a => a.startedAt >= dbSession.startTime);

    const results = sessionAttempts.map(attempt => ({
      questionId: attempt.itemId,
      presentedLevel: attempt.servedLevel,
      selectedChoice: attempt.choice,
      isCorrect: attempt.correct || false,
      responseTimeMs: (attempt.seconds || 0) * 1000,
      timingBucket: attempt.timingBucket as any,
      masterySignal: this.getMasterySignalFromAttempt(attempt.correct || false, attempt.timingBucket as any),
      levelChangeApplied: ((attempt.levelAfter || attempt.servedLevel) - attempt.servedLevel) as any,
      reversalFlag: false, // Would need more complex calculation
      timestamp: attempt.endedAt ? new Date(attempt.endedAt) : new Date(),
    }));

    return {
      sessionId: dbSession.id,
      userId: dbSession.userId,
      section: dbSession.section,
      currentLevel: dbSession.currentLevel,
      questionsAsked: dbSession.questionsAsked,
      reversalCount: dbSession.reversalCount,
      lastDirection: dbSession.lastDirection,
      consecutiveMastery: dbSession.consecutiveMastery,
      consecutiveIncorrect: dbSession.consecutiveIncorrect,
      consecutiveIncorrectAtLevel: dbSession.consecutiveIncorrectAtLevel,
      highestLevel: dbSession.highestLevel,
      lowestLevel: dbSession.lowestLevel,
      results: results,
      isComplete: dbSession.isComplete,
      stopRule: dbSession.stopRule,
      baselineScore: dbSession.baselineScore,
      confirmNeededAtLevel: dbSession.confirmNeededAtLevel,
      highestLevelUnconfirmed: dbSession.highestLevelUnconfirmed,
      startTime: dbSession.startTime,
      endTime: dbSession.endTime,
    };
  }

  private getMasterySignalFromAttempt(isCorrect: boolean, timingBucket: string): string {
    if (isCorrect) {
      if (timingBucket === "rapid" || timingBucket === "on-pace") return "mastery";
      if (timingBucket === "slow") return "proficient";
      if (timingBucket === "very-slow") return "basic";
    } else {
      if (timingBucket === "very-slow" || timingBucket === "timeout") return "intervention";
      return "struggling";
    }
    return "basic";
  }

  // Entitlement operations
  async getEntitlement(userId: string): Promise<Entitlement | undefined> {
    const [entitlement] = await db
      .select()
      .from(entitlements)
      .where(eq(entitlements.userId, userId))
      .limit(1);
    return entitlement;
  }

  async createEntitlement(insertEntitlement: InsertEntitlement): Promise<Entitlement> {
    const [entitlement] = await db
      .insert(entitlements)
      .values(insertEntitlement)
      .returning();
    return entitlement;
  }

  async updateEntitlement(userId: string, updates: Partial<InsertEntitlement>): Promise<Entitlement> {
    const [entitlement] = await db
      .update(entitlements)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(entitlements.userId, userId))
      .returning();
    return entitlement;
  }

  async getAllActiveEntitlements(): Promise<Entitlement[]> {
    return await db
      .select()
      .from(entitlements)
      .where(sql`state != 'deleted'`); // Exclude any deleted entitlements
  }

  // School domain operations
  async getSchoolDomain(domain: string): Promise<SchoolDomain | undefined> {
    const [schoolDomain] = await db
      .select()
      .from(schoolDomains)
      .where(eq(schoolDomains.domain, domain))
      .limit(1);
    return schoolDomain;
  }

  async createSchoolDomain(insertSchoolDomain: InsertSchoolDomain): Promise<SchoolDomain> {
    const [schoolDomain] = await db
      .insert(schoolDomains)
      .values(insertSchoolDomain)
      .returning();
    return schoolDomain;
  }

  // Entitlement audit operations
  async createEntitlementAudit(insertAudit: InsertEntitlementAudit): Promise<EntitlementAudit> {
    const [audit] = await db
      .insert(entitlementAudit)
      .values(insertAudit)
      .returning();
    return audit;
  }

  async getEntitlementAuditHistory(userId: string): Promise<EntitlementAudit[]> {
    return await db
      .select()
      .from(entitlementAudit)
      .where(eq(entitlementAudit.userId, userId))
      .orderBy(desc(entitlementAudit.createdAt));
  }

  async getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.stripeCustomerId, stripeCustomerId))
      .limit(1);
    return user;
  }

  // Daily email operations
  async getActiveUsersForDailyEmails(): Promise<Array<{
    id: string;
    email: string;
    firstName: string;
    emailPreferences?: { dailyDrops?: boolean };
  }>> {
    try {
      // Get users who are active and haven't opted out of daily emails
      const userResults = await db.select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
      })
      .from(users)
      .where(
        and(
          isNotNull(users.email),
          eq(users.status, 'active')
          // Add more conditions like email preferences, last activity, etc.
        )
      )
      .limit(1000); // Safety limit

      return userResults.filter(user => user.email).map(user => ({
        id: user.id,
        email: user.email!,
        firstName: user.firstName || 'Student',
        emailPreferences: { dailyDrops: true } // Default to true for now
      }));
    } catch (error) {
      console.error('Error fetching active users for daily emails:', error);
      return [];
    }
  }

  async getUserProgress(userId: string): Promise<{
    diagnostics: {
      english: { completed: boolean; baselineScore: number | null };
      math: { completed: boolean; baselineScore: number | null };
    };
    dailyDrops: {
      completed: number;
      streak: number;
    };
    levels: {
      english: number;
      math: number;
    };
  } | undefined> {
    try {
      // Get diagnostic sessions
      const diagnosticSessionsResult = await db
        .select()
        .from(diagnosticSessions)
        .where(and(
          eq(diagnosticSessions.userId, userId),
          eq(diagnosticSessions.isComplete, true)
        ));

      // Get user levels
      const userLevelsResult = await db
        .select()
        .from(userLevels)
        .where(eq(userLevels.userId, userId));

      // Get daily drops count
      const dailyDropsResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(dailyDrops)
        .where(and(
          eq(dailyDrops.userId, userId),
          eq(dailyDrops.completed, true)
        ));

      // Get user streak
      const userStreak = await this.getUserStreak(userId);

      // Process diagnostic results
      const englishDiagnostic = diagnosticSessionsResult.find(s => s.section === 'english');
      const mathDiagnostic = diagnosticSessionsResult.find(s => s.section === 'math');

      // Process user levels
      const englishLevel = userLevelsResult.find(l => l.track === 'english');
      const mathLevel = userLevelsResult.find(l => l.track === 'math');

      return {
        diagnostics: {
          english: {
            completed: !!englishDiagnostic,
            baselineScore: englishDiagnostic?.baselineScore || null
          },
          math: {
            completed: !!mathDiagnostic,
            baselineScore: mathDiagnostic?.baselineScore || null
          }
        },
        dailyDrops: {
          completed: dailyDropsResult[0]?.count || 0,
          streak: userStreak?.currentStreak || 0
        },
        levels: {
          english: englishLevel?.level || 1,
          math: mathLevel?.level || 1
        }
      };
    } catch (error) {
      console.error('Error getting user progress:', error);
      return undefined;
    }
  }

  // Session cleanup operations
  async cleanupExpiredSessions(): Promise<void> {
    // This would need to be implemented based on your session storage approach
    // For now, just log that cleanup was attempted

  }

  // Refresh token operations for bulletproof JWT
  async storeRefreshToken(tokenData: InsertRefreshToken): Promise<RefreshToken> {
    const [token] = await db
      .insert(refreshTokens)
      .values(tokenData)
      .returning();
    return token;
  }

  async getRefreshToken(jti: string): Promise<RefreshToken | undefined> {
    const [token] = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.jti, jti))
      .limit(1);
    return token;
  }

  async revokeRefreshToken(jti: string): Promise<void> {
    await db
      .update(refreshTokens)
      .set({ 
        revoked: true, 
        revokedAt: new Date() 
      })
      .where(eq(refreshTokens.jti, jti));
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    await db
      .update(refreshTokens)
      .set({ 
        revoked: true, 
        revokedAt: new Date() 
      })
      .where(eq(refreshTokens.userId, userId));
  }

  async cleanupExpiredRefreshTokens(): Promise<void> {
    await db
      .delete(refreshTokens)
      .where(lte(refreshTokens.expiresAt, new Date()));
  }

  // Practice test session operations
  async createPracticeTestSession(session: InsertPracticeTestSession): Promise<PracticeTestSession> {
    const [newSession] = await db
      .insert(practiceTestSessions)
      .values(session)
      .returning();
    return newSession;
  }

  async getPracticeTestSession(sessionId: string): Promise<PracticeTestSession | undefined> {
    const [session] = await db
      .select()
      .from(practiceTestSessions)
      .where(eq(practiceTestSessions.id, sessionId))
      .limit(1);
    
    return session;
  }

  async getActivePracticeTestSession(userId: string, section: string): Promise<PracticeTestSession | undefined> {
    const [session] = await db
      .select()
      .from(practiceTestSessions)
      .where(
        and(
          eq(practiceTestSessions.userId, userId),
          eq(practiceTestSessions.section, section),
          sql`state != 'completed'`
        )
      )
      .orderBy(desc(practiceTestSessions.createdAt))
      .limit(1);
    
    return session;
  }

  async updatePracticeTestSession(sessionId: string, updates: Partial<InsertPracticeTestSession>): Promise<void> {
    await db
      .update(practiceTestSessions)
      .set({
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(practiceTestSessions.id, sessionId));
  }

  async savePracticeTestAnswers(sessionId: string, answers: any[]): Promise<void> {
    for (const answer of answers) {
      const attemptData: InsertPracticeTestAttempt = {
        sessionId,
        itemId: answer.itemId,
        moduleNumber: answer.moduleNumber,
        questionNumber: answer.questionNumber,
        choice: answer.choice,
        correct: answer.correct,
        flagged: answer.flagged || false,
        startedAt: new Date(answer.startedAt),
        answeredAt: answer.answeredAt ? new Date(answer.answeredAt) : null,
        seconds: answer.seconds,
        calculatorUsed: answer.calculatorUsed || false
      };
      
      // Insert or update existing attempt
      await db
        .insert(practiceTestAttempts)
        .values(attemptData)
        .onConflictDoUpdate({
          target: [practiceTestAttempts.sessionId, practiceTestAttempts.itemId],
          set: attemptData
        });
    }
  }

  async getPracticeTestAttempts(sessionId: string): Promise<PracticeTestAttempt[]> {
    const attempts = await db
      .select()
      .from(practiceTestAttempts)
      .where(eq(practiceTestAttempts.sessionId, sessionId))
      .orderBy(asc(practiceTestAttempts.questionNumber));
    
    return attempts;
  }

  // Referral operations implementation
  async createReferral(referral: InsertReferral): Promise<Referral> {
    const [createdReferral] = await db
      .insert(referrals)
      .values(referral)
      .returning();
    
    // Automatically create mutual friendship between referrer and referred user
    if (referral.referrerId && referral.referredUserId) {
      try {
        await this.createMutualFriendship(referral.referrerId, referral.referredUserId, 'accepted');
        console.log(`✅ Auto-friendship created between ${referral.referrerId} and ${referral.referredUserId}`);
      } catch (error) {
        console.error('Failed to create auto-friendship:', error);
        // Don't fail the referral creation if friendship creation fails
      }
    }
    
    return createdReferral;
  }

  async getReferralByCode(referralCode: string): Promise<Referral | undefined> {
    // First check if this is a referral code in the referrals table
    const [referral] = await db
      .select()
      .from(referrals)
      .where(eq(referrals.referralCode, referralCode));
    
    if (referral) {
      return referral;
    }
    
    // If not found, check if this is a user's personal referral code
    // Return a mock referral object with the referrer ID
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.referralCode, referralCode));
    
    if (user) {
      // Create a placeholder referral object to indicate the referrer
      return {
        id: `user-${user.id}`,
        referrerId: user.id,
        referredUserId: '',
        referralCode,
        source: 'link',
        status: 'pending',
        productTier: null,
        referrerReward: null,
        referredReward: null,
        rewardedAt: null,
        createdAt: new Date(),
        updatedAt: new Date()
      } as Referral;
    }
    
    return undefined;
  }

  async getUserReferrals(userId: string): Promise<Referral[]> {
    return await db
      .select()
      .from(referrals)
      .where(eq(referrals.referredUserId, userId));
  }

  async getReferralsReferredByUser(referrerId: string): Promise<Referral[]> {
    return await db
      .select()
      .from(referrals)
      .where(eq(referrals.referrerId, referrerId));
  }

  async updateReferralStatus(
    referralId: string, 
    status: string, 
    rewards?: { referrerReward?: number; referredReward?: number }
  ): Promise<Referral> {
    const updateData: any = { 
      status, 
      updatedAt: new Date() 
    };
    
    if (rewards?.referrerReward !== undefined) {
      updateData.referrerReward = rewards.referrerReward.toString();
    }
    if (rewards?.referredReward !== undefined) {
      updateData.referredReward = rewards.referredReward.toString();
    }
    if (status === 'rewarded') {
      updateData.rewardedAt = new Date();
    }

    const [updatedReferral] = await db
      .update(referrals)
      .set(updateData)
      .where(eq(referrals.id, referralId))
      .returning();
    return updatedReferral;
  }

  // Get recent mistakes for review functionality
  async getRecentMistakes(userId: string, limit: number = 10): Promise<Array<Attempt & { item: Item }>> {
    const recentMistakes = await db
      .select({
        attempt: attempts,
        item: items,
      })
      .from(attempts)
      .innerJoin(items, eq(attempts.itemId, items.id))
      .where(and(
        eq(attempts.userId, userId),
        eq(attempts.correct, false)
      ))
      .orderBy(desc(attempts.startedAt))
      .limit(limit);
    
    return recentMistakes.map(row => ({
      ...row.attempt,
      item: row.item
    }));
  }

  // Get attempts for a specific daily drop
  async getDropAttempts(dropId: string, userId?: string): Promise<Attempt[]> {
    const dropItems = await db
      .select({ itemId: dailyDropItems.itemId })
      .from(dailyDropItems)
      .where(eq(dailyDropItems.dropId, dropId));
    
    const itemIds = dropItems.map(item => item.itemId);
    
    if (itemIds.length === 0) return [];
    
    const conditions = [
      eq(attempts.mode, 'daily'),
      inArray(attempts.itemId, itemIds)
    ];
    
    // Add user filter if provided
    if (userId) {
      conditions.push(eq(attempts.userId, userId));
    }
    
    const dropAttempts = await db
      .select()
      .from(attempts)
      .where(and(...conditions));
    
    return dropAttempts;
  }

  // Add XP to user level
  async addUserXP(userId: string, track: string, xpToAdd: number): Promise<void> {
    const [userLevel] = await db
      .select()
      .from(userLevels)
      .where(and(
        eq(userLevels.userId, userId),
        eq(userLevels.track, track)
      ));

    if (userLevel) {
      await db
        .update(userLevels)
        .set({ 
          xp: (userLevel.xp || 0) + xpToAdd,
          lastChangeAt: new Date()
        })
        .where(eq(userLevels.id, userLevel.id));
    }
  }
}

export const storage = new DatabaseStorage();
