import fs from 'fs/promises';
import path from 'path';

// Email sender name mapping
export const EMAIL_SENDER_NAMES = {
  'diagnostic-completion': 'The Grind Baseline Update',
  'daily-drop': 'The Grind Daily Drop Reminder',
  'daily-drop-completed': 'The Grind Daily Drop Summary',
  'daily-drop-missed': 'The Grind Daily Drop Follow-up',
  'weekly-digest': 'The Grind Weekly Digest',
  'daily-grind': 'The Grind',
  'magic-link': 'The Grind Sign-In',
  'support': 'The Grind Support',
  'unsubscribe': 'The Grind Subscriptions',
  'admin-notification': 'The Grind Admin Alert',
  'login-notification': 'The Grind Login Alert',
  'default': 'The Grind'
} as const;

export type EmailType = keyof typeof EMAIL_SENDER_NAMES;

interface DiagnosticEmailData {
  firstName: string;
  compositScore: number;
  mathScore: number;
  englishScore: number;
  strengths: string[];
  areasForGrowth: string[];
  subscriptionUrl: string;
}

interface DailyDropEmailData {
  firstName: string;
  currentStreak: number;
  focusSection: string;
  magicLink: string;
  showTrialCTA: boolean;
  upgradeUrl: string;
  supportEmail: string;
  preferencesUrl: string;
  unsubscribeUrl: string;
}

interface DailyDropCompletedEmailData {
  firstName: string;
  scoreGainToday: string;
  skillsPracticed: string;
  currentStreak: number;
  satTip: string;
  showTrialCTA: boolean;
  upgradeUrl: string;
  supportEmail: string;
  preferencesUrl: string;
  unsubscribeUrl: string;
}

interface DailyDropMissedEmailData {
  firstName: string;
  currentStreak: number;
  focusSection: string;
  magicLink: string;
  supportEmail: string;
  preferencesUrl: string;
  unsubscribeUrl: string;
}

interface WeeklyDigestEmailData {
  firstName: string;
  weeklyMessage: string;
  dropsCompleted: number;
  currentStreak: number;
  bestStreak: number;
  xpEarned: string;
  studyMinutes: number;
  scoreStart: number;
  scoreNow: number;
  scoreDelta: number;
  improvedSkills: string[];
  focusSkills: string[];
  planMonWed: string;
  planThu: string;
  planFri: string;
  satTip: string;
  showCTA: boolean;
  ctaText: string;
  ctaButton: string;
  upgradeUrl: string;
  isSATWeek: boolean;
  closingMessage: string;
  supportEmail: string;
  preferencesUrl: string;
  unsubscribeUrl: string;
}

interface PracticeTestReminderEmailData {
  firstName: string;
  practiceTestLink: string;
  supportEmail: string;
  preferencesUrl: string;
  unsubscribeUrl: string;
}

interface NewUserNotificationData {
  firstName: string;
  lastName: string;
  email: string;
  school?: string;
  username: string;
  registrationTime: string;
  registrationLocation: string;
  referralCode: string;
  referredBy?: string;
}

class EmailService {
  private async loadTemplate(templateName: string): Promise<string> {
    const templatePath = path.join(process.cwd(), 'server', 'templates', `${templateName}.html`);
    return await fs.readFile(templatePath, 'utf-8');
  }

  private replaceTemplateVariables(template: string, data: any): string {
    let result = template;
    
    // Simple variable replacement
    Object.keys(data).forEach(key => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      result = result.replace(regex, data[key]);
    });

