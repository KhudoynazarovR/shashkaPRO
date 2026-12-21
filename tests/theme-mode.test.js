'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const theme = fs.readFileSync(path.join(__dirname, '..', 'theme.js'), 'utf8');
const menu = fs.readFileSync(path.join(__dirname, '..', 'menu.js'), 'utf8');
function boot(initial = {}, platform, tg = 'dark', blocked = false) {
  const data = {...initial}, styles = {}, events = {};
  const attrs = {};
  const document = {
    documentElement: {setAttribute(k,v) {attrs[k]=v;}},
    head: {appendChild(n) { styles[n.id] = n; n.parentNode = this; }},
    createElement() {return {};}, addEventListener() {}, querySelectorAll() {return [];},
    body: {nodeType: 1, tagName: 'BODY', hasAttribute() {return true;}, getElementsByTagName() {return [];}}
  };
  const window = {spPlatformTheme: platform, addEventListener() {}, Telegram: {WebApp: {
    colorScheme: tg, onEvent(k, f) {events[k] = f;}, isVersionAtLeast() {return false;}
  }}};
  const localStorage = {getItem(k) {if (blocked) throw Error('blocked'); return data[k] || null;}, setItem(k,v) {if (blocked) throw Error('blocked'); data[k] = String(v);}};
  vm.runInNewContext(theme, {window, document, localStorage, Telegram: window.Telegram,
    MutationObserver: class {observe() {} disconnect() {}}, setTimeout() {}, setInterval() {}});
  return {data, window, attrs, css: () => styles.spThemeCss.textContent, events};
}
test('Samarqand background persists across day/night and reload', () => {
  let h = boot({spTheme:'e', spThUser:'1'});
  const before = h.css();
  assert.match(before, /#121c63/);
  h.window.spThemeToggle();
  assert.equal(h.data.spTheme, 'e');
  assert.equal(h.window.spThemeMode(), 'light');
  assert.equal(h.css(), before);
  h = boot(h.data);
  assert.equal(h.window.spThemeMode(), 'light');
  h.window.spThemeToggle();
  assert.equal(h.window.spThemeMode(), 'dark');
  assert.equal(h.css(), before);
  assert.equal(h.data.spTheme, 'e');
});
test('Every dark background is independent of mode', () => {
  for (const k of ['w','e','a','b','c']) {
    const h = boot({spTheme:k, spThUser:'1'}), before = h.css();
    h.window.spThemeSet('d');
    assert.equal(h.data.spTheme,k);
    assert.equal(h.css(),before);
    h.window.spThemeSet('auto');
    assert.equal(h.data.spTheme,k);
    assert.equal(h.css(),before);
  }
});
test('Platform background is not overwritten by toggle', () => {
  const h = boot({},'e');
  h.window.spThemeToggle();
  assert.equal(h.data.spTheme,undefined);
  assert.match(h.css(),/#121c63/);
});
test('Legacy auto follows Telegram without losing platform background', () => {
  const h = boot({spTheme:'auto', spThUser:'1'},'e','light');
  assert.equal(h.window.spThemeMode(),'auto');
  assert.match(h.css(),/#121c63/);
  h.window.spThemeToggle();
  assert.equal(h.window.spThemeMode(),'dark');
  assert.match(h.css(),/#121c63/);
});
test('Changing background preserves current mode', () => {
  const h = boot({spTheme:'d',spThUser:'1'},'e');
  h.window.spThemeSet('b');
  assert.equal(h.data.spTheme,'b');
  assert.equal(h.window.spThemeMode(),'light');
});
test('Menu toggle delegates without writing background storage', () => {
  new vm.Script(menu);
  const snippet = menu.match(/window\.mnTheme = function \(\) \{[\s\S]*?\n  \};/);
  assert.ok(snippet);
  let toggles=0,renders=0;
  const window={spThemeToggle(){toggles++;}};
  vm.runInNewContext(snippet[0],{window,render(){renders++;}});
  window.mnTheme();
  assert.equal(toggles,1);
  assert.equal(renders,1);
});

test('Samarqand explicitly paints the menu panel, not just home', () => {
  const h = boot({spTheme:'w',spThUser:'1'});
  h.window.spThemeSet('e');
  assert.match(h.css(), /#mnPanel#mnPanel[^}]*#121c63/);
  assert.ok(!h.css().includes('wood.webp'));
});
test('Background selection works in session even when storage is blocked', () => {
  const h = boot({},undefined,'dark',true);
  h.window.spThemeSet('e');
  assert.match(h.css(), /#121c63/);
  h.window.spThemeToggle();
  assert.equal(h.window.spThemeMode(),'light');
  assert.match(h.css(), /#121c63/);
});

test('Classic PRO mode tracks toggle and reload independently of background', () => {
  let h = boot({spTheme:'e',spThUser:'1'});
  assert.equal(h.attrs['data-classic-mode'],'dark');
  h.window.spThemeToggle();
  assert.equal(h.attrs['data-classic-mode'],'light');
  assert.equal(h.data.spTheme,'e');
  h=boot(h.data);
  assert.equal(h.attrs['data-classic-mode'],'light');
  h.window.spThemeToggle();
  assert.equal(h.attrs['data-classic-mode'],'dark');
});
