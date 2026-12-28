// Turns Vitest's JSON results into a page that opens directly in the browser
import { readFileSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';

const results = JSON.parse(readFileSync('reports/results.json', 'utf8'));
const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const files = results.testResults
    .map(file => ({ ...file, name: relative(process.cwd(), file.name).replaceAll('\\', '/') }))
    .sort((a, b) => (a.status === 'passed') - (b.status === 'passed') || a.name.localeCompare(b.name));

const sections = files.map(file => {
    const tests = file.assertionResults;
    const passed = tests.filter(test => test.status === 'passed').length;
    const rows = tests.map(test => `<li class="${test.status}">${escape([...test.ancestorTitles, test.title].join(' › '))}`
        + `${test.failureMessages?.length ? `<pre>${escape(test.failureMessages.join('\n'))}</pre>` : ''}</li>`).join('');

    return `<details${file.status === 'passed' ? '' : ' open'}><summary class="${file.status}">${escape(file.name)} `
        + `(${passed}/${tests.length})</summary>${file.message ? `<pre>${escape(file.message)}</pre>` : ''}<ul>${rows}</ul></details>`;
}).join('\n');

writeFileSync('reports/test-report.html', `<!doctype html>
<meta charset="utf-8"><title>Test report</title>
<style>body{font:14px/1.6 system-ui,sans-serif;margin:2rem}.passed{color:#176b2c}.failed{color:#b00020}
summary{cursor:pointer;font-weight:600}pre{white-space:pre-wrap}</style>
<h1>Spa A'lita storefront: test report</h1>
<p>${new Date(results.startTime).toLocaleString('en-CA')}</p>
<p><b>${results.numTotalTests}</b> tests in ${files.length} files: <span class="passed">${results.numPassedTests} passed</span>,
<span class="failed">${results.numFailedTests} failed</span>, ${results.numPendingTests} skipped.
<a href="coverage/index.html">Coverage report</a></p>
${sections}
`);
console.log('Report: reports/test-report.html');
