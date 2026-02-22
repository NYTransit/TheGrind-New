#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Analyze dead code and unused components for tree shaking optimization
console.log('🔍 Analyzing dead code for tree shaking optimization...\n');

// Check which UI components are actually imported and used
const uiComponentsDir = 'client/src/components/ui';
const srcFiles = execSync('find client/src -name "*.tsx" -o -name "*.ts"', { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

// Get all UI component files
const uiComponents = fs.readdirSync(uiComponentsDir)
  .filter(file => file.endsWith('.tsx') || file.endsWith('.ts'))
  .map(file => path.parse(file).name);

console.log(`📊 Found ${uiComponents.length} UI components`);
console.log(`📊 Scanning ${srcFiles.length} source files...\n`);

// Analyze which components are actually imported
const unusedComponents = [];
const usedComponents = [];

for (const component of uiComponents) {
  const searchPattern = new RegExp(`from.*["']@/components/ui/${component}["']|from.*["']./${component}["']`);
  
  let isUsed = false;
  for (const file of srcFiles) {
    if (file.includes(`/ui/${component}.`)) continue; // Skip the component file itself
    
    try {
      const content = fs.readFileSync(file, 'utf8');
      if (searchPattern.test(content)) {
        isUsed = true;
        break;
      }
    } catch (error) {
      // Skip files that can't be read
    }
  }
  
  if (isUsed) {
    usedComponents.push(component);
  } else {
    unusedComponents.push(component);
  }
}

console.log(`✅ Used components (${usedComponents.length}):`);
usedComponents.forEach(comp => console.log(`  - ${comp}`));

console.log(`\n🗑️  Unused components (${unusedComponents.length}):`);
unusedComponents.forEach(comp => console.log(`  - ${comp}`));

// Analyze large dependencies that could be optimized
console.log('\n📦 Analyzing import patterns for tree shaking...');

const heavyImports = [];
const optimizableImports = [];

for (const file of srcFiles) {
  try {
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Check for heavy imports that could be optimized
      if (line.includes('import *') && !line.includes('React')) {
        heavyImports.push({
          file: file.replace('client/src/', ''),
          line: i + 1,
          import: line
        });
      }
      
      // Check for Radix UI imports that could be optimized
      if (line.includes('@radix-ui/') && line.includes('import {')) {
        const components = line.match(/import\s*{\s*([^}]+)\s*}/)?.[1]
          ?.split(',')
          ?.map(c => c.trim())
          ?.filter(c => c.length > 0) || [];
        
        if (components.length > 5) {
          optimizableImports.push({
            file: file.replace('client/src/', ''),
            line: i + 1,
            count: components.length,
            import: line
          });
        }
      }
    }
  } catch (error) {
    // Skip files that can't be read
  }
}

if (heavyImports.length > 0) {
  console.log('\n⚠️  Heavy imports found (consider specific imports):');
  heavyImports.forEach(item => {
    console.log(`  ${item.file}:${item.line} - ${item.import}`);
  });
}

if (optimizableImports.length > 0) {
  console.log('\n💡 Large imports that could be split:');
  optimizableImports.forEach(item => {
    console.log(`  ${item.file}:${item.line} - ${item.count} components imported`);
  });
}

// Calculate potential savings
const potentialSavings = unusedComponents.length;
const totalComponents = uiComponents.length;
const utilizationRate = Math.round((usedComponents.length / totalComponents) * 100);

console.log('\n📈 Tree Shaking Analysis Summary:');
console.log(`  Component utilization: ${utilizationRate}%`);
console.log(`  Potential components to remove: ${potentialSavings}`);
console.log(`  Heavy imports to optimize: ${heavyImports.length}`);
console.log(`  Large imports to consider splitting: ${optimizableImports.length}`);

// Generate cleanup commands
if (unusedComponents.length > 0) {
  console.log('\n🧹 Cleanup commands to run:');
  const filesToRemove = unusedComponents
    .map(comp => `client/src/components/ui/${comp}.tsx`)
    .filter(file => {
      try {
        return fs.existsSync(file);
      } catch {
        return false;
      }
    });
  
  if (filesToRemove.length > 0) {
    console.log(`  rm ${filesToRemove.join(' ')}`);
    console.log(`\n  This will save approximately ${filesToRemove.length} component files.`);
  }
}

console.log('\n✨ Tree shaking analysis complete!');