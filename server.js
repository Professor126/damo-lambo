const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Disable caching for local development
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

// Serve static files from the root directory
app.use(express.static(__dirname));

// Fallback middleware to serve index.html for any unmatched routes
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`  LAMBORGHINI HURACÁN SCROLLYTELLING RUNNING AT:   `);
  console.log(`  http://localhost:${PORT}                        `);
  console.log(`  Happy 29th Birthday, Damo!                      `);
  console.log(`==================================================`);
});
