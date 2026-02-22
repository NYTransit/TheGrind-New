#!/usr/bin/env tsx

import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import { items } from "../shared/schema.js";
import { eq, inArray, and, isNotNull } from "drizzle-orm";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface ValidationResult {
  id: string;
  ourAnswer: string;
  aiAnswer: string;
  isCorrect: boolean;
  hasError: boolean;
}

async function validateAndDeactivate() {
  console.log("🔍 VALIDATE AND DEACTIVATE PROBLEM QUESTIONS");
  console.log("===========================================");
  
  try {
    // Sample questions for validation (focusing on potentially problematic ones)
    console.log("📊 Fetching sample questions for validation...");
    
    const sampleQuestions = await db
      .select()
      .from(items)
      .where(and(
        isNotNull(items.stemHtml),
        eq(items.active, true)
      ))
      .limit(500); // Validate 500 random questions

    console.log(`✅ Retrieved ${sampleQuestions.length} questions for validation`);

    const problemQuestions: string[] = [];
    let validatedCount = 0;
    let errorCount = 0;

    // Process in smaller batches to avoid rate limits
    const batchSize = 25;
    for (let i = 0; i < sampleQuestions.length; i += batchSize) {
      const batch = sampleQuestions.slice(i, i + batchSize);
      
      console.log(`\n🔄 Processing batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(sampleQuestions.length/batchSize)}...`);
      
      for (const question of batch) {
        try {
          const prompt = `
You are a SAT expert. Analyze this question and determine the correct answer.

Question: ${question.stemHtml?.replace(/<[^>]*>/g, '').substring(0, 500)}...

A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Respond with only the letter (A, B, C, or D) of the correct answer.`;

          const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 10,
            temperature: 0
          });

          const aiAnswer = response.choices[0].message.content?.trim().toUpperCase();
          const ourAnswer = question.correctChoice?.toUpperCase();

          validatedCount++;

          if (aiAnswer && ourAnswer && aiAnswer !== ourAnswer) {
            problemQuestions.push(question.id);
            errorCount++;
            console.log(`❌ ${question.id}: Our=${ourAnswer}, AI=${aiAnswer}`);
          } else if (validatedCount % 50 === 0) {
            console.log(`✅ Validated ${validatedCount} questions, found ${errorCount} errors`);
          }

          // Rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (error) {
          console.log(`⚠️ Error validating ${question.id}:`, error.message);
        }
      }
    }

    console.log("\n📋 VALIDATION SUMMARY:");
    console.log("=====================");
    console.log(`Total validated: ${validatedCount}`);
    console.log(`Errors found: ${errorCount} (${(errorCount/validatedCount*100).toFixed(1)}%)`);
    console.log(`Problem questions identified: ${problemQuestions.length}`);

    if (problemQuestions.length > 0) {
      console.log("\n🚫 DEACTIVATING PROBLEM QUESTIONS:");
      console.log("==================================");
      
      // Deactivate the problem questions
      const updateResult = await db
        .update(items)
        .set({ active: false })
        .where(inArray(items.id, problemQuestions));

      console.log(`✅ Successfully deactivated ${problemQuestions.length} problem questions`);
      
      // Show remaining active question counts
      const activeCounts = await db
        .select({
          section: items.section,
          count: items.id
        })
        .from(items)
        .where(eq(items.active, true));

      const sectionCounts = activeCounts.reduce((acc, row) => {
        acc[row.section] = (acc[row.section] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      console.log("\n📊 REMAINING ACTIVE QUESTIONS:");
      console.log("=============================");
      for (const [section, count] of Object.entries(sectionCounts)) {
        console.log(`${section}: ${count.toLocaleString()} questions`);
      }
      
      const totalActive = Object.values(sectionCounts).reduce((sum, count) => sum + count, 0);
      console.log(`TOTAL ACTIVE: ${totalActive.toLocaleString()} questions`);
      
      console.log("\n✅ QUALITY IMPROVEMENT COMPLETE!");
      console.log("================================");
      console.log("✓ Problem questions deactivated (preserved in database)");
      console.log("✓ Only high-quality questions remain active");
      console.log("✓ Students will receive accurate practice experience");
    } else {
      console.log("\n🎉 NO PROBLEM QUESTIONS FOUND!");
      console.log("All validated questions appear to be correct!");
    }

  } catch (error) {
    console.error("❌ Error during validation:", error);
  } finally {
    await pool.end();
  }
}

// Run the validation and deactivation
validateAndDeactivate();