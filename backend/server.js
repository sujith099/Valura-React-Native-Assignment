const express = require('express');
const cors = require('cors');
const compression = require('compression');
const { v4: uuidv4 } = require('uuid');
const zlib = require('zlib');

const app = express();
const PORT = process.env.PORT || 4000;

// Allow cross-origin from local dev
app.use(cors());
// Use compression for REST; we'll manage SSE compression manually
app.use(compression());
app.use(express.json());

// --- In-memory market simulation state ---
const baseSymbols = ['AAPL', 'MSFT', 'GOOG', 'AMZN', 'TSLA', 'NVDA', 'META'];
const market = new Map();
const histories = new Map();
const orderBooks = new Map();

function initSymbol(symbol) {
  if (!market.has(symbol)) {
    const price = 100 + Math.random() * 200;
    market.set(symbol, { symbol, price, version: 1, lastUpdate: Date.now() });
    histories.set(symbol, [{ t: Date.now(), p: price }]);
    orderBooks.set(symbol, buildOrderBook(price));
  }
}

function buildOrderBook(mid) {
  const book = { bids: [], asks: [], version: 1 };
  for (let i = 0; i < 20; i++) {
    book.bids.push({ p: +(mid - Math.random() * 2).toFixed(2), q: Math.floor(50 + Math.random() * 200) });
    book.asks.push({ p: +(mid + Math.random() * 2).toFixed(2), q: Math.floor(50 + Math.random() * 200) });
  }
  book.bids.sort((a, b) => b.p - a.p);
  book.asks.sort((a, b) => a.p - b.p);
  return book;
}

baseSymbols.forEach(initSymbol);

// Simulate market ticks
setInterval(() => {
  const now = Date.now();
  for (const symbol of baseSymbols) {
    const entry = market.get(symbol);
    const vol = 0.5 + Math.random() * 3; // volatility
    const drift = (Math.random() - 0.5) * vol;
    const next = Math.max(1, +(entry.price + drift).toFixed(2));
    const version = entry.version + 1;
    market.set(symbol, { symbol, price: next, version, lastUpdate: now });
    const hist = histories.get(symbol) || [];
    hist.push({ t: now, p: next });
    if (hist.length > 500) hist.shift();
    histories.set(symbol, hist);
    orderBooks.set(symbol, buildOrderBook(next));
  }
}, 500);

// Helper: gzip+base64 for SSE payloads (client will decode)
function sseEncode(obj) {
  const json = JSON.stringify(obj);
  const gz = zlib.gzipSync(Buffer.from(json));
  return gz.toString('base64');
}

// SSE: streaming stock prices
app.get('/sse/prices', (req, res) => {
  const symbolsParam = (req.query.symbols || '').toString();
  const symbols = symbolsParam ? symbolsParam.split(',').map(s => s.trim().toUpperCase()) : baseSymbols;
  symbols.forEach(initSymbol);

  // SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    // Explicitly avoid general gzip for SSE stream; we manually compress payload
  });

  const clientId = uuidv4();
  res.write(`event: hello\n`);
  res.write(`id: ${clientId}\n`);
  res.write(`data: ${JSON.stringify({ ok: true, clientId })}\n\n`);
  res.write(`event: meta\n`);
  res.write(`data: ${JSON.stringify({ compressed: 'gzip-base64' })}\n\n`);

  let closed = false;
  req.on('close', () => { closed = true; });

  // Push updates at 250ms throttle
  const interval = setInterval(() => {
    if (closed) {
      clearInterval(interval);
      return;
    }
    const payload = symbols.map((s) => market.get(s));
    const encoded = sseEncode({ type: 'prices', data: payload });
    res.write(`event: prices\n`);
    res.write(`data: ${encoded}\n\n`);
  }, 250);
});

// SSE: order book stream per symbol
app.get('/sse/orderbook/:symbol', (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  initSymbol(symbol);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write(`event: meta\n`);
  res.write(`data: ${JSON.stringify({ compressed: 'gzip-base64' })}\n\n`);

  let closed = false;
  req.on('close', () => { closed = true; });

  const interval = setInterval(() => {
    if (closed) {
      clearInterval(interval);
      return;
    }
    const book = orderBooks.get(symbol);
    const encoded = sseEncode({ type: 'orderbook', symbol, data: book });
    res.write(`event: orderbook\n`);
    res.write(`data: ${encoded}\n\n`);
  }, 300);
});

// REST: history with ETag support
app.get('/history/:symbol', (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  initSymbol(symbol);
  const hist = histories.get(symbol) || [];
  const body = { symbol, history: hist };
  // Simple weak ETag based on history length (demo purposes)
  res.setHeader('ETag', `W/"${body.history.length}"`);
  res.setHeader('Cache-Control', 'public, max-age=15');
  const inm = req.headers['if-none-match'];
  if (inm && inm === `W/"${body.history.length}"`) {
    return res.status(304).end();
  }
  res.json(body);
});

// REST: portfolio pagination
const portfolio = Array.from({ length: 60 }).map((_, i) => ({
  id: i + 1,
  symbol: baseSymbols[i % baseSymbols.length],
  shares: Math.floor(1 + Math.random() * 50),
}));

app.get('/portfolio', (req, res) => {
  const pageSize = 10;
  const page = parseInt((req.query.page || '1').toString(), 10) || 1;
  const start = (page - 1) * pageSize;
  const items = portfolio.slice(start, start + pageSize);
  res.json({ page, pageSize, total: portfolio.length, items });
});

// Watchlist (in-memory)
let watchlist = new Set(['AAPL', 'MSFT', 'TSLA']);
app.get('/watchlist', (req, res) => {
  res.json({ symbols: Array.from(watchlist) });
});

app.post('/watchlist', (req, res) => {
  const { symbol } = req.body || {};
  if (!symbol) return res.status(400).json({ error: 'symbol required' });
  watchlist.add(symbol.toUpperCase());
  res.json({ ok: true, symbols: Array.from(watchlist) });
});

app.delete('/watchlist/:symbol', (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  watchlist.delete(symbol);
  res.json({ ok: true, symbols: Array.from(watchlist) });
});

// Batch stocks endpoint
app.post('/batch/stocks', (req, res) => {
  const { symbols } = req.body || {};
  const list = (symbols || baseSymbols).map((s) => market.get(s.toUpperCase()));
  res.json({ data: list });
});

app.get('/', (_req, res) => {
  res.send('Stock backend is running. Endpoints: /sse/prices, /sse/orderbook/:symbol, /history/:symbol, /portfolio, /watchlist, /batch/stocks');
});

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});