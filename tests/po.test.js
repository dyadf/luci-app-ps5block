// SPDX-License-Identifier: MIT
//
// Checks that every _('...') string in the LuCI view (and the menu title) is
// present in po/templates/ps5block.pot and translated in po/ru/ps5block.po,
// with matching %s / %d placeholders. Reports unused catalog entries too.
//
//   node tests/po.test.js
'use strict';
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(dir, 'htdocs/luci-static/resources/view/ps5block/main.js'), 'utf8');

const ids = new Set();
const re = /_\(\s*'((?:[^'\\]|\\.)*)'\s*[,)]/g;
let m;
while ((m = re.exec(js))) ids.add(m[1].replace(/\\(.)/g, '$1'));
const menu = JSON.parse(fs.readFileSync(path.join(dir, 'root/usr/share/luci/menu.d/luci-app-ps5block.json'), 'utf8'));
for (const k in menu) if (menu[k].title) ids.add(menu[k].title);

function unq(s) {
	return s.trim().split('\n').map(x => x.trim().slice(1, -1)).join('')
		.replace(/\\(["\\n])/g, (a, c) => c === 'n' ? '\n' : c);
}
function po(f) {
	const out = new Map();
	for (const b of fs.readFileSync(f, 'utf8').split(/\n\s*\n/)) {
		const mi = b.match(/^msgid ((?:".*"\n?)+)/m), ms = b.match(/^msgstr ((?:".*"\n?)+)/m);
		if (mi) out.set(unq(mi[1]), ms ? unq(ms[1]) : '');
	}
	out.delete('');
	return out;
}
const fmt = s => (s.match(/%[sd]/g) || []).join();

let failed = 0;
for (const f of ['po/templates/ps5block.pot', 'po/ru/ps5block.po']) {
	const p = po(path.join(dir, f));
	const missing = [...ids].filter(i => !p.has(i));
	const unused = [...p.keys()].filter(i => !ids.has(i));
	const untranslated = f.endsWith('.po') ? [...ids].filter(i => p.has(i) && !p.get(i)) : [];
	const badFmt = f.endsWith('.po') ? [...p].filter(([k, v]) => v && fmt(k) !== fmt(v)).map(([k]) => k) : [];
	console.log(`${f}: ${p.size} entries, ${ids.size} used`);
	for (const [label, list, fatal] of [['missing', missing, true], ['untranslated', untranslated, true],
		['placeholder mismatch', badFmt, true], ['unused (harmless)', unused, false]]) {
		if (!list.length) continue;
		console.log(`  ${fatal ? 'FAIL' : 'note'} ${label}: ${list.length}`);
		list.forEach(s => console.log('       - ' + s.slice(0, 110)));
		if (fatal) failed++;
	}
}
console.log(failed ? 'po tests failed' : 'po tests passed');
process.exitCode = failed ? 1 : 0;
