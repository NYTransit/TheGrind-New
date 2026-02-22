import { build } from 'esbuild';
import { cp, mkdir, readdir } from 'fs/promises';
import path from 'path';

async function buildServer() {
  try {
    // Ensure dist directory exists
    await mkdir('dist', { recursive: true });
    
    // Copy the shared directory to dist (for runtime access)
    await cp('shared', 'dist/shared', { recursive: true });
    
    // Compile shared TypeScript files to JavaScript for standalone use
    await build({
      entryPoints: ['shared/schema.ts', 'shared/crosswalk.ts'],
      outdir: 'dist/shared',
      platform: 'node',
      format: 'esm',
      target: 'node20',
      bundle: false,
      packages: 'external',
      allowOverwrite: true
    });
    
    // Build the server with proper bundling - include shared modules in bundle
    await build({
      entryPoints: ['server/index.ts'],
      bundle: true,
      outdir: 'dist',
      platform: 'node',
      format: 'esm',
      // Bundle shared modules instead of externalizing them
      packages: 'external',
      external: [
        // External dependencies that should not be bundled
        'express', 
        'drizzle-orm',
        '@neondatabase/serverless',
        'bcryptjs',
        'jsonwebtoken',
        'openai',
        'ws',
        'archiver',
        'pg',
        'crypto',
        'fs',
        'path',
        'url',
        'util',
        'stream',
        'events',
        'buffer',
        'os',
        'http',
        'https',
        'zlib'
        // Note: @shared modules are NOT external - they will be bundled
      ],
      target: 'node20',
      resolveExtensions: ['.ts', '.js', '.mts', '.mjs'],
      // Configure proper path resolution for @shared imports
      alias: {
        '@shared': path.resolve('./shared'),
        '@shared/schema': path.resolve('./shared/schema.ts'),
        '@shared/crosswalk': path.resolve('./shared/crosswalk.ts')
      },
      define: {
        'process.env.NODE_ENV': '"production"',
        '__dirname': 'import.meta.dirname',
        '__filename': 'import.meta.url'
      },
      loader: {
        '.ts': 'ts',
        '.js': 'js'
      },
      sourcemap: false,
      minify: false,
      treeShaking: true,
      conditions: ['node', 'import', 'default'],
      mainFields: ['module', 'main'],
      allowOverwrite: true,
      logLevel: 'info' // Better debugging info
    });
    
    console.log('✅ Server build completed successfully');
    console.log('📂 Built files:');
    
    // List the contents of dist directory recursively
    async function listFiles(dir, indent = '') {
      const files = await readdir(dir, { withFileTypes: true });
      for (const file of files) {
        console.log(`${indent}${file.isDirectory() ? '📁' : '📄'} ${file.name}`);
        if (file.isDirectory() && file.name !== 'node_modules') {
          await listFiles(path.join(dir, file.name), indent + '  ');
        }
      }
    }
    
    await listFiles('dist');
    
  } catch (error) {
    console.error('❌ Server build failed:', error);
    console.error('Error details:', error.message);
    if (error.stack) {
      console.error('Stack trace:', error.stack);
    }
    process.exit(1);
  }
}

buildServer();