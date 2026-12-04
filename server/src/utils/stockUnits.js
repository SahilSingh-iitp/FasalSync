const unitToKg = new Map([
  ['kg', 1], ['kilogram', 1], ['kilograms', 1],
  ['quintal', 100], ['quintals', 100],
  ['tonne', 1000], ['tonnes', 1000], ['metric ton', 1000], ['metric tons', 1000],
]);

export function normalizeUnit(unit) {
  return String(unit || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}

export function convertQuantity(quantity, fromUnit, toUnit) {
  const amount = Number(quantity);
  const source = normalizeUnit(fromUnit);
  const target = normalizeUnit(toUnit);
  if (!Number.isFinite(amount) || amount < 0 || !source || !target) return null;
  if (source === target) return amount;
  const sourceFactor = unitToKg.get(source);
  const targetFactor = unitToKg.get(target);
  if (!sourceFactor || !targetFactor) return null;
  return amount * sourceFactor / targetFactor;
}

const aliases = new Map([
  ['tomatoes', 'tomato'], ['potatoes', 'potato'], ['onions', 'onion'],
  ['mangoes', 'mango'], ['bananas', 'banana'], ['beans', 'bean'], ['peas', 'pea'],
]);
const descriptors = new Set([
  'fresh', 'red', 'white', 'green', 'yellow', 'baby', 'heirloom', 'basmati',
  'whole', 'hill', 'robusta', 'alphonso', 'premium', 'organic',
]);

function cropTokens(crop) {
  return new Set(String(crop || '').trim().toLocaleLowerCase().split(/\s+/)
    .filter(Boolean).map((token) => aliases.get(token) || token));
}

export function cropsCompatible(requested, offered) {
  const requestedTokens = cropTokens(requested);
  const offeredTokens = cropTokens(offered);
  if (requestedTokens.size === 0 || offeredTokens.size === 0) return false;
  if (sameSet(requestedTokens, offeredTokens)) return true;
  if (isDescriptorVariant(requestedTokens, offeredTokens)) return true;
  return isDescriptorVariant(offeredTokens, requestedTokens);
}

function sameSet(first, second) {
  return first.size === second.size && [...first].every((value) => second.has(value));
}

function isDescriptorVariant(base, extended) {
  if (![...base].every((value) => extended.has(value))) return false;
  const extras = [...extended].filter((value) => !base.has(value));
  return extras.length > 0 && extras.every((value) => descriptors.has(value));
}
