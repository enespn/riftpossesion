// Copies the socket.io browser client matching the installed server version into public/vendor/.
// Re-run (npm run vendor:socketio) and commit whenever socket.io is upgraded.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'node_modules', 'socket.io', 'client-dist', 'socket.io.min.js');
const destDir = path.join(root, 'public', 'vendor');
const dest = path.join(destDir, 'socket.io.min.js');
const { version } = require(path.join(root, 'node_modules', 'socket.io', 'package.json'));

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log(`Vendored socket.io client ${version} -> ${path.relative(root, dest)}`);
