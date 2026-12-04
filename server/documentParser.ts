import officeParser from 'officeparser';
import { readFile } from 'fs/promises';
import path from 'path';

export interface ParsedDocument {
  text: string;
  chunks: string[];
  metadata: {
    fileType: string;
    fileName: string;
    chunkCount: number;
  };
}

const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 50;

export async function parseDocument(filePath: string): Promise<ParsedDocument> {
  const fileName = path.basename(filePath);
  const fileExtension = path.extname(filePath).toLowerCase();

  const allowedExtensions = ['.docx', '.pptx', '.pdf', '.xlsx', '.odt', '.odp', '.ods'];
  if (!allowedExtensions.includes(fileExtension)) {
    throw new Error(`Unsupported file type: ${fileExtension}. Only DOCX, PPTX, XLSX, PDF, ODT, ODP, ODS files are supported. Old formats (.doc, .ppt, .xls) are not supported - please convert to newer formats.`);
  }

  try {
    const text = await officeParser.parseOfficeAsync(filePath, {
      newlineDelimiter: '\n',
      ignoreNotes: false,
      putNotesAtLast: true,
    });

    if (!text || text.trim().length === 0) {
      throw new Error('No text content extracted from document');
    }

    const chunks = chunkText(text, CHUNK_SIZE, CHUNK_OVERLAP);

    return {
      text,
      chunks,
      metadata: {
        fileType: fileExtension.replace('.', '').toUpperCase(),
        fileName,
        chunkCount: chunks.length,
      },
    };
  } catch (error) {
    console.error('Error parsing document:', error);
    throw new Error(`Failed to parse document: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function chunkText(text: string, chunkSize: number, overlap: number): string[] {
  const chunks: string[] = [];
  
  // Remove extra whitespace but preserve single spaces and newlines
  const cleanedText = text.replace(/\s+/g, ' ').trim();
  
  if (cleanedText.length === 0) {
    return [];
  }
  
  // Strict character-based chunking with exact overlap
  let position = 0;
  
  while (position < cleanedText.length) {
    const end = Math.min(position + chunkSize, cleanedText.length);
    const chunk = cleanedText.substring(position, end);
    
    chunks.push(chunk);
    
    // Move forward by (chunkSize - overlap) to create exact overlap
    position += (chunkSize - overlap);
    
    // Stop if we've covered the entire text
    if (end >= cleanedText.length) {
      break;
    }
  }
  
  return chunks.length > 0 ? chunks : [cleanedText];
}

export async function validateDocumentFile(filePath: string): Promise<boolean> {
  try {
    const stats = await readFile(filePath);
    return stats.length > 0;
  } catch {
    return false;
  }
}