    // Handle arrays with Handlebars-style each blocks
    result = result.replace(/{{#each (\w+)}}(.*?){{\/each}}/gs, (match, arrayName, itemTemplate) => {
      const array = data[arrayName];
      if (!Array.isArray(array)) return '';
      
      return array.map(item => {
        return itemTemplate.replace(/{{this}}/g, item);
      }).join('');
    });

    // Handle conditional blocks
    result = result.replace(/{{#if (\w+)}}(.*?){{\/if}}/gs, (match, conditionName, content) => {
      const condition = data[conditionName];
      return condition ? content : '';
    });

    return result;
  }

  private calculateScorePercentage(score: number): number {
    // Convert SAT score (400-1600) to percentage for gauge positioning
    return Math.round(((score - 400) / 1200) * 100);
  }

  private analyzeDiagnosticResults(mathScore: number, englishScore: number): {
    strengths: string[];
    areasForGrowth: string[];
  } {
    const strengths: string[] = [];
    const areasForGrowth: string[] = [];

    // Math analysis
    if (mathScore >= 600) {
      strengths.push('Math Problem Solving');
    } else if (mathScore < 500) {
      areasForGrowth.push('Math Fundamentals');
    }

    // English analysis  
    if (englishScore >= 600) {
      strengths.push('Reading & Writing');
    } else if (englishScore < 500) {
      areasForGrowth.push('Reading Comprehension');
    }

    // Add some general analysis
    if (mathScore > englishScore + 50) {
      strengths.push('Analytical Thinking');
      if (englishScore < 550) {
        areasForGrowth.push('Verbal Skills');
      }
    } else if (englishScore > mathScore + 50) {
      strengths.push('Language Arts');
      if (mathScore < 550) {
        areasForGrowth.push('Quantitative Reasoning');
      }
    }

    // Ensure we have at least one item in each category
    if (strengths.length === 0) {
      strengths.push('Test-Taking Strategy');
    }
    if (areasForGrowth.length === 0) {
      areasForGrowth.push('Time Management');
    }

    return { strengths, areasForGrowth };
  }

  async generateDiagnosticCompletionEmail(data: DiagnosticEmailData): Promise<{
    subject: string;
    html: string;
    text: string;
  }> {
    const template = await this.loadTemplate('diagnostic-completion-email');
    
    const analysis = this.analyzeDiagnosticResults(data.mathScore, data.englishScore);
    const scorePercentage = this.calculateScorePercentage(data.compositScore);

    // Generate score gauge SVG
    const { scoreGaugeGenerator } = await import('./scoreGaugeGenerator');
    const scoreGaugeSVG = await scoreGaugeGenerator.generateScoreGauge({
      score: data.compositScore
    });
    const scoreGaugeBase64 = Buffer.from(scoreGaugeSVG).toString('base64');
    const scoreGaugeDataUrl = `data:image/svg+xml;base64,${scoreGaugeBase64}`;

    const emailData = {
      ...data,
      ...analysis,
      scorePercentage,
      scoreGaugeImage: scoreGaugeDataUrl,
    };

    const html = this.replaceTemplateVariables(template, emailData);
    
    // Generate plain text version
    const text = `
Hi ${data.firstName},

Your SAT Diagnostic Results Are In!

Your Score: ${data.compositScore}

Strengths:
${analysis.strengths.map(s => `• ${s}`).join('\n')}

Areas for Growth:
${analysis.areasForGrowth.map(n => `• ${n}`).join('\n')}

What's Next:
• Daily Drops - New AI-generated questions every day
• Adaptive Practice - Adjusts difficulty to keep you challenged  
• Track Progress - Shows projected score climbing

Push past your baseline. Unlock your full prep plan today.
Sign up now and get 50% off your annual subscription.

${data.subscriptionUrl}

Lock in. Level up. Let's go.
— The Grind Team
    `.trim();

    return {
      subject: `${data.firstName}, ready to level up from ${data.compositScore}?`,
      html,
      text,
    };
  }

  async generateDailyDropEmail(data: DailyDropEmailData): Promise<{
    subject: string;
    html: string;
    text: string;
    preheader: string;
  }> {
    const template = await this.loadTemplate('daily-drop-email');
    
    const emailData = {
      ...data,
      streakPlural: data.currentStreak !== 1,
    };

    const html = this.replaceTemplateVariables(template, emailData);
    
    // Generate plain text version
    const text = `
Morning grind, ${data.firstName}.

Your Daily Drop is live. Knock it out now to stack points and push your score.

Daily Stats:
• Time Needed: 3–5 minutes
• Current Streak: ${data.currentStreak} day${data.currentStreak !== 1 ? 's' : ''}
• Focus Today: ${data.focusSection}

Do today's Daily Drop: ${data.magicLink}
(This magic link works for 8 hours)

${data.showTrialCTA ? `
On your free trial? Unlock full access with 50% off annual.
Get 50% off: ${data.upgradeUrl}
` : ''}

Short sessions add up. Show up today, keep your streak, and crush the SATs.

Need help? Contact us at ${data.supportEmail}
Manage preferences: ${data.preferencesUrl}
Unsubscribe: ${data.unsubscribeUrl}
    `.trim();

    return {
      subject: `${data.firstName}, your Daily Drop is ready. Let's crush the SATs.`,
      html,
      text,
      preheader: "Your questions are ready. Log in with your magic link and keep your streak alive.",
    };
  }

  private getSATTipOfTheDay(): string {
    const tips = [
      "On the SAT, if a question feels too hard, skip it and return later. Easy wins add up.",
      "Read the first and last sentence of each passage first to get the main idea quickly.",
      "For math questions, estimate your answer before calculating to catch careless mistakes.",
      "Circle key words in reading questions like 'mainly', 'suggests', and 'according to'.",
      "When stuck on multiple choice, eliminate obviously wrong answers first.",
      "Time management is key: spend about 1 minute per question on average.",
      "On grammar questions, trust your ear but verify with grammar rules.",
      "For data analysis questions, pay attention to units and scales on graphs.",
      "Practice bubble-filling speed to save precious seconds on test day.",
      "Read all answer choices before selecting - sometimes a better option comes later."
    ];
    
    const today = new Date();
    const dayOfYear = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24));
    return tips[dayOfYear % tips.length];
  }

  private getSATTipOfTheWeek(): string {
    const weeklyTips = [
      "On Reading, trust the passage — the answer must always be directly supported by the text.",
      "For Math, work backwards from answer choices when you're stuck on word problems.",
      "Grammar tip: Read sentences aloud in your head to catch errors your eye might miss.",
      "Data Analysis: Always check the scale and units on graphs before answering.",
      "Reading strategy: Identify the main idea in the first paragraph, then skim for details.",
      "Math shortcuts: Learn to recognize common right triangles (3-4-5, 5-12-13).",
      "Writing tip: When in doubt between two options, choose the more concise one.",
      "Time management: Spend no more than 1.5 minutes per reading question.",
      "Math mindset: If a problem seems too complex, look for a simpler approach.",
      "Final week: Focus on your strengths and avoid learning new concepts."
    ];
    
    const today = new Date();
    const weekOfYear = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
    return weeklyTips[weekOfYear % weeklyTips.length];
  }

  async generateDailyDropCompletedEmail(data: DailyDropCompletedEmailData): Promise<{
    subject: string;
    html: string;
    text: string;
    preheader: string;
  }> {
    const template = await this.loadTemplate('daily-drop-completed-email');
    
    const emailData = {
      ...data,
      streakPlural: data.currentStreak !== 1,
      satTip: data.satTip || this.getSATTipOfTheDay(),
    };

    const html = this.replaceTemplateVariables(template, emailData);
    
    // Generate plain text version
    const text = `
Evening grind, ${data.firstName}.

You locked in your Daily Drop today. That's another step toward a higher score.

Today's Progress:
• Score Impact: ${data.scoreGainToday}
• Skills Practiced: ${data.skillsPracticed}
• Current Streak: ${data.currentStreak} day${data.currentStreak !== 1 ? 's' : ''}

SAT Tip of the Day: ${emailData.satTip}

${data.showTrialCTA ? `
Don't stop now — unlock full access with 50% off annual.
Get 50% off: ${data.upgradeUrl}
` : ''}

Tomorrow's Daily Drop will be waiting at 7 AM. Keep the streak alive.

Need help? Contact us at ${data.supportEmail}
Manage preferences: ${data.preferencesUrl}
Unsubscribe: ${data.unsubscribeUrl}
    `.trim();

    return {
      subject: `${data.firstName}, solid work today. Keep crushing the SATs.`,
      html,
      text,
      preheader: "You finished your Daily Drop. Here's what you gained, plus a tip for tomorrow.",
    };
  }

  async generateDailyDropMissedEmail(data: DailyDropMissedEmailData): Promise<{
    subject: string;
    html: string;
    text: string;
    preheader: string;
  }> {
    const template = await this.loadTemplate('daily-drop-missed-email');
    
    const emailData = {
      ...data,
      streakPlural: data.currentStreak !== 1,
    };

    const html = this.replaceTemplateVariables(template, emailData);
    
    // Generate plain text version
    const text = `
Evening grind, ${data.firstName}.

Your Daily Drop expires soon. Don't break your streak.

Time Running Out:
• Time Required: 3–5 minutes
• Streak at Risk: ${data.currentStreak} day${data.currentStreak !== 1 ? 's' : ''}
• Focus Area: ${data.focusSection}

Do today's Daily Drop now: ${data.magicLink}
(Your magic link works for 8 hours)

Keep stacking XP and momentum. Every drop is a step toward dominating the SATs.

Need help? Contact us at ${data.supportEmail}
Manage preferences: ${data.preferencesUrl}
Unsubscribe: ${data.unsubscribeUrl}
    `.trim();

    return {
      subject: `${data.firstName}, your Daily Drop is almost over. Log in now.`,
      html,
      text,
      preheader: "Keep your streak alive. Earn XP and crush your SATs before the day ends.",
    };
  }

  async generateWeeklyDigestEmail(data: WeeklyDigestEmailData): Promise<{
    subject: string;
    html: string;
    text: string;
    preheader: string;
  }> {
    const template = await this.loadTemplate('weekly-digest-email');
    
    const emailData = {
      ...data,
      streakPlural: data.currentStreak !== 1,
      satTip: data.satTip || this.getSATTipOfTheWeek(),
    };

    const html = this.replaceTemplateVariables(template, emailData);
    
    // Generate plain text version
    const text = `
Weekly grind check-in, ${data.firstName}.

${data.weeklyMessage}

This Week's Progress:
• Drops Completed: ${data.dropsCompleted} of 7
• Current Streak: ${data.currentStreak} day${data.currentStreak !== 1 ? 's' : ''}
• XP Earned: ${data.xpEarned}
• Study Time: ${data.studyMinutes} minutes
• Score Trend: ${data.scoreStart} → ${data.scoreNow} (+${data.scoreDelta})

Skills Improved:
${data.improvedSkills.map(skill => `• ${skill}`).join('\n')}

Needs Focus:
${data.focusSkills.map(skill => `• ${skill}`).join('\n')}

${data.isSATWeek ? 'Final Week Game Plan:' : 'Next Week Plan:'}
${data.isSATWeek ? `
• Mon-Tue: Light review of strongest areas
• Wed-Thu: Practice timing with full sections
• Fri: Rest day - no heavy studying
• Sat: CRUSH THE SAT! 🚀
` : `
• Mon-Wed: ${data.planMonWed}
• Thu: ${data.planThu}
• Fri: ${data.planFri}

Daily Drops arrive at 7 AM. Aim for 5 of 7 days.
`}

SAT Tip of the Week: ${emailData.satTip}

${data.showCTA ? `
${data.ctaText}
${data.ctaButton}: ${data.upgradeUrl}
` : ''}

${data.closingMessage}

Need help? Contact us at ${data.supportEmail}
Manage preferences: ${data.preferencesUrl}
Unsubscribe: ${data.unsubscribeUrl}
    `.trim();

    const subject = data.isSATWeek ? 
      `${data.firstName}, one week to SAT. Here's your game plan.` :
      `${data.firstName}, your week on The Grind`;

    return {
      subject,
      html,
      text,
      preheader: "See your wins, score trend, and the plan for next week.",
    };
  }

  async generatePracticeTestReminderEmail(data: PracticeTestReminderEmailData): Promise<{
    subject: string;
    html: string;
    text: string;
    preheader: string;
  }> {
    const template = await this.loadTemplate('practice-test-reminder-email');
    
    const html = this.replaceTemplateVariables(template, data);
    
    // Generate plain text version
    const text = `
Checkpoint time, ${data.firstName}.

You've been building skills with your Daily Drops. Now it's time to see how it all comes together.

Why This Matters:
• Daily Drops sharpen your focus and strengthen areas for growth.
• Diagnostics showed us where you started.
• But nothing replaces the feel of a full SAT test — pacing, endurance, and focus over the full exam window.

Action Required:
In the next couple of days, sign in and take your full-length SAT practice test.

It's the best way to get comfortable with test-day conditions and see where your score stands today.

Take Full Practice Test: ${data.practiceTestLink}
(Your link works for 8 hours)

You've got the skills. Now it's about building test-day confidence. Take your practice SAT and get one step closer to your goal score.

Need help? Contact us at ${data.supportEmail}
Manage preferences: ${data.preferencesUrl}
Unsubscribe: ${data.unsubscribeUrl}
    `.trim();

    return {
      subject: `${data.firstName}, it's time for a full SAT practice test.`,
      html,
      text,
      preheader: "Daily Drops build skills. Full tests build stamina. Let's get you game-day ready.",
    };
  }

  async generateNewUserNotificationEmail(data: NewUserNotificationData): Promise<{
    subject: string;
    html: string;
    text: string;
    preheader: string;
  }> {
    const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>New User Created</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #2E6BFF; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
        .user-info { background: white; padding: 20px; border-radius: 6px; margin: 20px 0; }
        .label { font-weight: bold; color: #333; margin-top: 15px; }
        .value { color: #666; margin-top: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎯 New User Created</h1>
            <p>The Grind Admin Alert</p>
        </div>
        <div class="content">
            <p>A new user has just signed up for The Grind!</p>
            
            <div class="user-info">
                <div class="label">Name:</div>
                <div class="value">${data.firstName} ${data.lastName}</div>
                
                <div class="label">Email:</div>
                <div class="value">${data.email}</div>
                
                <div class="label">Username:</div>
                <div class="value">${data.username}</div>
                
                ${data.school ? `
                <div class="label">School:</div>
                <div class="value">${data.school}</div>
                ` : ''}
                
                <div class="label">Registration Time:</div>
                <div class="value">${data.registrationTime}</div>
                
                <div class="label">Location:</div>
                <div class="value">${data.registrationLocation}</div>
                
                <div class="label">Referral Code:</div>
                <div class="value">${data.referralCode}</div>
                
                ${data.referredBy ? `
                <div class="label">Referred By:</div>
                <div class="value">${data.referredBy}</div>
                ` : ''}
            </div>
            
            <p style="margin-top: 30px; color: #666; font-size: 14px;">
                This is an automated notification from The Grind user registration system.
            </p>
        </div>
    </div>
</body>
</html>
    `.trim();
    
    const text = `
New User Created - The Grind

Name: ${data.firstName} ${data.lastName}
Email: ${data.email}
Username: ${data.username}
${data.school ? `School: ${data.school}` : ''}
Registration Time: ${data.registrationTime}
Location: ${data.registrationLocation}
Referral Code: ${data.referralCode}
${data.referredBy ? `Referred By: ${data.referredBy}` : ''}

This is an automated notification from The Grind user registration system.
    `.trim();

    return {
      subject: "New User Created",
      html,
      text,
      preheader: `${data.firstName} ${data.lastName} just signed up`,
    };
  }
}

export const emailService = new EmailService();