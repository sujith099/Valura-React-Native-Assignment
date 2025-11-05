# Real-Time Stock Trading Dashboard – Technical Report

Author: Your Name
Date: 2025-11-05

## 1. Overview
This project implements a real-time stock trading dashboard in React Native (Expo, TypeScript) with a Node.js/Express backend. It streams market data using Server-Sent Events (SSE), applies robust caching strategies (React Query), handles conflict resolution between live and cached data, and includes performance optimizations for high-frequency updates. Offline-first behavior ensures watchlist mutations are queued and replayed when connectivity returns.

## 2. Architecture
- Frontend: Expo (React Native) with TypeScript, React Navigation, React Query, FlashList.
- Backend: Express server providing SSE endpoints (prices, order book) and REST endpoints (history, portfolio, watchlist, batch).
- Data Flow: SSE streams live updates → client hooks decode gzip-base64 payloads with pako → state updates use structural sharing → React Query handles caching, invalidation, and background prefetching.

Directory layout:
- `frontend/`: Expo app (TypeScript), screens, hooks, utilities.
- `backend/`: Express server with SSE and REST endpoints.
- `docs/`: Project report (Markdown/PDF).

## 3. Backend Implementation
### 3.1 SSE Endpoints
- `GET /sse/prices?symbols=AAPL,MSFT,...`
  - Streams an array of `{ symbol, price, version, lastUpdate }`.
  - Manual gzip + base64 compression for payload efficiency.
  - Interval throttling at 250ms to balance responsiveness and bandwidth.
- `GET /sse/orderbook/:symbol`
  - Streams `{ bids, asks, version }` with price levels and quantities.
  - Throttles to handle high-frequency updates.

### 3.2 REST Endpoints
- `GET /history/:symbol`
  - Returns recent price history; includes `ETag` and `Cache-Control` for efficient revalidation.
  - Responds with `304 Not Modified` when `If-None-Match` matches.
- `GET /portfolio?page=N`
  - Paginated portfolio simulation for prefetching scenarios.
- `GET /watchlist`, `POST /watchlist`, `DELETE /watchlist/:symbol`
  - Manage watchlist; supports optimistic and offline mutations.
- `POST /batch/stocks`
  - Request batching to reduce network overhead.

### 3.3 Market Simulation
- Symbols initialized with random starting prices and simulated volatility.
- Each tick updates price, version, and history; order books are regenerated around mid-price.

## 4. Frontend Implementation
### 4.1 Hooks
- `useStockSSE(symbols: string[])`
  - Establishes SSE for multiple symbols with reconnect via exponential backoff.
  - Decodes gzip-base64 payloads using `pako.inflate` and `TextDecoder`.
  - Maintains connection state: `connecting`, `connected`, `error`, `disconnected`.
  - Structural sharing ensures minimal updates to changed symbols only.
- `usePortfolioPrefetch()`
  - Fetches page 1 and prefetches the next page based on total.
- `useOfflineSync()`
  - Listens for network reconnection and replays queued watchlist mutations from `AsyncStorage`.

### 4.2 Utilities
- `offlineQueue`
  - Enqueue add/remove watchlist mutations when offline; dequeue and replay on reconnect.
- `client.ts`
  - `getJSON`, `postJSON`, `deleteJSON` with request deduplication for identical in-flight requests.
  - Shared types: `PriceTick`, `OrderBook`.

### 4.3 Screens
- `WatchlistScreen`
  - Real-time SSE updates; percentage change and color-coded gains/losses.
  - Pull-to-refresh invalidates history queries.
  - Optimistic add/remove with offline queuing.
  - Offline indicator and “Clear Cache” action.
  - Row memoized with `React.memo` to reduce re-renders.
- `StockDetailScreen`
  - Stale-while-revalidate history (`staleTime`, `refetchInterval` varies by market hours).
  - Prefetch related stocks via batch endpoint.
  - Conflict detection comparing latest history with last SSE tick; manual “Resolve (Refresh)” button.
- `OrderBookScreen`
  - Uses `FlashList` for efficient rendering of bid/ask levels.
  - Throttled updates; version-based updates to avoid unnecessary re-renders.

## 5. Caching and Invalidation Strategy
- `React Query` configured with sensible `staleTime` and `cacheTime`.
- Query invalidation on Watchlist refresh and after mutations to keep history and watchlist consistent.
- Stale-while-revalidate for history: show cached data immediately, refresh in background.
- Request deduplication prevents duplicate network calls under rapid interactions.

## 6. Real-Time Synchronization and Conflict Resolution
- SSE ticks carry `version` numbers for consistency.
- Conflict detection in detail screen compares cached history vs last SSE tick to identify staleness.
- Visual indicators: stale warning and conflict message with manual refresh to resolve.

## 7. Performance Optimization
- Memoization: `React.memo` for rows, `useMemo` for merged data.
- Structural sharing in SSE updates to minimize list re-renders.
- FlashList for virtualized, efficient rendering of order book.
- SSE payload compression (gzip) and batching for reduced network cost.

## 8. Offline-First Behavior (Bonus)
- Queue watchlist mutations when offline.
- Replay mutations on reconnect via `useOfflineSync`.
- Display offline indicator in watchlist header.

## 9. Setup and Running
### Backend
1. `cd backend`
2. `npm install` (already done)
3. `npm start` → `http://localhost:4000`

### Frontend
1. `cd frontend`
2. `npm install` (already done)
3. `npm run web` → Web preview at `http://localhost:8081/`
4. Mobile: press `a` for Android or scan QR in the Expo terminal.

## 10. Testing, Profiling, and Monitoring
- Use React DevTools Profiler to inspect render frequency under SSE.
- Validate SSE reconnect behavior by stopping/restarting backend.
- Confirm request deduplication by triggering repeated navigations and ensuring no duplicate fetches.

## 11. Future Improvements
- Persist watchlist and history in local storage for fuller offline experience.
- Add charts (Sparkline) on StockDetail with victory-native or react-native-svg.
- Introduce server-side ETag based on content hash for stronger revalidation.
- Add unit tests for hooks and conflict resolution logic.

## 12. HR Submission Summary
- The project demonstrates:
  - Real-time data handling via SSE.
  - Sophisticated caching and invalidation.
  - Conflict resolution with versioning and manual UI refresh.
  - Performance-minded rendering for high-frequency updates.
  - Offline-first mutation queue and recovery.

Attachments:
- `docs/Project-Report.pdf` (generated from this Markdown)