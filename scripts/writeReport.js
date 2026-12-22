import { writeFileSync } from 'node:fs';
import process from 'node:process';

const EXIT_REPORT_ERROR = 4;

// Scrive il report JSON di `--report <path>`, comune ad audit runtime, licence check e size check;
// senza `path` non fa nulla. Un percorso non scrivibile esce con un codice suo, così non si confonde con un
// advisory o una violazione. Chi chiama non mette nel report percorsi assoluti né valori d'ambiente:
// il file finisce nella Release, che è pubblica (ADR 0008).
export const writeReport = (path, report) => {
  if (path === undefined) return;
  try {
    writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    console.error(`Cannot write the report ${path} (${error.message})`);
    process.exit(EXIT_REPORT_ERROR);
  }
};
