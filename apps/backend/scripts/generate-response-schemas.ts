/** npm run openapi:schemas */
import { writeFileSync } from 'node:fs';
import { generateResponseSchemas, OUTPUT } from './response-schemas.js';

writeFileSync(OUTPUT, generateResponseSchemas());
console.log(`Wrote ${OUTPUT}`);
