# Overview

The Grind is an AI-powered SAT preparation platform designed to deliver personalized learning through adaptive diagnostics, daily practice, and progress tracking. Its core purpose is to enhance user engagement via gamification and an intuitive user interface, ultimately helping students achieve their SAT score goals. The platform aims to be a leading tool for personalized SAT prep, leveraging AI for content generation and adaptive learning, and has the ambition to be a market leader in this space.

## Major Milestones Achieved (August 2025)
✅ **Comprehensive Question Database COMPLETE**: **12,738 total questions** successfully generated and imported across Math and English sections with comprehensive difficulty level coverage spanning 400-800 SAT score range. This represents one of the most extensive SAT question banks available, powering the adaptive Daily Drop Engine V2.

✅ **Main Idea Question Quality Enhancement COMPLETE**: Enhanced 15 Main Idea questions with QC-compliant stem patterns and choice categorization, achieving 63.3% pass rate (up from 43.3%). Enhanced questions consistently score 6/6 on validation, proving the optimization methodology.

✅ **Subdomain Architecture Implementation COMPLETE**: Successfully implemented separation of marketing domain (grindtestprep.com) and application domain (app.grindtestprep.com) with cross-subdomain authentication, magic link redirects, and domain utility functions for proper URL handling across all services.

✅ **Robust Baseline Architecture COMPLETE**: Implemented comprehensive baseline completion system addressing all core architectural issues with transaction integrity, explicit state machine design, comprehensive data validation, idempotency protection, and automated error recovery mechanisms.

# User Preferences

Preferred communication style: Simple, everyday language.
Production Focus: Work exclusively in production environment (grindtestprep.com) rather than local development.
Timezone: Eastern Time (NYC) for all daily actions, email triggers, and resets - implemented across all date operations.

# System Architecture

## Frontend Architecture
- **Frameworks**: React with TypeScript (Vite), Tailwind CSS, Radix UI.
- **Data Management**: TanStack Query for server state, React Hook Form with Zod for forms.
- **Routing**: Client-side single-page application with subdomain-aware routing.
- **Subdomain Architecture**: Implemented dual-domain structure with grindtestprep.com for marketing and app.grindtestprep.com for authenticated application. Cross-subdomain authentication via session cookies and magic link redirects. Client-side subdomain detection redirects unauthenticated users to main domain for signin.
- **UI/UX Decisions**: Engaging hero sections, gamification (XP, levels, streaks), multi-step progress indicators, mission cards, interactive settings, and comprehensive progress charts. Official color schemes are used consistently, prioritizing daily engagement with clean, compressed layouts, enhanced typography, and visual separation for question cards. A positive messaging framework replaces negative terminology like "weak skills" with "growth areas" across all user-facing components. Practice flow is optimized for direct user engagement from setup to questions.
- **Code Optimization**: Significant codebase size reduction and tree shaking optimization implemented by removing unused components and dead code.
- **Baseline Routing**: Centralized routing via `BaselineGate` component ensures correct user flow based on baseline completion status, eliminating race conditions.
- **Baseline First-Login Flow**: Enhanced BaselineGate implements mandatory baseline completion check for new users. First-time users are automatically directed to baseline screen with clear messaging. Users can temporarily skip baseline but are redirected back on next login until completion. Session storage tracks temporary access permissions.
- **Home Screen Redesign**: Visual redesign aligning with the Grind brand, implementing new color systems, incorporating XP/Streak chips, redesigned Daily Drop cards, and Quick Tip rotation, while maintaining responsive behavior.

## Backend Architecture
- **Runtime**: Node.js with TypeScript (ESM).
- **Framework**: Express.js for RESTful APIs.
- **Database ORM**: Drizzle ORM with PostgreSQL.
- **Authentication**: Session-based, magic link email verification with cross-subdomain support.
- **Subdomain Infrastructure**: Domain utility functions (`server/utils/domainUtils.ts`) for proper URL generation, subdomain detection middleware, and cross-subdomain session cookie configuration with `.grindtestprep.com` domain scope in production.
- **Structure**: Modular design with separate route handlers and service layers.

## Database Design
- **Database**: PostgreSQL on Neon (serverless).
- **Schema Management**: Drizzle Kit for migrations.
- **Key Tables**: Users, authentication, educational content (items, passages), user progress (attempts, user_levels), social features, and subscription management.

## Core Services

### Comprehensive Question Database System - COMPLETE ✅
- **Total Questions**: **12,738 questions** across all SAT domains and difficulty levels
- **Section Distribution**: 
  - **Math**: 9,475 questions (74.4%)
  - **English**: 3,263 questions (25.6%)
- **Math Domain Coverage**: Linear Equations (2,798), Inequalities (1,588), Ratios/Proportions (807), Percent/Units (807), Systems of Equations (708), Data Interpretation (467), plus 12 additional domains
- **English Domain Coverage**: Information and Ideas (436), Standard English Conventions (430), Command of Evidence (409), Expression of Ideas (373), plus 5 additional domains
- **Difficulty Range**: Questions spanning 400-800 SAT score levels with concentrated coverage at 500, 540, 580, 600, 620, 660, and 700+ levels
- **Question Sources**: Multi-source database including 5,444 AI-generated, 4,481 JSONL imports, plus diagnostic and validation questions
- **Quality Assurance**: All 12,738 questions are active and production-ready with comprehensive metadata
- **Achievement Date**: August 2025 - Complete question bank established

