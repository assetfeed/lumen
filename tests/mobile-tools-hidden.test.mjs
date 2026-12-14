import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// The appearance sheet module is imported lazily. On a fresh page load it can
// arrive after the chart is already painted, and the drawing tools must not
// show as a full-width block above the candles in that gap.
test('phone layout hides drawing tools left in the chart area until the user opens them', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const hide = css.search(/body\.embedded\[data-mobile=true\]:not\(\.mobile-tools-open\) \.workspace > \.chart-tools\s*\{\s*display:none;\s*\}/);
  assert.ok(hide >= 0, 'missing rule that hides in-flow tools on phones');
  // It must win over every earlier phone rule that shows the tools.
  const shows = [...css.matchAll(/body\.embedded\[data-mobile=true\] \.chart-tools\s*\{[^}]*\}/g)].map(m => m.index);
  assert.ok(shows.length > 0);
  for (const index of shows) assert.ok(index < hide, 'a later phone rule would show the tools again');
});
