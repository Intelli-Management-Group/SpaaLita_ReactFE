"""Builds the Word and PDF test reports from reports/ (run `npm run test:report` first).

Needs python-docx (pip install python-docx) and Microsoft Edge for the PDF.
"""
import json
import subprocess
from datetime import datetime
from html import escape
from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

ROOT = Path(__file__).resolve().parent.parent
REPORTS = ROOT / 'reports'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
TITLE = "Spa A'lita storefront: test report"

# Found while writing the tests, by reading the frontend code. None are fixed.
ISSUES = [
    ('Check first', 'Password reset', 'The page takes the reset token from the server reply and opens the reset form. If the backend returns that link, anyone who knows an email or username could reset the password. Backend not checked.'),
    ('High', 'Product page', 'The gift card recipient message is not saved when the card is added to the cart.'),
    ('High', 'Product page', 'While the next product loads, the previous one stays on screen and can still be added.'),
    ('High', 'Cart', 'A coupon removed while it is being re-checked can be applied again.'),
    ('High', 'Checkout', 'After a declined card, switching to Klarna and back creates a second unpaid order.'),
    ('High', 'Payment setup', 'The fallback Stripe key is a test key, although the code comment says it is the live key.'),
    ('Medium', 'Checkout', 'Gift card email is required with no gift card in the cart, and copying billing to shipping erases it.'),
    ('Medium', 'Checkout', 'With an empty cart, placing an order never gets past calculating shipping.'),
    ('Medium', 'My Account', 'Saved addresses and names are not validated.'),
    ('Medium', 'Monthly specials', 'The month name follows the browser language, so non-English visitors may see no special.'),
]

results = json.loads((REPORTS / 'results.json').read_text(encoding='utf-8'))
coverage = json.loads((REPORTS / 'coverage' / 'coverage-summary.json').read_text(encoding='utf-8'))


def relative(name):
    return Path(name).resolve().relative_to(ROOT).as_posix()


files = sorted(results['testResults'], key=lambda f: relative(f['name']))
run_date = datetime.fromtimestamp(results['startTime'] / 1000).strftime('%d %B %Y, %H:%M')

modules = {}
for file in files:
    folder = relative(file['name']).split('/')
    module = '/'.join(folder[1:3]) if folder[1] == 'Pages' else (folder[1] if len(folder) > 2 else 'App')
    row = modules.setdefault(module, [0, 0, 0])
    row[0] += 1
    row[1] += len(file['assertionResults'])
    row[2] += sum(t['status'] == 'passed' for t in file['assertionResults'])

total = coverage.pop('total')
STATUS = {'passed': 'Pass', 'failed': 'FAIL'}

# Each section: (heading, column names, column widths in cm, rows)
sections = [
    ('Summary', ['Measure', 'Result'], [8, 8], [
        ['Run on', run_date],
        ['Test files', len(files)],
        ['Test cases', results['numTotalTests']],
        ['Passed', results['numPassedTests']],
        ['Failed', results['numFailedTests']],
        ['Skipped', results['numPendingTests']],
        *[[f'{key.title()} coverage', f"{total[key]['pct']}%"] for key in ('lines', 'branches', 'functions')],
    ]),
    ('Results by module', ['Module', 'Files', 'Tests', 'Passed'], [11, 4, 4, 4],
     [[name, *row] for name, row in sorted(modules.items())]),
    ('Suspected issues found (not fixed)', ['Priority', 'Area', 'Issue'], [3, 4, 18], ISSUES),
    ('Coverage by file', ['File', 'Lines %', 'Branches %', 'Functions %'], [15, 3.5, 3.5, 3.5],
     [[relative(name), data['lines']['pct'], data['branches']['pct'], data['functions']['pct']]
      for name, data in sorted(coverage.items())]),
]

cases = []
number = 0
for file in files:
    rows = []
    for test in file['assertionResults']:
        number += 1
        rows.append([number, ' › '.join([*test['ancestorTitles'], test['title']]), STATUS.get(test['status'], 'Skipped')])
    cases.append((relative(file['name']), ['No.', 'Test case', 'Result'], [2, 20, 3], rows))

NOTE = ('Automated tests of the React storefront only; the Laravel backend and admin panel are not included. '
        'Network, payment and third-party services are replaced with stand-ins. '
        'A passing test can record current behaviour that is itself one of the suspected issues.')

# Word
document = Document()
page = document.sections[0]
page.orientation = WD_ORIENT.LANDSCAPE
page.page_width, page.page_height = Cm(29.7), Cm(21)
page.left_margin = page.right_margin = page.top_margin = page.bottom_margin = Cm(2)
document.styles['Normal'].font.size = Pt(9)
document.add_heading(TITLE, 0)
document.add_paragraph(NOTE)


def word_table(columns, widths, rows):
    table = document.add_table(rows=1, cols=len(columns), style='Light Grid Accent 1')
    table.autofit = False
    for cell, text in zip(table.rows[0].cells, columns):
        cell.text = text
    for values in rows:
        for cell, text in zip(table.add_row().cells, values):
            cell.text = str(text)
    for row in table.rows:
        for cell, width in zip(row.cells, widths):
            cell.width = Cm(width)
    header = OxmlElement('w:tblHeader')  # repeat the header row on every page
    header.set(qn('w:val'), 'true')
    table.rows[0]._tr.get_or_add_trPr().append(header)


for heading, *table in sections:
    document.add_heading(heading, 1)
    word_table(*table)
document.add_heading('All test cases', 1)
for heading, *table in cases:
    document.add_heading(heading, 2)
    word_table(*table)
document.save(REPORTS / 'Test-Report.docx')


# PDF (printed from HTML by Edge)
def html_table(columns, widths, rows):
    cols = ''.join(f'<col style="width:{width / sum(widths):.1%}">' for width in widths)
    head = ''.join(f'<th>{escape(text)}</th>' for text in columns)
    body = ''.join('<tr>' + ''.join(f'<td>{escape(str(text))}</td>' for text in row) + '</tr>' for row in rows)
    return f'<table><colgroup>{cols}</colgroup><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>'


html = [f'''<!doctype html><meta charset="utf-8"><title>{escape(TITLE)}</title><style>
@page{{size:A4 landscape;margin:15mm}} body{{font:10px/1.4 system-ui,sans-serif}}
table{{width:100%;border-collapse:collapse;table-layout:fixed}} thead{{display:table-header-group}} tr{{break-inside:avoid}}
th,td{{border:1px solid #bbb;padding:3px 6px;text-align:left;overflow-wrap:anywhere}} th{{background:#e8eef7}}
h2,h3{{break-after:avoid}}</style><h1>{escape(TITLE)}</h1><p>{escape(NOTE)}</p>''']
html += [f'<h2>{escape(heading)}</h2>{html_table(*table)}' for heading, *table in sections]
html.append('<h2>All test cases</h2>')
html += [f'<h3>{escape(heading)}</h3>{html_table(*table)}' for heading, *table in cases]
source = REPORTS / 'print.html'
source.write_text(''.join(html), encoding='utf-8')
pdf = REPORTS / 'Test-Report.pdf'
pdf.unlink(missing_ok=True)
subprocess.run([EDGE, '--headless', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf}', source.as_uri()],
               check=True, capture_output=True, timeout=180)
source.unlink()
assert pdf.exists(), 'Edge did not create the PDF'
print(f'{number} test cases written to reports/Test-Report.docx and reports/Test-Report.pdf')
