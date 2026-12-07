import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine, ArrowRight, BadgeCheck, Building2, Check, CheckCircle2,
  ChevronDown, CircleAlert, ClipboardCheck, Copy, FileCheck2, FileText,
  Info, Landmark, LoaderCircle, LockKeyhole, RotateCcw, Search, ShieldCheck,
  Sparkles, Upload, XCircle
} from 'lucide-react';
import { countNonEmptyLines, MAX_ENTRIES, validateBulk } from './validator';

const SAMPLE = 'L17110MH1973PLC019786\nU74999MH2018PTC123456\nAAA-1234\nINVALID123';
const IDENTIFIER_HEADERS = ['cin', 'llpin', 'identifier', 'cin / llpin', 'cin/llpin'];

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"' && quoted && text[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ',' && !quoted) {
      row.push(cell.trim());
      cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function extractIdentifiers(text, filename) {
  if (!filename.toLowerCase().endsWith('.csv')) return text;
  const rows = parseCsvRows(text);
  if (!rows.length) return '';

  const headerIndex = rows[0].findIndex((cell) =>
    IDENTIFIER_HEADERS.includes(cell.trim().toLowerCase())
  );
  const values = headerIndex >= 0
    ? rows.slice(1).map((row) => row[headerIndex] || '')
    : rows.flat();
  return values.filter(Boolean).join('\n');
}

function Feature({ icon: Icon, title, children }) {
  return (
    <article className="feature-card">
      <span className="feature-icon"><Icon size={18} strokeWidth={1.8} /></span>
      <div>
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
    </article>
  );
}

