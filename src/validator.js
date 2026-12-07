export const MAX_ENTRIES = 500;

const STATES = {
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh',
  AS: 'Assam', BR: 'Bihar', CH: 'Chandigarh', CG: 'Chhattisgarh',
  DD: 'Dadra and Nagar Haveli and Daman and Diu', DL: 'Delhi', GA: 'Goa',
  GJ: 'Gujarat', HR: 'Haryana', HP: 'Himachal Pradesh',
  JK: 'Jammu and Kashmir', JH: 'Jharkhand', KA: 'Karnataka', KL: 'Kerala',
  LA: 'Ladakh', LD: 'Lakshadweep', MP: 'Madhya Pradesh', MH: 'Maharashtra',
  MN: 'Manipur', ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OD: 'Odisha',
  PB: 'Punjab', PY: 'Puducherry', RJ: 'Rajasthan', SK: 'Sikkim',
  TN: 'Tamil Nadu', TS: 'Telangana', TR: 'Tripura', UP: 'Uttar Pradesh',
  UK: 'Uttarakhand', WB: 'West Bengal'
};

const COMPANY_TYPES = {
  PLC: 'Public Limited Company',
  PTC: 'Private Limited Company',
  OPC: 'One Person Company'
};

function createResult(raw) {
  const value = raw.trim().toUpperCase();
  return {
    input: raw,
    normalized: value,
    valid: false,
    entityType: 'Unknown',
    listing: '—',
    state: '—',
    year: '—',
    companyType: '—',
    registration: '—',
    errors: []
  };
}

/**
 * Checks identifier structure only. It does not query MCA or verify registration.
 */
export function validateIdentifier(raw) {
  const value = raw.trim().toUpperCase();
  const base = createResult(raw);

  if (!value) return { ...base, errors: ['Enter an identifier.'] };

  if (value.includes('-') || /^[A-Z]{3}\d{4}$/.test(value)) {
    const errors = [];
    const [letters = '', digits = ''] = value.split('-');
    if (!/^[A-Z]{3}$/.test(letters)) {
      errors.push('LLPIN must start with exactly three letters (A–Z).');
    }
    if (value.split('-').length !== 2) {
      errors.push('LLPIN must contain one hyphen between the letter and digit segments.');
    }
    if (!/^\d{4}$/.test(digits)) {
      errors.push('LLPIN must end with exactly four digits (0–9).');
    }
    if (errors.length) return { ...base, entityType: 'LLP', errors };

    return {
      ...base,
      valid: true,
      entityType: 'LLP',
      listing: 'Not encoded in LLPIN',
      state: 'Not encoded in LLPIN',
      year: 'Not encoded in LLPIN',
      companyType: 'Limited Liability Partnership',
      registration: digits,
      note: 'Format check only; MCA registration has not been verified.'
    };
  }

  if (value.length !== 21) {
    return {
      ...base,
      errors: [`CIN must contain exactly 21 characters; received ${value.length}.`]
    };
  }

  if (!/^[LU]$/.test(value[0])) {
    base.errors.push('Character 1 must be L (listed) or U (unlisted).');
  }
  if (!/^\d{5}$/.test(value.slice(1, 6))) {
    base.errors.push('Characters 2–6 must be five digits (industry code).');
  }

  const stateCode = value.slice(6, 8);
  if (!/^[A-Z]{2}$/.test(stateCode)) {
    base.errors.push('Characters 7–8 must be a two-letter state code.');
  } else if (!STATES[stateCode]) {
    base.errors.push(`Unrecognized state code "${stateCode}".`);
  }

  const yearCode = value.slice(8, 12);
  if (!/^\d{4}$/.test(yearCode)) {
    base.errors.push('Characters 9–12 must be a four-digit incorporation year.');
  } else {
    const year = Number(yearCode);
    if (year < 1850 || year > new Date().getFullYear()) {
      base.errors.push(`Incorporation year must be between 1850 and ${new Date().getFullYear()}.`);
    }
  }

  const categoryCode = value.slice(12, 15);
  if (!/^[A-Z]{3}$/.test(categoryCode)) {
    base.errors.push('Characters 13–15 must be a three-letter company category code.');
  }
  if (!/^\d{6}$/.test(value.slice(15, 21))) {
    base.errors.push('Characters 16–21 must be a six-digit registration number.');
  }

  if (base.errors.length) return { ...base, entityType: 'Company' };

  return {
    ...base,
    valid: true,
    entityType: 'Company',
    listing: value[0] === 'L' ? 'Listed' : 'Unlisted',
    state: STATES[stateCode],
    year: yearCode,
    companyType: COMPANY_TYPES[categoryCode] || `Unmapped code (${categoryCode})`,
    registration: value.slice(15, 21),
    note: 'Structural format check only; codes and MCA registration have not been independently verified.'
  };
}

export function countNonEmptyLines(text) {
  return text.split(/\r?\n/).filter((line) => line.trim()).length;
}

export function validateBulk(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > MAX_ENTRIES) {
    throw new RangeError(`A maximum of ${MAX_ENTRIES} non-empty entries can be checked at once.`);
  }

  const unique = [];
  const seen = new Set();
  for (const line of lines) {
    const key = line.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(line);
    }
  }

  return {
    total: lines.length,
    results: unique.map(validateIdentifier),
    duplicates: lines.length - unique.length
  };
}
