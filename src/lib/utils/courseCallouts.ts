/**
 * Converts course content with bold-based callouts to container-based callouts
 * This function processes French course content that uses bold text patterns like "**Définition:** content"
 * and converts them to the new container format for enhanced rendering
 */
export function processCourseCallouts(content: string): string {
  if (!content) return '';
  
  const calloutConfig = [
    { 
      type: 'definition', 
      keywords: ['Définition'], 
      containerClass: 'callout-definition' 
    },
    { 
      type: 'proposition', 
      keywords: ['Proposition', 'Théorème', 'Lemme', 'Corollaire'], 
      containerClass: 'callout-proposition' 
    },
    { 
      type: 'example', 
      keywords: ['Exemple'], 
      containerClass: 'callout-example' 
    },
    { 
      type: 'note', 
      keywords: ['Note', 'Remarque'], 
      containerClass: 'callout-note' 
    },
    { 
      type: 'emphasis', 
      keywords: [
        'Sommes géométriques', 'Sommes télescopiques', 'Combinaisons',
        'Formule du binôme de Newton', 'Factorisations remarquables',
        'Structure affine de l\'ensemble des solutions',
        'Méthode du pivot de Gauss',
        'Développement d\'un produit de sommes :'
      ], 
      containerClass: 'callout-generic-emphasis' 
    }
  ];

  // Process paragraphs that start with bold text matching our keywords
  let processedContent = content;
  
  // Split content into lines for processing
  const lines = processedContent.split('\n');
  const processedLines: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    const line = lines[i].trim();
    
    // Check if this line starts with a bold keyword we want to convert
    let matchedConfig: any = null;
    let matchedKeyword: string = '';
    
    for (const config of calloutConfig) {
      for (const keyword of config.keywords) {
        // Look for patterns like **Définition:** or **Proposition:**
        const boldPattern = new RegExp(`^\\*\\*(${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}):?\\*\\*(.*)$`, 'i');
        const match = line.match(boldPattern);
        
        if (match) {
          matchedConfig = config;
          matchedKeyword = keyword;
          break;
        }
      }
      if (matchedConfig) break;
    }
    
    if (matchedConfig) {
      // Start a container block
      processedLines.push(`:::: ${matchedConfig.containerClass}`);
      processedLines.push(`**${matchedKeyword}${line.includes(':') ? ':' : ''}** ${line.replace(/^\*\*[^*]+\*\*:?\s*/, '')}`);
      
      // Collect following lines until we hit an empty line or another heading/callout
      i++;
      while (i < lines.length) {
        const nextLine = lines[i].trim();
        
        // Stop if we hit an empty line or another potential callout
        if (!nextLine || nextLine.startsWith('#') || nextLine.match(/^\*\*[^*]+\*\*/)) {
          break;
        }
        
        processedLines.push(lines[i]);
        i++;
      }
      
      // Close the container
      processedLines.push('::::');
      
      // Don't increment i here since we might need to process the current line
      continue;
    } else {
      // Regular line, add as-is
      processedLines.push(lines[i]);
      i++;
    }
  }
  
  return processedLines.join('\n');
}
