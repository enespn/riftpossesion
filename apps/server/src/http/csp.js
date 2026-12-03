'use strict';
// Content-Security-Policy for the single-page client. The page loads nothing cross-origin.
// ws:/wss: are listed explicitly because older Safari does not match 'self' against WebSocket URLs.
// useDefaults is off: helmet's default adds upgrade-insecure-requests, which breaks plain-http localhost in Safari.
const CSP_DIRECTIVES = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'"],
  imgSrc: ["'self'", 'data:'],
  fontSrc: ["'self'"],
  connectSrc: ["'self'", 'ws:', 'wss:'],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  frameAncestors: ["'none'"],
  formAction: ["'self'"],
};

function cspOptions() {
  return { useDefaults: false, directives: CSP_DIRECTIVES };
}

module.exports = { CSP_DIRECTIVES, cspOptions };
