# BTC Algo Backtester

Frontend-only Firebase Hosting backtester.

Uses Delta India historical candles for BTCUSD when browser CORS permits it, or a 5-minute CSV fallback.

Strategy:
- 15m MACD 12/26/9 bullish crossover
- 5m MACD 12/26/9 bullish crossover on the same closed 5m candle
- Green setup candle
- High > 9 EMA High
- Low <= 9 EMA High
- Next two 5m candles can break setup high
- Entry = setup high
- SL = setup low
- TP = 3R
- One active trade at a time
- If SL and TP occur in the same 5m candle, SL is treated as first (conservative)
# btc-algo-backtester
