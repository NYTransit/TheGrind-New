import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import fs from 'fs';
import path from 'path';
import archiver from 'archiver';

// Configure WebSocket for Neon
neonConfig.webSocketConstructor = ws;

// Database connection
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

interface EnglishQuestion {
  id: string;
  bank: string;
  section: string;
  domain: string;
  subskill: string | null;
  level_tag: number;
  level_confidence: number | null;
  stem_html: string;
  stem_tex: string | null;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  correct_choice: string;
  explanation_html: string | null;
  worked_solution_tex: string | null;
  expected_seconds: number | null;
  calculator_allowed: boolean | null;
  seed_hash: string | null;
  source: string | null;
  version: number | null;
  active: boolean | null;
  passage_html: string | null;
  difficulty: number | null;
  sat_score: number | null;
  purpose: string[] | null;
  source_bank_audit: string | null;
}

interface ExportSummary {
  total_questions: number;
  domains: Record<string, number>;
  difficulty_distribution: Record<string, number>;
  sat_score_distribution: Record<string, number>;
  sources: Record<string, number>;
  with_passages: number;
  without_passages: number;
  export_timestamp: string;
}

async function exportEnglishQuestions() {
  console.log('🚀 Starting English questions export...');
  
  try {
    // Create export directory
    const exportDir = path.join(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    // Query all English questions
    console.log('📊 Querying English questions from database...');
    const query = `
      SELECT 
        id, bank, section, domain, subskill, level_tag, level_confidence,
        stem_html, stem_tex, choice_a, choice_b, choice_c, choice_d, correct_choice,
        explanation_html, worked_solution_tex, expected_seconds, calculator_allowed,
        seed_hash, source, version, active, passage_html, difficulty, sat_score,
        purpose, source_bank_audit
      FROM items 
      WHERE section = 'english' 
      ORDER BY domain, sat_score, id
    `;
    
    const result = await pool.query(query);
    const questions: EnglishQuestion[] = result.rows;
    
    console.log(`✅ Found ${questions.length} English questions`);

    // Generate summary statistics
    const summary: ExportSummary = {
      total_questions: questions.length,
      domains: {},
      difficulty_distribution: {},
      sat_score_distribution: {},
      sources: {},
      with_passages: 0,
      without_passages: 0,
      export_timestamp: new Date().toISOString()
    };

    // Calculate statistics
    questions.forEach(q => {
      // Domain distribution
      summary.domains[q.domain] = (summary.domains[q.domain] || 0) + 1;
      
      // Difficulty distribution
      if (q.difficulty) {
        summary.difficulty_distribution[q.difficulty.toString()] = 
          (summary.difficulty_distribution[q.difficulty.toString()] || 0) + 1;
      }
      
      // SAT score distribution
      if (q.sat_score) {
        summary.sat_score_distribution[q.sat_score.toString()] = 
          (summary.sat_score_distribution[q.sat_score.toString()] || 0) + 1;
      }
      
      // Source distribution
      if (q.source) {
        summary.sources[q.source] = (summary.sources[q.source] || 0) + 1;
      }
      
      // Passage statistics
      if (q.passage_html && q.passage_html.trim()) {
        summary.with_passages++;
      } else {
        summary.without_passages++;
      }
    });

    // Export to JSON
    console.log('💾 Exporting to JSON format...');
    const jsonPath = path.join(exportDir, 'english_questions_complete.json');
    fs.writeFileSync(jsonPath, JSON.stringify(questions, null, 2));

    // Export to CSV
    console.log('💾 Exporting to CSV format...');
    const csvPath = path.join(exportDir, 'english_questions_complete.csv');
    const csvHeader = [
      'id', 'bank', 'section', 'domain', 'subskill', 'level_tag', 'level_confidence',
      'stem_html', 'stem_tex', 'choice_a', 'choice_b', 'choice_c', 'choice_d', 
      'correct_choice', 'explanation_html', 'worked_solution_tex', 'expected_seconds',
      'calculator_allowed', 'seed_hash', 'source', 'version', 'active', 'passage_html',
      'difficulty', 'sat_score', 'purpose', 'source_bank_audit'
    ].join(',');

    const csvRows = questions.map(q => [
      q.id,
      q.bank,
      q.section,
      q.domain,
      q.subskill || '',
      q.level_tag,
      q.level_confidence || '',
      `"${(q.stem_html || '').replace(/"/g, '""')}"`,
      `"${(q.stem_tex || '').replace(/"/g, '""')}"`,
      `"${(q.choice_a || '').replace(/"/g, '""')}"`,
      `"${(q.choice_b || '').replace(/"/g, '""')}"`,
      `"${(q.choice_c || '').replace(/"/g, '""')}"`,
      `"${(q.choice_d || '').replace(/"/g, '""')}"`,
      q.correct_choice,
      `"${(q.explanation_html || '').replace(/"/g, '""')}"`,
      `"${(q.worked_solution_tex || '').replace(/"/g, '""')}"`,
      q.expected_seconds || '',
      q.calculator_allowed || '',
      q.seed_hash || '',
      q.source || '',
      q.version || '',
      q.active || '',
      `"${(q.passage_html || '').replace(/"/g, '""')}"`,
      q.difficulty || '',
      q.sat_score || '',
      q.purpose ? `"${q.purpose.join(';')}"` : '',
      q.source_bank_audit || ''
    ].join(','));

    fs.writeFileSync(csvPath, [csvHeader, ...csvRows].join('\n'));

    // Export summary
    console.log('📋 Generating export summary...');
    const summaryPath = path.join(exportDir, 'export_summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

    // Export domain-specific files
    console.log('📁 Creating domain-specific exports...');
    const domainDir = path.join(exportDir, 'by_domain');
    if (!fs.existsSync(domainDir)) {
      fs.mkdirSync(domainDir, { recursive: true });
    }

    Object.keys(summary.domains).forEach(domain => {
      const domainQuestions = questions.filter(q => q.domain === domain);
      const domainFileName = domain.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
      
      // JSON export for domain
      fs.writeFileSync(
        path.join(domainDir, `${domainFileName}.json`),
        JSON.stringify(domainQuestions, null, 2)
      );
      
      // CSV export for domain
      const domainCsvRows = domainQuestions.map(q => [
        q.id,
        q.bank,
        q.section,
        q.domain,
        q.subskill || '',
        q.level_tag,
        q.level_confidence || '',
        `"${(q.stem_html || '').replace(/"/g, '""')}"`,
        `"${(q.stem_tex || '').replace(/"/g, '""')}"`,
        `"${(q.choice_a || '').replace(/"/g, '""')}"`,
        `"${(q.choice_b || '').replace(/"/g, '""')}"`,
        `"${(q.choice_c || '').replace(/"/g, '""')}"`,
        `"${(q.choice_d || '').replace(/"/g, '""')}"`,
        q.correct_choice,
        `"${(q.explanation_html || '').replace(/"/g, '""')}"`,
        `"${(q.worked_solution_tex || '').replace(/"/g, '""')}"`,
        q.expected_seconds || '',
        q.calculator_allowed || '',
        q.seed_hash || '',
        q.source || '',
        q.version || '',
        q.active || '',
        `"${(q.passage_html || '').replace(/"/g, '""')}"`,
        q.difficulty || '',
        q.sat_score || '',
        q.purpose ? `"${q.purpose.join(';')}"` : '',
        q.source_bank_audit || ''
      ].join(','));

      fs.writeFileSync(
        path.join(domainDir, `${domainFileName}.csv`),
        [csvHeader, ...domainCsvRows].join('\n')
      );
    });

    // Create zip file
    console.log('📦 Creating zip package...');
    const zipPath = path.join(process.cwd(), 'english_questions_export.zip');
    const output = fs.createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    return new Promise<void>((resolve, reject) => {
      output.on('close', () => {
        console.log(`✅ Export complete! ${archive.pointer()} bytes written to ${zipPath}`);
        console.log('\n📊 Export Summary:');
        console.log(`   Total Questions: ${summary.total_questions}`);
        console.log(`   Domains: ${Object.keys(summary.domains).length}`);
        console.log(`   Questions with Passages: ${summary.with_passages}`);
        console.log(`   Questions without Passages: ${summary.without_passages}`);
        console.log(`   SAT Score Range: ${Math.min(...Object.keys(summary.sat_score_distribution).map(Number))} - ${Math.max(...Object.keys(summary.sat_score_distribution).map(Number))}`);
        console.log('\n📁 Files exported:');
        console.log('   - english_questions_complete.json (Full dataset)');
        console.log('   - english_questions_complete.csv (Full dataset)');
        console.log('   - export_summary.json (Statistics)');
        console.log('   - by_domain/ (Domain-specific files)');
        console.log(`\n📦 All files packaged in: ${zipPath}`);
        resolve();
      });

      archive.on('error', (err) => {
        reject(err);
      });

      archive.pipe(output);

      // Add files to zip
      archive.directory(exportDir, false);
      archive.finalize();
    });

  } catch (error) {
    console.error('❌ Export failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run export if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  exportEnglishQuestions()
    .then(() => {
      console.log('🎉 Export completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Export failed:', error);
      process.exit(1);
    });
}

export { exportEnglishQuestions };