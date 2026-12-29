#!/usr/bin/env node
// =============================================================================
// build-family-runbook-print.js  -  added 2026-12-12
//
// Rebuilds the body of docs/projects/FAMILY_RUNBOOK_PRINT.html (the paper copy
// that goes in the safe) from the live iCloud master, HCC-Archive\FAMILY_RUNBOOK.md.
// Only the text between the BODY markers is generated. The banner, the styles
// and the "Date put in the safe" footer are kept as they are.
//
// Why: the printable was hand-converted. By 12-12 it already disagreed with the
// master: it was missing the Homebox count and it dropped the asterisks from
// the envelope label `master password *Important*` (Jeff confirmed those 08-19).
// family-runbook-print-gate-test.js fails when the two disagree.
//
//   node scripts/build-family-runbook-print.js           write the HTML
//   node scripts/build-family-runbook-print.js --check   exit 1 if it would change
// =============================================================================
'use strict';
const fs = require('fs');
const path = require('path');

const U = process.env.USERPROFILE || 'C:/Users/jeffl';
const MD = path.join(U, 'iCloudDrive', 'HCC-Archive', 'FAMILY_RUNBOOK.md');
const HTML = path.join(__dirname, '..', 'docs', 'projects', 'FAMILY_RUNBOOK_PRINT.html');
const A = '<!-- BODY: generated from HCC-Archive\\FAMILY_RUNBOOK.md by scripts/build-family-runbook-print.js - do not hand-edit -->';
const Z = '<!-- /BODY -->';

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function inline(t) {
  const codes = [];
  t = esc(t).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + codes[i] + '</code>');
}

function render(md) {
  const L = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const isBlockStart = (l) => /^(#{1,3} |> ?|>$|- |\d+\. |\||---$)/.test(l) || l.trim() === '';
  while (i < L.length) {
    const l = L[i];
    if (l.trim() === '') { i++; continue; }
    if (l === '---') { out.push('<hr>'); i++; continue; }
    const h = l.match(/^(#{1,3}) (.*)$/);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (l.startsWith('>')) {
      const groups = [[]];
      while (i < L.length && L[i].startsWith('>')) {
        const t = L[i].replace(/^> ?/, '');
        if (t === '') groups.push([]); else groups[groups.length - 1].push(t);
        i++;
      }
      for (const g of groups.filter((x) => x.length)) {
        const big = g[0].match(/^### (.*)$/);
        out.push(big ? `<blockquote class="big">${inline(big[1])}</blockquote>` : `<blockquote>${inline(g.join(' '))}</blockquote>`);
      }
      continue;
    }
    if (l.startsWith('|')) {
      const rows = [];
      while (i < L.length && L[i].startsWith('|')) rows.push(L[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
      out.push('<table><thead><tr>' + cells(rows[0]).map((c) => `<th>${c}</th>`).join('') + '</tr></thead><tbody>');
      rows.slice(2).forEach((r) => out.push('<tr>' + cells(r).map((c) => `<td>${c}</td>`).join('') + '</tr>'));
      out.push('</tbody></table>');
      continue;
    }
    const li = l.match(/^(- |\d+\. )/);
    if (li) {
      const tag = li[1] === '- ' ? 'ul' : 'ol';
      const items = [];
      while (i < L.length && /^(- |\d+\. )/.test(L[i])) {
        let t = L[i++].replace(/^(- |\d+\. )/, '');
        while (i < L.length && /^\s+\S/.test(L[i])) t += ' ' + L[i++].trim();
        items.push(t);
      }
      out.push(`<${tag}>`, ...items.map((t) => `<li>${inline(t)}</li>`), `</${tag}>`);
      continue;
    }
    const para = [l.trim()];
    i++;
    while (i < L.length && !isBlockStart(L[i])) para.push(L[i++].trim());
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

const html = fs.readFileSync(HTML, 'utf8');
let a = html.indexOf(A), z = html.indexOf(Z);
let head, tail;
if (a >= 0 && z > a) { head = html.slice(0, a); tail = html.slice(z + Z.length); }
else {
  // First run only: the hand-converted body runs from <h1> to the footer.
  a = html.indexOf('<h1>'); z = html.indexOf('<div class="foot">');
  if (a < 0 || z < a) { console.error('cannot find the body in ' + HTML); process.exit(2); }
  head = html.slice(0, a); tail = '\n' + html.slice(z);
}
const next = head + A + '\n' + render(fs.readFileSync(MD, 'utf8')) + '\n' + Z + tail;

if (process.argv.includes('--check')) {
  if (next === html) { console.log('PRINT HTML MATCHES THE MASTER'); process.exit(0); }
  console.log('PRINT HTML IS STALE vs ' + MD + '\nFix: node scripts/build-family-runbook-print.js');
  process.exit(1);
}
fs.writeFileSync(HTML, next);
console.log('wrote ' + HTML);
