'use strict';
// Cache policy for what this server serves. There is no build step (no hashed file names), so everything except
// /assets is revalidated on each visit (ETag -> cheap 304). /assets (portraits, icons, svgs) is cached for 7 days.
const path = require('node:path');

const ASSET_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const CACHE_CONTROL_REVALIDATE = 'no-cache';
const CACHE_CONTROL_ASSETS = `public, max-age=${ASSET_MAX_AGE_SECONDS}`;

// express.static `setHeaders` hook. `filePath` is the absolute path on disk, `publicDir` the static root.
function staticCacheHeaders(publicDir) {
  const assetsPrefix = path.join(path.resolve(publicDir), 'assets') + path.sep;
  return (res, filePath) => {
    res.setHeader('Cache-Control', filePath.startsWith(assetsPrefix) ? CACHE_CONTROL_ASSETS : CACHE_CONTROL_REVALIDATE);
  };
}

function noStore(req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

module.exports = { staticCacheHeaders, noStore, CACHE_CONTROL_REVALIDATE, CACHE_CONTROL_ASSETS };
