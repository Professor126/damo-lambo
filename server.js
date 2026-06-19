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

// Serve public directory
app.use(express.static(path.join(__dirname, 'public')));

// Serve lambo4k frames directory
app.use('/lambo4k', express.static(path.join(__dirname, 'lambo4k')));

// Endpoint for colors JSON
app.get('/lambo4k_colors.json', (req, res) => {
  res.sendFile(path.join(__dirname, 'lambo4k_colors.json'));
});

// Fallback middleware to serve index.html for any unmatched routes
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`  LAMBORGHINI HURACÁN SCROLLYTELLING RUNNING AT:   `);
  console.log(`  http://localhost:${PORT}                        `);
  console.log(`  Happy 29th Birthday, Damo!                      `);
  console.log(`==================================================`);
});
