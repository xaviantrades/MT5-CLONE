# Historical Market Replay

A browser-based historical chart replay mode added alongside the existing MT5 live-feed project.

## Run offline replay

Requires Node.js 18 or newer. No npm installation is needed for offline replay.

    node replay-server.js

Open http://localhost:3100. MT5 credentials are not required for this mode.

You can deploy the static files to a web host. Keep index.html and all replay JavaScript modules in the same directory.

## Supported data

### Supplied OHLC format

    <TICKER>,<DTYYYYMMDD>,<TIME>,<OPEN>,<HIGH>,<LOW>,<CLOSE>,<VOL>
    EURUSD,20030506,000000,1.12921,1.1293,1.1291,1.12921,592300001

The date and time columns are interpreted as UTC. OHLC input is bar data, not tick data. It can replay the source bars and aggregate them into equal or larger timeframes, but cannot reconstruct genuine 10-second, 20-second or 30-second price movements from one-minute OHLC.

### True tick data

For true second-based replay, provide individual tick rows, for example:

    symbol,timestamp,bid,ask,volume
    EURUSD,2024-03-12T12:30:00.125Z,1.09231,1.09233,1
    EURUSD,2024-03-12T12:30:00.250Z,1.09232,1.09234,1

Timestamp must be ISO-8601 with timezone or a Unix timestamp in seconds/milliseconds. Tick CSV supports PRICE or LAST instead of BID; if ask is absent, ask is set equal to bid.

## Current features

- CSV upload or hosted CSV URL loading
- Multi-symbol selection
- Custom timeframes such as 10s, 20s, 30s, 1m, 90s and 4h
- Historical candles before the replay start remain visible
- Play, pause, seek and speed controls
- Kampala, London, New York and UTC time display
- DST-aware IANA timezone formatting and selected-zone replay start input
- EMA, SMA and confirmed 2-left/2-right fractals
- Daily, 4-hour, 1-hour, 30-minute and 15-minute horizontal high/low levels
- Horizontal/vertical lines, trendlines, triangles, rectangles and Fibonacci drawing tools with local persistence
- Historical news CSV/JSON import and chart event markers

## News data

Recommended CSV columns:

    scheduledTime,title,currency,impact,forecast,previous,actual,source
    2024-03-12T12:30:00Z,US CPI,USD,high,3.1%,3.1%,3.2%,Provider

Store release times in UTC. Display formatting converts event time into the selected chart timezone. Historical calendar data licensing and redistribution rights must be checked with the provider.

## Module map

- replay-data.js: CSV parsing and validation
- replay-candles.js: timeframe aggregation
- replay-clock.js: replay timing, speed, pause and seek
- replay-time.js: timezone formatting and session definitions
- replay-indicators.js: moving averages, fractals and period levels
- replay-news.js: news import and normalization
- replay-drawings.js: drawing storage model
- replay-app.js: UI wiring and chart rendering
- replay-server.js: dependency-free local static server

## Remaining development work

This is a functional foundation, not yet a production charting terminal. Next work:
1. Streaming large-file import and IndexedDB caching for multi-million-row tick files.
2. Drawing selection, drag/edit/delete, persistence and rectangle/triangle/channel geometry.
3. DST-correct session boundary generation, session shading and configurable vertical time markers.
4. Correct higher-timeframe boundaries for exchange/session-based days rather than UTC-only buckets.
5. Live indicator updates during replay, including current-period highs/lows.
6. News filtering, duplicate handling, provider adapters and event details.
7. Automated tests for aggregation, replay seeking, missing data and daylight-saving transitions.
8. Performance testing with large tick datasets.

The chart uses Lightweight Charts from a public CDN, so the charting library requires internet access unless self-hosted.
