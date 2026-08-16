import { emaHigh, emaLow } from "../indicators/ema.js";
import { macd } from "../indicators/macd.js";
import { to15 } from "./dataProcessor.js";

export function backtest(candles, settings) {
    // =========================================================
    // 1. FILTER 5-MINUTE DATA
    // =========================================================

    const allCandles = candles
    .slice()
    .sort((a, b) => a.time - b.time);

// Only these candles are allowed to generate trades
    const five = allCandles.filter(
      (c) =>
        c.time >= settings.start &&
        c.time <= settings.end
);

    // =========================================================
    // EMPTY RESULT
    // =========================================================

    if (five.length === 0) {
        return {
            trades: [],
            candles: [],
            debug: {
                total5m: 0,

                // BUY
                macd5Above: 0,
                macd15Above: 0,
                bothMACDAbove: 0,
                green: 0,
                highAboveEMA: 0,
                lowTouchesEMA: 0,
                validBuySetups: 0,
                buyBreakout1: 0,
                buyBreakout2: 0,

                // SELL
                macd5Below: 0,
                macd15Below: 0,
                bothMACDBelow: 0,
                red: 0,
                lowBelowEMA: 0,
                highTouchesEMA: 0,
                validSellSetups: 0,
                sellBreakdown1: 0,
                sellBreakdown2: 0,

                cancelled: 0
            }
        };
    }

    // =========================================================
    // 2. CREATE 15-MINUTE CANDLES
    // =========================================================

    const fifteen = to15(candles);

    // =========================================================
    // 3. CALCULATE MACD
    // =========================================================

    const allFiveMACD = macd(
        allCandles,
        settings.fast,
        settings.slow,
        settings.signal
    );
    
    const allFifteen = to15(allCandles);
    
    const allFifteenMACD = macd(
        allFifteen,
        settings.fast,
        settings.slow,
        settings.signal
    );
    
    const allEmaHighValues = emaHigh(
        allCandles,
        settings.ema
    );
    
    const allEmaLowValues = emaLow(
        allCandles,
        settings.ema
    );

    // =========================================================
    // 4. CALCULATE EMA HIGH AND EMA LOW
    // =========================================================

    const emaHighValues = emaHigh(
        five,
        settings.ema
    );

    const emaLowValues = emaLow(
        five,
        settings.ema
    );

    // =========================================================
    // 5. MAP 15-MINUTE CANDLES BY TIME
    // =========================================================

    const fifteenMap = new Map();

    for (const candle of fifteenMACD) {
        fifteenMap.set(candle.time, candle);
    }

    // =========================================================
    // 6. STATE
    // =========================================================

    let pendingSetup = null;

    let activeTrade = null;

    const trades = [];

    // =========================================================
    // 7. DEBUG
    // =========================================================

    const debug = {
        total5m: 0,

        // -----------------------------------------------------
        // BUY DEBUG
        // -----------------------------------------------------

        macd5Above: 0,

        macd15Above: 0,

        bothMACDAbove: 0,

        green: 0,

        highAboveEMA: 0,

        lowTouchesEMA: 0,

        validBuySetups: 0,

        buyBreakout1: 0,

        buyBreakout2: 0,

        // -----------------------------------------------------
        // SELL DEBUG
        // -----------------------------------------------------

        macd5Below: 0,

        macd15Below: 0,

        bothMACDBelow: 0,

        red: 0,

        lowBelowEMA: 0,

        highTouchesEMA: 0,

        validSellSetups: 0,

        sellBreakdown1: 0,

        sellBreakdown2: 0,

        // -----------------------------------------------------
        // GENERAL
        // -----------------------------------------------------

        cancelled: 0
    };

    // =========================================================
    // 8. PROCESS EACH 5-MINUTE CANDLE
    // =========================================================

    for (let i = 0; i < fiveMACD.length; i++) {

        const current5 = fiveMACD[i];

        const candle = {
            ...current5,

            emaHigh: emaHighValues[i],

            emaLow: emaLowValues[i]
        };

        debug.total5m++;

        // =====================================================
        // 9. FIND PREVIOUS COMPLETED 15-MINUTE CANDLE
        // =====================================================

        const current15Start =
            Math.floor(candle.time / 900) * 900;

        const previous15Time =
            current15Start - 900;

        const previous15 =
            fifteenMap.get(previous15Time);

        if (!previous15) {
            continue;
        }

        // =====================================================
        // 10. 5-MINUTE MACD
        // =====================================================

        const macd5Above =
            candle.macd !== null &&
            candle.macd !== undefined &&
            candle.signal !== null &&
            candle.signal !== undefined &&
            candle.macd > candle.signal;

        const macd5Below =
            candle.macd !== null &&
            candle.macd !== undefined &&
            candle.signal !== null &&
            candle.signal !== undefined &&
            candle.macd < candle.signal;

        if (macd5Above) {
            debug.macd5Above++;
        }

        if (macd5Below) {
            debug.macd5Below++;
        }

        // =====================================================
        // 11. 15-MINUTE MACD
        // =====================================================

        const macd15Above =
            previous15.macd !== null &&
            previous15.macd !== undefined &&
            previous15.signal !== null &&
            previous15.signal !== undefined &&
            previous15.macd > previous15.signal;

        const macd15Below =
            previous15.macd !== null &&
            previous15.macd !== undefined &&
            previous15.signal !== null &&
            previous15.signal !== undefined &&
            previous15.macd < previous15.signal;

        if (macd15Above) {
            debug.macd15Above++;
        }

        if (macd15Below) {
            debug.macd15Below++;
        }

        // =====================================================
        // 12. BOTH MACD CONDITIONS
        // =====================================================

        const bothMACDAbove =
            macd5Above &&
            macd15Above;

        const bothMACDBelow =
            macd5Below &&
            macd15Below;

        if (bothMACDAbove) {
            debug.bothMACDAbove++;
        }

        if (bothMACDBelow) {
            debug.bothMACDBelow++;
        }

        // =====================================================
        // 13. MANAGE ACTIVE TRADE FIRST
        // =====================================================

        if (activeTrade) {

            // =================================================
            // BUY TRADE
            // =================================================

            if (activeTrade.side === "BUY") {

                const hitSL =
                    candle.low <= activeTrade.sl;

                const hitTP =
                    candle.high >= activeTrade.tp;

                // -------------------------------------------------
                // BOTH SL AND TP HIT
                // Conservative: SL first
                // -------------------------------------------------

                if (hitSL && hitTP) {

                    trades.push({
                        ...activeTrade,

                        exitTime: candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result: "SL",

                        r: -1
                    });

                    activeTrade = null;

                    continue;
                }

                // -------------------------------------------------
                // SL
                // -------------------------------------------------

                if (hitSL) {

                    trades.push({
                        ...activeTrade,

                        exitTime: candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result: "SL",

                        r: -1
                    });

                    activeTrade = null;

                    continue;
                }

                // -------------------------------------------------
                // TP
                // -------------------------------------------------

                if (hitTP) {

                    trades.push({
                        ...activeTrade,

                        exitTime: candle.time,

                        exitPrice:
                            activeTrade.tp,

                        result: "TP",

                        r: settings.rr
                    });

                    activeTrade = null;

                    continue;
                }
            }

            // =================================================
            // SELL TRADE
            // =================================================

            if (activeTrade.side === "SELL") {

                const hitSL =
                    candle.high >= activeTrade.sl;

                const hitTP =
                    candle.low <= activeTrade.tp;

                // -------------------------------------------------
                // BOTH SL AND TP HIT
                // Conservative: SL first
                // -------------------------------------------------

                if (hitSL && hitTP) {

                    trades.push({
                        ...activeTrade,

                        exitTime: candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result: "SL",

                        r: -1
                    });

                    activeTrade = null;

                    continue;
                }

                // -------------------------------------------------
                // SL
                // -------------------------------------------------

                if (hitSL) {

                    trades.push({
                        ...activeTrade,

                        exitTime: candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result: "SL",

                        r: -1
                    });

                    activeTrade = null;

                    continue;
                }

                // -------------------------------------------------
                // TP
                // -------------------------------------------------

                if (hitTP) {

                    trades.push({
                        ...activeTrade,

                        exitTime: candle.time,

                        exitPrice:
                            activeTrade.tp,

                        result: "TP",

                        r: settings.rr
                    });

                    activeTrade = null;

                    continue;
                }
            }

            // =================================================
            // TRADE STILL ACTIVE
            // =================================================

            continue;
        }

        // =====================================================
        // 14. CHECK PENDING SETUP
        // =====================================================

        if (pendingSetup) {

            // =================================================
            // BUY PENDING SETUP
            // =================================================

            if (pendingSetup.side === "BUY") {

                // -------------------------------------------------
                // BUY BREAKOUT
                // -------------------------------------------------

                if (
                    candle.high >=
                    pendingSetup.setupHigh
                ) {

                    const entry =
                        pendingSetup.setupHigh;

                    const sl =
                        pendingSetup.setupLow;

                    const risk =
                        entry - sl;

                    if (risk > 0) {

                        const tp =
                            entry +
                            risk * settings.rr;

                        activeTrade = {

                            side: "BUY",

                            setupTime:
                                pendingSetup.setupTime,

                            setupHigh:
                                pendingSetup.setupHigh,

                            setupLow:
                                pendingSetup.setupLow,

                            entryTime:
                                candle.time,

                            entry,

                            sl,

                            tp,

                            risk,

                            breakoutCandle:
                                pendingSetup.candleNumber
                        };

                        if (
                            pendingSetup.candleNumber === 1
                        ) {

                            debug.buyBreakout1++;
                        }

                        if (
                            pendingSetup.candleNumber === 2
                        ) {

                            debug.buyBreakout2++;
                        }

                        pendingSetup = null;

                        continue;
                    }

                    pendingSetup = null;

                    continue;
                }
            }

            // =================================================
            // SELL PENDING SETUP
            // =================================================

            if (pendingSetup.side === "SELL") {

                // -------------------------------------------------
                // SELL BREAKDOWN
                // -------------------------------------------------

                if (
                    candle.low <=
                    pendingSetup.setupLow
                ) {

                    const entry =
                        pendingSetup.setupLow;

                    const sl =
                        pendingSetup.setupHigh;

                    const risk =
                        sl - entry;

                    if (risk > 0) {

                        const tp =
                            entry -
                            risk * settings.rr;

                        activeTrade = {

                            side: "SELL",

                            setupTime:
                                pendingSetup.setupTime,

                            setupHigh:
                                pendingSetup.setupHigh,

                            setupLow:
                                pendingSetup.setupLow,

                            entryTime:
                                candle.time,

                            entry,

                            sl,

                            tp,

                            risk,

                            breakoutCandle:
                                pendingSetup.candleNumber
                        };

                        if (
                            pendingSetup.candleNumber === 1
                        ) {

                            debug.sellBreakdown1++;
                        }

                        if (
                            pendingSetup.candleNumber === 2
                        ) {

                            debug.sellBreakdown2++;
                        }

                        pendingSetup = null;

                        continue;
                    }

                    pendingSetup = null;

                    continue;
                }
            }

            // =================================================
            // MOVE FROM CANDLE 1 → CANDLE 2
            // =================================================

            if (
                pendingSetup.candleNumber === 1
            ) {

                pendingSetup.candleNumber = 2;

                continue;
            }

            // =================================================
            // CANDLE 2 FAILED
            // =================================================

            if (
                pendingSetup.candleNumber === 2
            ) {

                debug.cancelled++;

                pendingSetup = null;
            }
        }

        // =====================================================
        // 15. FIND NEW SETUP
        // =====================================================

        if (!pendingSetup) {

            // =================================================
            // BUY SETUP
            // =================================================

            if (bothMACDAbove) {

                // -------------------------------------------------
                // GREEN CANDLE
                // -------------------------------------------------

                const isGreen =
                    candle.close >
                    candle.open;

                if (isGreen) {

                    debug.green++;

                    // -------------------------------------------------
                    // EMA HIGH EXISTS
                    // -------------------------------------------------

                    if (
                        candle.emaHigh !== null &&
                        candle.emaHigh !== undefined &&
                        Number.isFinite(candle.emaHigh)
                    ) {

                        // -------------------------------------------------
                        // HIGH ABOVE EMA HIGH
                        // -------------------------------------------------

                        const highAboveEMA =
                            candle.high >
                            candle.emaHigh;

                        if (highAboveEMA) {

                            debug.highAboveEMA++;

                            // -------------------------------------------------
                            // LOW TOUCHES EMA HIGH
                            // -------------------------------------------------

                            const lowTouchesEMA =
                                candle.low <=
                                candle.emaHigh;

                            if (lowTouchesEMA) {

                                debug.lowTouchesEMA++;

                                // -----------------------------------------
                                // VALID BUY SETUP
                                // -----------------------------------------

                                debug.validBuySetups++;

                                pendingSetup = {

                                    side: "BUY",

                                    setupTime:
                                        candle.time,

                                    setupHigh:
                                        candle.high,

                                    setupLow:
                                        candle.low,

                                    candleNumber: 1
                                };

                                continue;
                            }
                        }
                    }
                }
            }

            // =================================================
            // SELL SETUP
            // =================================================

            if (bothMACDBelow) {

                // -------------------------------------------------
                // RED CANDLE
                // -------------------------------------------------

                const isRed =
                    candle.close <
                    candle.open;

                if (isRed) {

                    debug.red++;

                    // -------------------------------------------------
                    // EMA LOW EXISTS
                    // -------------------------------------------------

                    if (
                        candle.emaLow !== null &&
                        candle.emaLow !== undefined &&
                        Number.isFinite(candle.emaLow)
                    ) {

                        // -------------------------------------------------
                        // LOW BELOW EMA LOW
                        // -------------------------------------------------

                        const lowBelowEMA =
                            candle.low <
                            candle.emaLow;

                        if (lowBelowEMA) {

                            debug.lowBelowEMA++;

                            // -------------------------------------------------
                            // HIGH TOUCHES EMA LOW
                            // -------------------------------------------------

                            const highTouchesEMA =
                                candle.high >=
                                candle.emaLow;

                            if (highTouchesEMA) {

                                debug.highTouchesEMA++;

                                // -----------------------------------------
                                // VALID SELL SETUP
                                // -----------------------------------------

                                debug.validSellSetups++;

                                pendingSetup = {

                                    side: "SELL",

                                    setupTime:
                                        candle.time,

                                    setupHigh:
                                        candle.high,

                                    setupLow:
                                        candle.low,

                                    candleNumber: 1
                                };

                                continue;
                            }
                        }
                    }
                }
            }
        }
    }

    // =========================================================
    // 16. RETURN RESULT
    // =========================================================

    return {
        trades,
        candles: five,
        debug
    };
}