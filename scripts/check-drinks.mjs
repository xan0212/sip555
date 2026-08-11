#!/usr/bin/env node
/**
 * Checks the menu against the photos on disk.
 *
 * Runs before every build, so a typo in an id or a missing photograph stops
 * the build with a sentence you can act on, rather than shipping a card with
 * a broken image in it.
 *
 *   npm run check
 */

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MENU = resolve(root, 'data/menu.json');
const PHOTOS = resolve(root, 'public/images/drinks');

const errors = [];
const warnings = [];
const notes = [];

let menu;
try {
  menu = JSON.parse(readFileSync(MENU, 'utf8'));
} catch (err) {
  console.error(`\n  data/menu.json is not valid JSON.\n  ${err.message}\n`);
  console.error('  A stray comma after the last item is the usual cause.\n');
  process.exit(1);
}

const drinks = Array.isArray(menu.drinks) ? menu.drinks : [];
if (!drinks.length) errors.push('data/menu.json has no drinks.');

const onDisk = existsSync(PHOTOS)
  ? readdirSync(PHOTOS).filter((f) => f.endsWith('.webp'))
  : [];
const used = new Set();
const seen = new Map();

drinks.forEach((drink, i) => {
  const where = drink.id || drink.name || `entry ${i + 1}`;

  // --- the three things every drink needs ---------------------------------
  if (!drink.id) {
    errors.push(`${where}: no "id". It must match the photo filename.`);
  } else {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(drink.id)) {
      errors.push(
        `${where}: id "${drink.id}" should be lowercase words joined by hyphens, ` +
          'because it is also the filename.'
      );
    }
    if (seen.has(drink.id)) {
      errors.push(`${where}: id "${drink.id}" is already used by entry ${seen.get(drink.id)}.`);
    }
    seen.set(drink.id, i + 1);
  }

  if (!drink.name) errors.push(`${where}: no "name".`);
  if (!drink.blurb) warnings.push(`${where}: no "blurb" — the detail panel will be empty.`);

  // --- the photograph -----------------------------------------------------
  if (drink.id) {
    const file = `${drink.id}.webp`;
    used.add(file);
    if (!onDisk.includes(file)) {
      const hidden = drink.available === false;
      const line = `${where}: no photo at public/images/drinks/${file}`;
      if (hidden) notes.push(`${line} (hidden, so nothing is broken yet)`);
      else errors.push(line);
    }
  }

  // --- hero drinks --------------------------------------------------------
  if (drink.hero) {
    if (drink.available === false) {
      warnings.push(`${where}: hero:true but available:false, so it will not pour.`);
    }
    if (drink.fillTo !== undefined) {
      const n = Number(drink.fillTo);
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        errors.push(`${where}: fillTo should be a percentage between 0 and 100.`);
      }
    }
    if (drink.tones) {
      for (const key of ['dark', 'mid', 'lite']) {
        if (!/^#[0-9a-fA-F]{6}$/.test(drink.tones[key] || '')) {
          errors.push(`${where}: tones.${key} should be a colour like "#A7A438".`);
        }
      }
    }
    const note = drink.heroBlurb || drink.blurb || '';
    if (note.length > 190) {
      warnings.push(
        `${where}: the pouring blurb is ${note.length} characters. Over about 190 it ` +
          'can push a beat past one screen. Add a shorter "heroBlurb".'
      );
    }
  }

  // --- categories ---------------------------------------------------------
  if (drink.category && !Array.isArray(drink.category)) {
    errors.push(`${where}: "category" must be a list, like ["matcha"].`);
  }
});

// --- categories without a friendly label -----------------------------------
const labels = menu.categoryLabels || {};
const categories = [...new Set(drinks.flatMap((d) => (Array.isArray(d.category) ? d.category : [])))];
categories
  .filter((c) => !labels[c])
  .forEach((c) =>
    warnings.push(`category "${c}" has no label — its chip will read "${c}". Add one to categoryLabels.`)
  );

// --- photos nobody is using ------------------------------------------------
onDisk.filter((f) => !used.has(f)).forEach((f) => notes.push(`unused photo: ${f}`));

// --- report ----------------------------------------------------------------
const hero = drinks.filter((d) => d.hero && d.available !== false);
const live = drinks.filter((d) => d.available !== false);

const list = (items, mark) => items.forEach((m) => console.log(`  ${mark} ${m}`));

console.log('');
if (notes.length) list(notes, '·');
if (warnings.length) list(warnings, '!');
if (errors.length) list(errors, '✗');

if (errors.length) {
  console.log(`\n  ${errors.length} problem${errors.length > 1 ? 's' : ''} to fix.\n`);
  process.exit(1);
}

console.log(
  `  ✓ ${live.length} drink${live.length === 1 ? '' : 's'} on the menu, ` +
    `${hero.length} in the pour, every photo present.\n`
);
