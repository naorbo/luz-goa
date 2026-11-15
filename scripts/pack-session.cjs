const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execSync } = require('child_process');

function packSession() {
  const sessionDir = path.resolve('.wa-luz-session');
  if (!fs.existsSync(sessionDir)) {
    throw new Error('Session directory .wa-luz-session not found!');
  }

  const credsPath = path.join(sessionDir, 'creds.json');
  if (!fs.existsSync(credsPath)) {
    throw new Error('creds.json not found in .wa-luz-session!');
  }

  // 1. Pack creds.json alone (Ultra lightweight ~1.8 KB - Fits anywhere without bash ARG_MAX issues)
  const credsContent = fs.readFileSync(credsPath, 'utf8');
  const credsB64 = Buffer.from(credsContent).toString('base64');
  const credsB64File = path.resolve('.wa-luz-creds.b64');
  fs.writeFileSync(credsB64File, credsB64);

  // 2. Pack full slim archive as backup
  const slimDir = path.resolve('.wa-luz-session-slim');
  if (fs.existsSync(slimDir)) fs.rmSync(slimDir, { recursive: true, force: true });
  fs.mkdirSync(slimDir, { recursive: true });

  const allFiles = fs.readdirSync(sessionDir);
  for (const f of allFiles) {
    if (f.startsWith('app-state-sync-version')) continue;
    fs.copyFileSync(path.join(sessionDir, f), path.join(slimDir, f));
  }

  const tarPath = path.resolve('.wa-luz-session.tar.gz');
  execSync(`tar -czf "${tarPath}" -C "${slimDir}" .`);
  const tarBuf = fs.readFileSync(tarPath);
  const b64 = tarBuf.toString('base64');
  const b64File = path.resolve('.wa-luz-session.b64');
  fs.writeFileSync(b64File, b64);

  fs.rmSync(tarPath, { force: true });
  fs.rmSync(slimDir, { recursive: true, force: true });

  console.log(`\n============================================================`);
  console.log(`✅ [RECOMMENDED] Ultra-light Creds string (1.8 KB):`);
  console.log(`   File: ${credsB64File}`);
  console.log(`   Environment Variable: LUZ_WA_CREDS_B64`);
  console.log(`   (Fits in ANY cloud provider without 'argument list too long' error)`);
  console.log(`------------------------------------------------------------`);
  console.log(`✅ Slim full session archive (54 KB):`);
  console.log(`   File: ${b64File}`);
  console.log(`============================================================\n`);

  return { credsB64, b64 };
}

packSession();
