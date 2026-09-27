import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAnalysis } from '../api/engine/pipeline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const specText = fs.readFileSync(path.join(__dirname, '../public/fixtures/openapi.yaml'), 'utf8');
const harText = fs.readFileSync(path.join(__dirname, '../public/fixtures/traffic.har'), 'utf8');

const result = runAnalysis({ specText, specFilename: 'openapi.yaml', harText, harFilename: 'traffic.har' });
fs.writeFileSync(path.join(__dirname, 'demo-report-output.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result.summary, null, 2));
console.log('Findings:', result.findings.length);
