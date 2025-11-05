[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/0ted6XwM)
# React Native Advanced Assignment: Real-Time Stock Trading Dashboard

Please submit the Google Form once the assignment is completed.
[Submit Here](https://docs.google.com/forms/d/e/1FAIpQLSdH5kt4WzfQRjszYns-oKo17MJG2_TP4sTfF9nlWXGABTXVgQ/viewform)


## Overview
Build a real-time stock trading dashboard that displays live market data using Server-Sent Events (SSE) while implementing sophisticated caching strategies 

## Technical Requirements

### Core Technologies
- **React Native** (Expo or bare workflow)
- **SSE (Server-Sent Events)** for real-time updates
- **TypeScript** (mandatory)

### Backend Setup
You'll need to create a Node.js/Express backend that:
1. Serves SSE endpoints for real-time stock price updates
2. Provides REST endpoints for historical data and user portfolios
3. Simulates realistic market data with volatility

Note: Backend is not the main focus of this project

## Part 1: SSE Integration 
### Requirements:

1. **Create a custom hook `useStockSSE`** that:
   - Establishes SSE connection to track multiple stock symbols simultaneously
   - Automatically reconnects on connection loss with exponential backoff
   - Handles connection state (connecting, connected, disconnected, error)
   - Properly cleans up connections on unmount

2. **Implement Query Invalidation Strategy**:
   - When SSE receives price updates, intelligently invalidate related queries
   - Handle stale-while-revalidate pattern for price history


## Part 2: Caching Strategies 
### Requirements:

1. **Implement Smart Prefetching**:
   - Prefetch related stocks when user views a stock detail
   - Implement background refetch with `refetchInterval` based on market hours
   - Prefetch next page of portfolio list before user scrolls


## Part 3: Real-Time Data Synchronization 
### Requirements:
1. **Build a Stock Watchlist** with:
   - Real-time price updates via SSE
   - Percentage change indicators 
   - Color-coded gains/losses
   - Pull-to-refresh functionality
   - Optimistic updates when adding/removing stocks

2. **Implement Conflict Resolution**:
   - Handle cases where SSE data conflicts with cached data
   - Implement a versioning system for data consistency
   - Show visual indicators when data is stale
   - Implement manual refresh with conflict resolution UI

3. **Create a Live Order Book** that:
   - Streams bid/ask prices in real-time
   - Implements efficient list rendering (FlashList or RecyclerListView)
   - Updates only changed items (memoization)
   - Handles high-frequency updates (throttling)

## Part 4: Performance Optimization 
### Requirements:

1. **Optimize Re-renders**:
   - Implement proper memoization with `useMemo` and `React.memo`
   - Use `structuralSharing` option wisely
   - Measure and optimize with React DevTools Profiler

2. **Network Optimization**:
   - Implement request deduplication
   - Batch multiple stock requests into single API call
   - Implement compression for SSE messages
   - Use proper cache headers and ETag support

3. **Memory Management**:
   - Implement proper cleanup of SSE connections
   - Set appropriate `cacheTime` and `staleTime` values
   - Clear unused cache entries
   - Monitor and prevent memory leaks

## Bonus Challenges (Extra 20 points)

1. **Implement Offline-First Architecture** (10 points):
   - Queue mutations when offline
   - Replay queued actions when back online
   - Show offline indicator
   - Implement conflict resolution for offline changes

2. **Real-Time Collaborative Watchlist** (10 points):
   - Multiple users can share a watchlist
   - See other users' cursor/selection in real-time
   - Implement CRDT (Conflict-free Replicated Data Type) for sync
   - Show presence indicators
  
