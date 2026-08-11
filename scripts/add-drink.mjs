#!/usr/bin/env node
/**
 * Writes new drink entries into data/menu.json so nobody has to hand-edit JSON.
 *
 *   npm run drinks:add -- "Peach Green Tea"
 *   npm run drinks:add -- "Peach Green Tea" "Blueberry Matcha" "Ube Latte"
 *   npm run drinks:add -- --hero --category=matcha "Ube Matcha"
 *   npm run drinks:add -- --category=matcha,tea --tag="Back for summer" "Yuzu Matcha"
 *
 * It only touches the `drinks` list. Everything else in the file is left alone.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MENU = resolve(root, 'data/menu.json');

const argv = process.argv.slice(2);
const names = [];
const opts = { category: [], tag: '', blurb: '', hero: false };

for (const arg of argv) {
  if (arg === '--hero') opts.hero = true;
  else if (arg.startsWith('--category=')) {
    opts.category = arg.slice(11).split(',').map((s) => s.trim()).filter(Boolean);
  } else if (arg.startsWith('--tag=')) opts.tag = arg.slice(6);
  else if (arg.startsWith('--blurb=')) opts.blurb = arg.slice(8);
  else if (arg.startsWith('--')) {
    console.error(`\n  Don't know the option ${arg}.\n`);
    process.exit(1);
  } else names.push(arg);
}

if (!names.length) {
  console.log(`
  Add one or more drinks to the menu.

    npm run drinks:add -- "Peach Green Tea"
    npm run drinks:add -- "Peach Green Tea" "Blueberry Matcha"
    npm run drinks:add -- --hero --category=matcha "Ube Matcha"

  Options
    --hero              add it to the pouring sequence at the top of the page
    --category=a,b      filter categories (chips build themselves)
    --tag="…"           the small line under the blurb
    --blurb="…"         the description; otherwise a placeholder is left for you
`);
  process.exit(0);
}

/** "Peach Green Tea" → "peach-green-tea", which is also the photo filename. */
const toId = (name) =>
  String(name)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const raw = readFileSync(MENU, 'utf8');
let menu;
try {
  menu = JSON.parse(raw);
} catch (err) {
  console.error(`\n  Could not read data/menu.json — ${err.message}\n`);
  process.exit(1);
}
menu.drinks = Array.isArray(menu.drinks) ? menu.drinks : [];

/**
 * Find the `drinks: [ … ]` block in the raw text.
 *
 * New entries are spliced straight into the file rather than the whole thing
 * being re-serialised, so adding one drink shows up as one drink in the diff.
 * Re-serialising reformatted every list in the file and buried the change.
 */
function drinksArrayBounds(text) {
  const key = text.search(/"drinks"\s*:\s*\[/);
  if (key === -1) return null;
  const open = text.indexOf('[', key);

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === '[' || c === '{') depth += 1;
    else if (c === ']' || c === '}') {
      depth -= 1;
      if (depth === 0) return { open, close: i };
    }
  }
  return null;
}

/** Serialise one drink in the house style: short lists stay on one line. */
function formatDrink(drink, pad = '    ') {
  const inner = `${pad}  `;
  const lines = Object.entries(drink).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  return `${pad}{\n${lines.join(',\n')}\n${pad}}`;
}

const existing = new Set(menu.drinks.map((d) => d.id));
const added = [];
const skipped = [];

for (const name of names) {
  const id = toId(name);
  if (!id) {
    skipped.push(`"${name}" — could not make an id from that name`);
    continue;
  }
  if (existing.has(id)) {
    skipped.push(`"${name}" — ${id} is already on the menu`);
    continue;
  }

  // Field order matches the drinks already in the file, so the diff reads well.
  const drink = { id, name };
  if (opts.category.length) drink.category = opts.category;
  drink.blurb = opts.blurb || `TODO: describe ${name}.`;
  if (opts.tag) drink.tag = opts.tag;
  drink.available = true;
  drink.hero = opts.hero;

  menu.drinks.push(drink);
  existing.add(id);
  added.push(drink);
}

if (added.length) {
  const bounds = drinksArrayBounds(raw);
  if (!bounds) {
    console.error('\n  Could not find the "drinks" list in data/menu.json.\n');
    process.exit(1);
  }

  const before = raw.slice(0, bounds.close);
  const after = raw.slice(bounds.close);
  const hasEntries = /[^\s[]/.test(raw.slice(bounds.open + 1, bounds.close));
  const entries = added.map((d) => formatDrink(d)).join(',\n');

  // Keep the existing indentation of the closing bracket.
  const trimmed = before.replace(/\s*$/, '');
  const text = `${trimmed}${hasEntries ? ',' : ''}\n${entries}\n  ${after}`;

  writeFileSync(MENU, text, 'utf8');

  try {
    JSON.parse(readFileSync(MENU, 'utf8'));
  } catch (err) {
    writeFileSync(MENU, raw, 'utf8'); // put it back rather than leave it broken
    console.error(`\n  Aborted: the edit would have broken the JSON — ${err.message}\n`);
    process.exit(1);
  }
}

console.log('');
skipped.forEach((s) => console.log(`  · skipped ${s}`));

for (const drink of added) {
  const photo = `public/images/drinks/${drink.id}.webp`;
  const have = existsSync(resolve(root, photo));
  console.log(`  ✓ added ${drink.name}`);
  console.log(`      ${have ? 'photo found' : 'NEEDS PHOTO'} → ${photo}`);
}

if (added.length) {
  const missing = added.filter((d) => !existsSync(resolve(root, `public/images/drinks/${d.id}.webp`)));
  console.log(`\n  ${added.length} added to data/menu.json.`);
  if (missing.length) {
    console.log(`  Save ${missing.length} photo${missing.length > 1 ? 's' : ''}, then run: npm run check`);
  } else {
    console.log('  Run: npm run check');
  }
  if (opts.blurb === '') console.log('  Replace the TODO blurbs with real wording.');
  console.log('');
} else {
  console.log('\n  Nothing added.\n');
}
