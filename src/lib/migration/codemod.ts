/* eslint-disable @typescript-eslint/no-require-imports */
// This file is a codemod script and is intended to be run in a Node.js environment.
// It uses `require` for Node.js built-in modules.

/**
 * Codemod utilities for large-scale import updates
 * Helps migrate from old import patterns to new repository layer
 */

interface ImportMapping {
  from: string;
  to: string;
  named?: string[];
  default?: string;
  transform?: (code: string) => string;
}

interface CodemodRule {
  name: string;
  description: string;
  pattern: RegExp;
  replacement: string | ((match: string, ...groups: string[]) => string);
  filePatterns?: string[];
}

/**
 * Common import migration mappings
 */
export const importMappings: ImportMapping[] = [
  // Job queries to repository
  {
    from: '@/lib/api/queries/jobQueries',
    to: '@/lib/repos/jobsRepo',
    named: ['JobQueries'],
    transform: (code) => code.replace(/JobQueries\./g, 'jobsRepo.')
  },
  
  // Matter queries to repository
  {
    from: '@/lib/api/queries/matterQueries',
    to: '@/lib/repos/mattersRepo',
    named: ['MatterQueries'],
    transform: (code) => code.replace(/MatterQueries\./g, 'mattersRepo.')
  },
  
  // User queries to repository
  {
    from: '@/lib/api/queries/userQueries',
    to: '@/lib/repos/usersRepo',
    named: ['UserQueries'],
    transform: (code) => code.replace(/UserQueries\./g, 'usersRepo.')
  },

  // Supabase client to adapters
  {
    from: '@/integrations/supabase/client',
    to: '@/lib/adapters/supabase',
    named: ['supabase'],
    transform: (code) => code.replace(/supabase\./g, 'dbAdapter.')
  }
];

/**
 * Codemod rules for specific transformations
 */
export const codemodRules: CodemodRule[] = [
  {
    name: 'migrate-job-queries',
    description: 'Migrate JobQueries to jobsRepo',
    pattern: /import\s*{\s*JobQueries\s*}\s*from\s*['"]@\/lib\/api\/queries\/jobQueries['"]/g,
    replacement: "import { jobsRepo } from '@/lib/repos/jobsRepo'"
  },
  
  {
    name: 'migrate-matter-queries',
    description: 'Migrate MatterQueries to mattersRepo',
    pattern: /import\s*{\s*MatterQueries\s*}\s*from\s*['"]@\/lib\/api\/queries\/matterQueries['"]/g,
    replacement: "import { mattersRepo } from '@/lib/repos/mattersRepo'"
  },
  
  {
    name: 'migrate-route-strings',
    description: 'Replace hardcoded routes with pathBuilder',
    pattern: /(['"])\/jobs\/([^'"]+)\1/g,
    replacement: (match, quote, path) => `pathBuilder.jobs.${path.replace(/\//g, '.')}`
  },
  
  {
    name: 'migrate-toast-imports',
    description: 'Update toast imports to new location',
    pattern: /import\s*{\s*([^}]*)\s*}\s*from\s*['"]@\/components\/ui\/use-toast['"]/g,
    replacement: "import { $1 } from '@/hooks/use-toast'"
  }
];

/**
 * Generate migration script
 */
export function generateMigrationScript(): string {
  return `#!/usr/bin/env node
/**
 * Auto-generated migration script
 * Run with: node migration-script.js
 */

const fs = require('fs');
const path = require('path');
const glob = require('glob');

const importMappings = ${JSON.stringify(importMappings, null, 2)};
const codemodRules = ${JSON.stringify(codemodRules, null, 2)};

function migrateFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  // Apply codemod rules
  codemodRules.forEach(rule => {
    if (content.match(rule.pattern)) {
      content = content.replace(rule.pattern, rule.replacement);
      changed = true;
    }
  });

  if (changed) {
    fs.writeFileSync(filePath, content);
    console.log('✅ Migrated: ' + filePath);
  }
}

// Find and migrate all relevant files
const files = glob.sync('src/**/*.{ts,tsx}', { ignore: 'node_modules/**' });
files.forEach(migrateFile);

console.log('🎉 Migration complete!');
`;
}

/**
 * Generate VSCode snippets for new patterns
 */
interface VSCodeSnippet {
  prefix: string;
  body: string[];
  description: string;
}
export function generateVSCodeSnippets(): Record<string, VSCodeSnippet> {
  return {
    "Repository Query": {
      "prefix": "repo-query",
      "body": [
        "const result = await ${1:jobsRepo}.${2:getById}(${3:id});",
        "if (!result.success) {",
        "  logger.error('${4:Operation failed}', { error: result.error });",
        "  return;",
        "}",
        "const ${5:data} = result.data;"
      ],
      "description": "Repository query with error handling"
    },
    
    "Path Builder": {
      "prefix": "path-build",
      "body": [
        "pathBuilder.${1:jobs}.${2:details}(${3:id})"
      ],
      "description": "Generate path using pathBuilder"
    },
    
    "Validation Schema": {
      "prefix": "validate-schema",
      "body": [
        "const validation = validateInput(${1:data}, CommonSchemas.${2:id});",
        "if (!validation.success) {",
        "  throw validation.error;",
        "}",
        "const ${3:validData} = validation.data;"
      ],
      "description": "Input validation with schema"
    },
    
    "Performance Monitor": {
      "prefix": "perf-monitor",
      "body": [
        "const timer = monitor.startTimer('${1:operation}');",
        "try {",
        "  ${2:// operation code}",
        "  timer.end(true);",
        "} catch (error) {",
        "  timer.end(false, error.message);",
        "  throw error;",
        "}"
      ],
      "description": "Performance monitoring wrapper"
    }
  };
}

/**
 * Check if file needs migration (Node.js only)
 */
export function needsMigration(filePath: string): boolean {
  if (typeof require === 'undefined') return false;
  
  const fs = require('fs');
  if (!fs.existsSync(filePath)) return false;
  
  const content = fs.readFileSync(filePath, 'utf8');
  
  return importMappings.some(mapping => 
    content.includes(mapping.from)
  ) || codemodRules.some(rule => 
    rule.pattern.test(content)
  );
}

/**
 * Development helper to identify files needing migration (Node.js only)
 */
export function scanForMigrationCandidates(srcDir = 'src'): string[] {
  if (typeof require === 'undefined') return [];
  
  const fs = require('fs');
  const path = require('path');
  const candidates: string[] = [];
  
  function scanDirectory(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        scanDirectory(fullPath);
      } else if (entry.name.match(/\.(ts|tsx)$/)) {
        if (needsMigration(fullPath)) {
          candidates.push(fullPath);
        }
      }
    }
  }
  
  scanDirectory(srcDir);
  return candidates;
}

// Export for Node.js environment
if (typeof module !== 'undefined' && module.exports) {
  const fs = require('fs');
  const path = require('path');
  
  module.exports = {
    importMappings,
    codemodRules,
    generateMigrationScript,
    generateVSCodeSnippets,
    needsMigration,
    scanForMigrationCandidates
  };
}