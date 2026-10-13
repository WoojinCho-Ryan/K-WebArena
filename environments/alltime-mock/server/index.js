const express = require('express');
const cors = require('cors');
const path = require('path');
const { init } = require('./db');
const { router: authRouter } = require('./routes/auth');
const benchmarkRouter = require('./routes/benchmark');

const app = express();
const PORT = process.env.PORT || 5173;

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/benchmark', benchmarkRouter);

// Serve React build (SPA)
const staticDir = path.join(__dirname, 'static');
app.use(express.static(staticDir));
app.get('*', (req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

init()
  .then(() => {
    app.listen(PORT, () => console.log(`Alltime server running on port ${PORT}`));
  })
  .catch(err => {
    console.error('DB init failed:', err);
    process.exit(1);
  });