function ResultDetails({ result }) {
  return (
    <div className="detail-content">
      {result.valid ? (
        <>
          <div className="detail-grid">
            <div><span>Listing indicator</span><strong>{result.listing}</strong></div>
            <div><span>State</span><strong>{result.state}</strong></div>
            <div><span>Incorporation year</span><strong>{result.year}</strong></div>
            <div><span>Company category</span><strong>{result.companyType}</strong></div>
            <div><span>Registration number</span><strong>{result.registration}</strong></div>
          </div>
          <p className="detail-note"><Info size={15} />{result.note}</p>
        </>
      ) : (
        <div className="error-details">
          <strong>What needs attention</strong>
          <ul>{result.errors.map((error) => <li key={error}>{error}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [input, setInput] = useState('');
  const [results, setResults] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const fileInput = useRef(null);
  const inputCount = countNonEmptyLines(input);

  const filteredResults = useMemo(() => {
    if (!results) return [];
    const normalizedQuery = query.trim().toLowerCase();
    return results.results.filter((result) => {
      const matchesFilter = filter === 'all' || (filter === 'valid' ? result.valid : !result.valid);
      const searchable = [
        result.normalized, result.entityType, result.listing, result.state,
        result.year, result.companyType, result.registration, ...result.errors
      ].join(' ').toLowerCase();
      return matchesFilter && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [filter, query, results]);

  const validCount = results?.results.filter((result) => result.valid).length || 0;
  const invalidCount = results ? results.results.length - validCount : 0;

  async function checkIdentifiers() {
    setError('');
    setNotice('');
    if (inputCount === 0) {
      setResults(null);
      setError('Add at least one CIN or LLPIN before running a check.');
      return;
    }
    if (inputCount > MAX_ENTRIES) {
      setResults(null);
      setError(`You have ${inputCount} entries. The maximum is ${MAX_ENTRIES} per check.`);
      return;
    }

    setLoading(true);
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    try {
      setResults(validateBulk(input));
      setFilter('all');
      setQuery('');
      setExpanded('');
    } catch (validationError) {
      setResults(null);
      setError(validationError.message || 'The identifiers could not be checked.');
    } finally {
      setLoading(false);
    }
  }

  function clearInput() {
    setInput('');
    setResults(null);
    setError('');
    setNotice('');
    setFilter('all');
    setQuery('');
    setExpanded('');
    if (fileInput.current) fileInput.current.value = '';
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const text = await file.text();
      setInput(extractIdentifiers(text, file.name));
      setResults(null);
      setFilter('all');
      setQuery('');
      setExpanded('');
      setNotice(`${file.name} is ready to check.`);
    } catch {
      setError('The selected file could not be read. Please try another TXT or CSV file.');
    } finally {
      event.target.value = '';
    }
  }

  async function copyResults() {
    if (!results) return;
    const text = filteredResults.map((result) =>
      `${result.normalized}: ${result.valid ? 'Valid' : 'Invalid'}${result.errors.length ? ` — ${result.errors.join('; ')}` : ''}`
    ).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`${filteredResults.length} result${filteredResults.length === 1 ? '' : 's'} copied.`);
    } catch {
      setError('Copy was unavailable in this browser. You can still export the results as CSV.');
    }
  }

  function exportCsv() {
    if (!results) return;
    const columns = [
      'CIN / LLPIN', 'Status', 'Entity type', 'Listing indicator', 'State',
      'Incorporation year', 'Company category', 'Registration number', 'Errors'
    ];
    const rows = filteredResults.map((result) => [
      result.normalized, result.valid ? 'Valid' : 'Invalid', result.entityType,
      result.listing, result.state, result.year, result.companyType,
      result.registration, result.errors.join('; ')
    ]);
    const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const csv = [columns, ...rows].map((row) => row.map(quote).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'filesure-validation-results.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <nav className="nav-shell page-container" aria-label="Main navigation">
          <a className="brand" href="#home" aria-label="FileSure home">
            <span className="brand-mark"><ShieldCheck size={20} strokeWidth={2.2} /></span>
            <span>filesure<span className="brand-period">.</span></span>
          </a>
          <div className="nav-links">
            <a href="#checker">Identifier checker</a>
            <a href="#cin-guide">CIN guide</a>
          </div>
          <a className="nav-cta" href="#checker">Get started <ArrowRight size={15} /></a>
        </nav>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-inner page-container">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> INDIA CORPORATE IDENTIFIERS</div>
              <h1>Know Your Company.<br /><span>Verify Every Identifier.</span></h1>
              <p className="hero-subtitle">Validate Indian CIN and LLPIN formats instantly with intelligent bulk checking.</p>
              <div className="hero-actions">
                <a className="button button-primary" href="#checker">Get started <ArrowRight size={17} /></a>
                <a className="button button-quiet" href="#cin-guide">Learn more <ArrowRight size={16} /></a>
              </div>
              <div className="trust-line"><LockKeyhole size={15} /><span>Private by design</span><i /> <span>No MCA lookup or data leaves your browser</span></div>
            </div>
            <div className="hero-visual" aria-label="Illustration of a structurally verified company identifier">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="visual-glass">
                <div className="visual-topline"><span><span className="live-dot" /> FORMAT CHECK</span><span className="visual-shield"><ShieldCheck size={16} /></span></div>
                <div className="visual-title">Company identifier</div>
                <div className="identifier-preview"><b>L</b><b>17110</b><b>MH</b><b>1973</b><b>PLC</b><b>019786</b></div>
                <div className="visual-divider" />
                <div className="visual-result"><span className="verified-icon"><Check size={15} /></span><span><strong>Structure verified</strong><small>All 6 CIN segments are readable</small></span><BadgeCheck className="verified-badge" size={20} /></div>
                <div className="visual-foot"><span>21 characters</span><span>Format only · not MCA verified</span></div>
              </div>
              <div className="floating-chip chip-one"><span className="chip-icon"><FileCheck2 size={16} /></span><span><strong>Bulk ready</strong><small>Up to 500 identifiers</small></span></div>
              <div className="floating-chip chip-two"><span className="chip-icon teal"><Sparkles size={16} /></span><span><strong>Clear insights</strong><small>Segment-by-segment</small></span></div>
            </div>
          </div>
          <div className="hero-bottom page-container">
            <span>BUILT FOR CONFIDENT FIRST-PASS CHECKS</span>
            <div><span><CheckCircle2 size={15} /> Instant format feedback</span><span><CheckCircle2 size={15} /> Bulk validation</span><span><CheckCircle2 size={15} /> No registration claims</span></div>
          </div>
        </section>

        <section className="feature-strip page-container" aria-label="Key benefits">
          <Feature icon={ScanIcon} title="Made for Indian identifiers">Understand CIN and the assignment LLPIN format in one place.</Feature>
          <Feature icon={ClipboardCheck} title="Useful, precise feedback">See which segment needs attention, with clear validation errors.</Feature>
          <Feature icon={LockKeyhole} title="Your data stays yours">Checks run locally in your browser. Nothing is sent to MCA.</Feature>
        </section>

        <section className="workspace-section page-container" id="checker">
          <div className="section-intro">
            <div className="eyebrow"><span className="eyebrow-dot" /> THE VALIDATION WORKSPACE</div>
            <h2>One clean check.<br /><span>Clarity across every record.</span></h2>
            <p>Paste a list or upload a file to review CIN and LLPIN formats in seconds.</p>
          </div>

          <section className="checker-card" aria-labelledby="checker-title" aria-busy={loading}>
            <div className="checker-heading">
              <div className="checker-title-icon"><Landmark size={20} /></div>
              <div><h3 id="checker-title">Check identifiers</h3><p>One identifier per line. Blank lines are ignored.</p></div>
              <span className="entry-limit"><span /> UP TO {MAX_ENTRIES} ENTRIES</span>
            </div>
            <label htmlFor="identifier-input" className="input-label">CIN / LLPIN LIST</label>
            <textarea
              id="identifier-input"
              className="identifier-input"
              value={input}
              onChange={(event) => { setInput(event.target.value); setError(''); setNotice(''); }}
              placeholder={'Paste identifiers here, one per line…\n\nExample: L17110MH1973PLC019786'}
              spellCheck="false"
              aria-describedby="input-help input-count"
            />
            <div className="input-meta">
              <span id="input-help">Supports uppercase or lowercase identifiers</span>
              <span id="input-count" className={inputCount > MAX_ENTRIES ? 'count-over' : ''}>{inputCount} / {MAX_ENTRIES} entries</span>
            </div>
            <div className="checker-tools">
              <div className="file-actions">
                <input ref={fileInput} className="visually-hidden" type="file" accept=".txt,.csv,text/plain,text/csv" onChange={handleUpload} aria-label="Upload a TXT or CSV file" />
                <button className="button button-outline" type="button" onClick={() => fileInput.current?.click()}><Upload size={16} /> Upload TXT / CSV</button>
                <button className="inline-action" type="button" onClick={() => { setInput(SAMPLE); setResults(null); setError(''); setNotice(''); }}><Sparkles size={15} /> Load sample</button>
              </div>
              <button className="inline-action clear-action" type="button" onClick={clearInput}><RotateCcw size={15} /> Clear input</button>
            </div>
            {error && <div className="message message-error" role="alert"><CircleAlert size={17} />{error}</div>}
            {notice && !error && <div className="message message-success" role="status"><CheckCircle2 size={16} />{notice}</div>}
            <div className="checker-submit">
              <span><LockKeyhole size={14} /> Private, in-browser format check</span>
              <button className="button button-primary validate-button" type="button" onClick={checkIdentifiers} disabled={loading}>
                {loading ? <><LoaderCircle className="spin" size={17} /> Checking…</> : <><Search size={17} /> Validate identifiers</>}
              </button>
            </div>
          </section>
        </section>

        {results ? (
          <section className="results-section page-container" aria-labelledby="results-title">
            <div className="results-heading">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" /> VALIDATION REPORT</div>
                <h2 id="results-title">Your results</h2>
                <p>{results.total} entries checked <span className="summary-separator">·</span> {results.results.length} unique identifiers{results.duplicates ? ` · ${results.duplicates} duplicate${results.duplicates === 1 ? '' : 's'} grouped` : ''}</p>
              </div>
              <div className="result-actions">
                <button className="button button-outline" type="button" onClick={copyResults}><Copy size={15} /> Copy results</button>
                <button className="button button-outline" type="button" onClick={exportCsv}><ArrowDownToLine size={15} /> Export CSV</button>
              </div>
            </div>
            <div className="summary-cards">
              <button className={`summary-card ${filter === 'all' ? 'is-selected' : ''}`} onClick={() => setFilter('all')} type="button">
                <span className="summary-icon summary-icon-navy"><FileText size={17} /></span><span className="summary-label">Total identifiers</span><strong>{results.results.length}</strong><small>Unique entries checked</small>
              </button>
              <button className={`summary-card ${filter === 'valid' ? 'is-selected' : ''}`} onClick={() => setFilter('valid')} type="button">
                <span className="summary-icon summary-icon-green"><CheckCircle2 size={17} /></span><span className="summary-label">Valid format</span><strong>{validCount}</strong><small>Structure matches</small>
              </button>
              <button className={`summary-card ${filter === 'invalid' ? 'is-selected' : ''}`} onClick={() => setFilter('invalid')} type="button">
                <span className="summary-icon summary-icon-red"><XCircle size={17} /></span><span className="summary-label">Invalid format</span><strong>{invalidCount}</strong><small>Needs a closer look</small>
              </button>
            </div>

            <div className="results-table-card">
              <div className="table-toolbar">
                <div><h3>Identifier details</h3><p>Expand a row to see segment details or validation errors.</p></div>
                <label className="search-field"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search results" aria-label="Search validation results" /></label>
              </div>
              <div className="table-scroll" role="region" aria-label="Validation results table" tabIndex="0">
                <table>
                  <thead><tr>
                    <th>CIN / LLPIN</th><th>STATUS</th><th>ENTITY TYPE</th><th>LISTING</th>
                    <th>STATE</th><th>YEAR</th><th>COMPANY CATEGORY</th><th>REGISTRATION NO.</th><th><span className="visually-hidden">Details</span></th>
                  </tr></thead>
                  <tbody>
                    {filteredResults.map((result) => (
                      <React.Fragment key={result.normalized}>
                        <tr className="result-row">
                          <td className="identifier-cell">{result.normalized}</td>
                          <td><span className={`status-pill ${result.valid ? 'status-valid' : 'status-invalid'}`}>{result.valid ? <CheckCircle2 size={14} /> : <XCircle size={14} />}{result.valid ? 'Valid' : 'Invalid'}</span></td>
                          <td>{result.entityType}</td><td>{result.listing}</td><td>{result.state}</td><td>{result.year}</td><td>{result.companyType}</td><td>{result.registration}</td>
                          <td><button className={`expand-button ${expanded === result.normalized ? 'expanded' : ''}`} type="button" aria-label={`Show details for ${result.normalized}`} aria-expanded={expanded === result.normalized} onClick={() => setExpanded(expanded === result.normalized ? '' : result.normalized)}><ChevronDown size={17} /></button></td>
                        </tr>
                        {expanded === result.normalized && <tr className="expanded-row"><td colSpan="9"><ResultDetails result={result} /></td></tr>}
                      </React.Fragment>
                    ))}
                    {filteredResults.length === 0 && <tr><td className="empty-table" colSpan="9">No results match your search or selected filter.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="table-footnote"><Info size={15} /><span>Format validation only. A valid format does not confirm actual MCA registration, legal existence, listing, or current company status.</span></div>
            </div>
          </section>
        ) : (
          <section className="results-placeholder page-container" aria-live="polite">
            <div className="placeholder-icon"><FileCheck2 size={22} /></div>
            <div><strong>Your validation report will appear here</strong><p>Enter identifiers above and select <b>Validate identifiers</b> to see a detailed breakdown.</p></div>
            <ArrowRight className="placeholder-arrow" size={18} />
          </section>
        )}

        <section className="guide-section page-container" id="cin-guide">
          <div className="guide-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> QUICK REFERENCE</div>
            <h2>Read a CIN,<br /><span>one segment at a time.</span></h2>
            <p>A Corporate Identity Number (CIN) contains 21 characters arranged into six parts. This guide explains the format—not a company’s official registration or status.</p>
            <div className="guide-callout"><Info size={16} /><span>Unknown category codes stay marked as unmapped. No MCA status lookup is performed.</span></div>
          </div>
          <div className="cin-diagram">
            <div className="diagram-caption"><span>21-CHARACTER CIN STRUCTURE</span><span>Example format</span></div>
            <div className="diagram-code" aria-label="Example CIN divided into six segments"><span>L</span><span>17110</span><span>MH</span><span>1973</span><span>PLC</span><span>019786</span></div>
            <div className="segment-list">
              <div><span className="segment-index">01</span><span><strong>Listing indicator</strong><small>First character · L or U</small></span><b>1 char</b></div>
              <div><span className="segment-index">02</span><span><strong>Industry code</strong><small>Next five characters</small></span><b>5 chars</b></div>
              <div><span className="segment-index">03</span><span><strong>State code</strong><small>Next two characters</small></span><b>2 chars</b></div>
              <div><span className="segment-index">04</span><span><strong>Incorporation year</strong><small>Next four characters</small></span><b>4 chars</b></div>
              <div><span className="segment-index">05</span><span><strong>Company category</strong><small>Next three characters</small></span><b>3 chars</b></div>
              <div><span className="segment-index">06</span><span><strong>Registration number</strong><small>Final six characters</small></span><b>6 chars</b></div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner page-container"><a className="brand footer-brand" href="#home"><span className="brand-mark"><ShieldCheck size={18} /></span><span>filesure<span className="brand-period">.</span></span></a><span>Independent technical assignment · Format validation only</span><a href="#checker">Back to checker ↑</a></div>
      </footer>
    </div>
  );
}

function ScanIcon(props) {
  return <Building2 {...props} />;
}
