'use strict';
// Strips connection secrets (URL, user, password, host) from anything that may be logged.

function secretsOf(databaseUrl) {
  const secrets = [databaseUrl];
  try {
    const u = new URL(databaseUrl);
    for (const part of [u.password, decodeURIComponent(u.password), u.username, u.hostname]) {
      if (part && part.length >= 3) secrets.push(part);
    }
  } catch {
    // Not a parseable URL: only the raw string is masked.
  }
  return secrets.filter(Boolean);
}

function createSanitizer(databaseUrl) {
  const secrets = databaseUrl ? secretsOf(databaseUrl) : [];
  return function sanitize(text) {
    let out = String(text === undefined || text === null ? '' : text);
    for (const s of secrets) out = out.split(s).join('***');
    // Any leftover connection string, whatever its credentials.
    return out.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgres://***');
  };
}

// Short, safe description of a DB error for logs.
function describeDbError(err, sanitize) {
  const code = err && err.code ? ` [${err.code}]` : '';
  return `${sanitize(err && err.message)}${code}`;
}

module.exports = { createSanitizer, describeDbError };