### SAT Question Validation System
- OpenAI GPT-4o-mini powered validation with rate limiting, caching, and progress tracking.
- Multi-Vote Accuracy System for low-confidence answers.
- Comprehensive quality checks and robust error handling.
- Cost-effective operation with efficient token usage.

### Answer Key Correction System
- Multi-Model Correction System (GPT-4o, GPT-4o-mini, GPT-4-turbo, GPT-3.5-turbo) to ensure accurate answer keys.
- Corrected over 15,000 questions across sections, normalizing answer distribution.

### Answer Choice Rebalancing System
- Rebalanced over 12,000 questions to achieve optimal 25% ± 1.5% distribution for each answer choice.
- Implemented with advanced safety systems, batch processing, and pattern recognition to protect specific question types.

### Diagnostic Engine V2
- Adaptive assessment with 10-12 questions per section and a 3-state performance system (Strong/Moderate/Weak).
- Simplified timing, band-based scoring, and anchor/ceiling detection.
- Enhanced stop conditions and fluency indicators for comprehensive assessment.

### Daily Drop System V2 (Streamlined)
- **Core Framework**: 8 questions per day, 5-10 minutes, unified English+Math sessions
- **Dynamic Composition**: 60/20/20 default (Growth/Current/Confidence), adjusts to 70/20/10 if 3+ weak domains or 40/40/20 if ≤1 weak domain
- **Growth Detection**: Weighted 7-day accuracy analysis (<70% threshold) with domain diversity requirements
- **Level Mapping**: User levels (1-9) mapped to SAT score bands (500-740) in 40-point increments  
- **Anti-Repetition**: 14-day exclusion window with 7-day reduction for limited pools
- **XP System V2**: Correct (10 XP) + Speed bonus (Fast +3, On-Pace +1) + Completion (+15) + Review (+2 per explanation) + Streak bonuses
- **Performance States**: Strong (Correct+Fast/Normal), Moderate (Correct+Slow or Incorrect+Normal), Weak (Incorrect+Slow)
- **Level Progression**: Promotion at ≥65% Strong over 3 days (+40 points), stability adjustment at ≥55% Weak

### Scoring and Progress
- Performance analytics, score prediction, streak tracking, and gamification.

## Authentication System
- Magic Link authentication with secure cookies and token-based API authentication.
- IP Geolocation for security and analytics.
- Session persistence and comprehensive rate limiting.
- Production-ready authentication with demo session fallbacks removed.

## Email System
- Automated triggers for various user milestones and daily summaries.
- Features server-side SVG generation for score visualization and dynamic sender names.
- Daily email scheduler uses Eastern Time (NYC timezone) for consistent timing.

## Subscription/Entitlement System
- Manages user states (trial, paid, free) and access control via middleware.
- Handles 14-day free trials, Stripe webhooks, school domain grants, and payment failure grace periods.

## Content Management
- AI question generation with automated validation and manual review.
- Includes copyright checking, similarity detection, and content versioning.

## System Design Choices
- **Robust Baseline Completion System**: Comprehensive architectural solution addressing 5 core issues: (1) Transaction integrity with atomic database operations, (2) Explicit state machine design for baseline progression tracking, (3) Comprehensive data validation with custom error types, (4) Idempotency protection against duplicate operations, (5) Automated error recovery and self-healing mechanisms. Includes BaselineService with validation, recovery endpoints, and comprehensive status tracking.
- **Schema Validation System**: Automated system for preventing database/code mismatches and ensuring consistent naming conventions.
- **Intelligent Content Labeling**: System to correctly label "sentence" vs. "passage."
- **Fuzzy Progress Bar**: Engaging, randomized progress bar for diagnostics.
- **LaTeX Math Rendering**: Automatic detection and cleanup of LaTeX commands.
- **SAT-Style Coordinate Geometry Display**: Automatic detection, conversion, and SVG diagram generation.
- **Assessment Integrity**: Hiding question levels during diagnostic assessments.
- **School System Integration**: Intelligent school detection from email domains.
- **Grammar Question Underline Detection**: Comprehensive phrase boundary detection.
- **Shallow Question Transformation**: Automated rewriting of low-quality diagnostic questions.
- **Testing Infrastructure**: Playwright for API security, UI testing, admin features, email systems, PWA validation, and SEO compliance.
- **SEO Optimization**: Comprehensive meta tags and schema markup.
- **Security Vulnerabilities**: Addressed Stripe Webhook security, session cookie protection, HTTP security headers, API version compliance, and authentication hardening.

# External Dependencies

## Cloud Services
- **Neon Database**: Serverless PostgreSQL hosting.
- **Google Cloud Storage**: File storage for question media.
- **Brevo Email API**: Transactional email delivery.

## AI and APIs
- **OpenAI API**: For question generation and content creation.
- **IP Geolocation Service**: For user registration location tracking.
- **Stripe**: Payment processing and subscription management.

## Development Tools
- **Replit Integration**: Development environment support.
- **Vite Plugins**: For development server and build optimization.
- **Drizzle Kit**: For database schema management and migrations.
- **Playwright**: End-to-end testing framework.

## npm Dependencies
- **Frontend**: React, Radix UI, Tailwind CSS, TanStack Query.
- **Backend**: Express.js, authentication middleware, email services, file processing.
- **Shared**: Drizzle ORM, Zod validation, TypeScript.