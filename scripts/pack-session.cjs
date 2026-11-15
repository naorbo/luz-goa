const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function packSession() {
  const sessionDir = path.resolve('.wa-luz-session');
  if (!fs.existsSync(sessionDir)) {
    throw new Error('Session directory .wa-luz-session not found!');
  }
  const tarPath = path.resolve('.wa-luz-session.tar.gz');
  execSync(`tar -czf "${tarPath}" -C "${sessionDir}" .`);
  const tarBuf = fs.readFileSync(tarPath);
  const b64 = tarBuf.toString('base64');
  const b64File = path.resolve('.wa-luz-session.b64');
  fs.writeFileSync(b64File, b64);
  fs.rmSync(tarPath, { force: true });
  console.log(`✅ Session packed successfully to: ${b64File} (${Math.round(b64.length / 1024)} KB)`);
  return b64;
}

packSession();
