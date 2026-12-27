const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { seedDatabase } = require('./seed');

// Ensure SQLite schema is initialized & seeded on first launch
seedDatabase({ force: false });

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'NEXGILE FactoryIQ API', timestamp: new Date().toISOString() });
});

// Mount REST API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/production', require('./routes/production'));
app.use('/api/quality', require('./routes/quality'));
app.use('/api/supply-chain', require('./routes/supplyChain'));
app.use('/api/after-sales', require('./routes/afterSales'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/users', require('./routes/users'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/search', require('./routes/search'));

// Serve built frontend when present (for single-port production localhost run)
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Central error handler
app.use((err, _req, res, _next) => {
  console.error('[FactoryIQ API Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`NEXGILE FactoryIQ API running at http://localhost:${PORT}`);
});
