import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json());

// API health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'CareerOrbit AI Portal',
    timestamp: new Date().toISOString()
  });
});

// Serve static files from 'dist' (Vite build output)
const distPath = path.join(__dirname, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
}

// Also serve root static files
app.use(express.static(__dirname));

// HTML routes
app.get('/portal', (req, res) => {
  const portalPath = path.join(__dirname, 'portal.html');
  if (fs.existsSync(portalPath)) {
    res.sendFile(portalPath);
  } else {
    res.redirect('/');
  }
});

// SPA fallback for all remaining routes
app.get('*', (req, res) => {
  const distIndex = path.join(__dirname, 'dist', 'index.html');
  if (fs.existsSync(distIndex)) {
    res.sendFile(distIndex);
  } else {
    res.sendFile(path.join(__dirname, 'index.html'));
  }
});

// Start server listening on 0.0.0.0
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ CareerOrbit AI server running on http://0.0.0.0:${PORT}`);
});
