import { emaHigh, emaLow } from "../indicators/ema.js";
import { macd } from "../indicators/macd.js";
import { to15 } from "./dataProcessor.js";

// ============================================================
// 15M TREND + 5M LIQUIDITY SWEEP + EMA RECLAIM
// ============================================================
//
// BUY
//
// 1. 15M Close > EMA 50
// 2. 15M MACD > Signal
// 3. Current 5M candle is bullish
// 4. Current 5M low sweeps previous 5-candle low
// 5. Current 5M candle closes back above swept level
// 6. Current 5M candle touches 9 EMA High
// 7. Current 5M candle closes/reclaims above 9 EMA High
// 8. Next 1-2 candles can break setup high
// 9. Entry = setup high
// 10. SL = setup low
// 11. TP = Entry + Risk × RR
//
// SELL
//
// 1. 15M Close < EMA 50
// 2. 15M MACD < Signal
// 3. Current 5M candle is bearish
// 4. Current 5M high sweeps previous 5-candle high
// 5. Current 5M candle closes back below swept level
// 6. Current 5M candle touches 9 EMA Low
// 7. Current 5M candle closes/reclaims below 9 EMA Low
// 8. Next 1-2 candles can break setup low
// 9. Entry = setup low
// 10. SL = setup high
// 11. TP = Entry - Risk × RR
//
// IMPORTANT
//
// Only ONE trade can exist at a time.
//
// Once a trade is entered:
//
//     BUY/SELL
//        ↓
//     ACTIVE
//        ↓
//     SL or TP
//        ↓
//     CLOSED
//        ↓
//     Next candle can search for new setup
//
// No overlapping trades.
// No second trade while first trade is active.
// No new setup on the same candle where SL/TP closes a trade.
//
// ============================================================


// ============================================================
// EMA CALCULATOR
// ============================================================

function calculateEMA(values, period = 50) {

    const result =
        new Array(values.length).fill(null);

    period = Number(period);

    if (
        !Number.isFinite(period) ||
        period <= 0 ||
        !Array.isArray(values) ||
        values.length === 0
    ) {
        return result;
    }

    period = Math.floor(period);

    if (values.length < period) {
        return result;
    }

    const multiplier =
        2 / (period + 1);

    let sum = 0;

    let previousEMA = null;

    let validCount = 0;


    for (
        let i = 0;
        i < values.length;
        i++
    ) {

        const value =
            Number(values[i]);


        if (
            !Number.isFinite(value)
        ) {

            validCount = 0;

            sum = 0;

            previousEMA = null;

            continue;
        }


        // =====================================================
        // FIRST EMA = SMA
        // =====================================================

        if (
            previousEMA === null
        ) {

            sum += value;

            validCount++;


            if (
                validCount === period
            ) {

                previousEMA =
                    sum / period;

                result[i] =
                    previousEMA;
            }


            continue;
        }


        // =====================================================
        // NORMAL EMA
        // =====================================================

        previousEMA =
            (
                value -
                previousEMA
            ) *
            multiplier +
            previousEMA;


        result[i] =
            previousEMA;
    }


    return result;
}


// ============================================================
// BACKTEST
// ============================================================

export function backtest(
    candles,
    settings = {}
) {

    // =========================================================
    // VALIDATE INPUT
    // =========================================================

    if (
        !Array.isArray(candles) ||
        candles.length === 0
    ) {

        return {

            trades: [],

            candles: [],

            debug:
                createEmptyDebug(
                    settings
                )
        };
    }


    // =========================================================
    // SETTINGS
    // =========================================================

    const enableBuy =
        settings.enableBuy === true;

    const enableSell =
        settings.enableSell === true;


    const rr =
        Number(settings.rr) > 0
            ? Number(settings.rr)
            : 3;


    const capital =
        Number(settings.capital) > 0
            ? Number(settings.capital)
            : 2000;


    const riskPercent =
        Number(settings.risk) > 0
            ? Number(settings.risk)
            : 1;


    const leverage =
        Number(settings.leverage) > 0
            ? Number(settings.leverage)
            : 1;


    const fast =
        Number(settings.fast) > 0
            ? Number(settings.fast)
            : 12;


    const slow =
        Number(settings.slow) > 0
            ? Number(settings.slow)
            : 26;


    const signal =
        Number(settings.signal) > 0
            ? Number(settings.signal)
            : 9;


    const emaPeriod =
        Number(settings.ema) > 0
            ? Number(settings.ema)
            : 9;


    const liquidityLookback =
        Number(settings.liquidityLookback) > 0
            ? Math.floor(
                Number(
                    settings.liquidityLookback
                )
            )
            : 5;


    // =========================================================
    // SORT DATA
    // =========================================================

    const allFive =
        [...candles]
            .filter(
                candle =>
                    Number.isFinite(
                        Number(candle.time)
                    )
            )
            .sort(
                (a, b) =>
                    Number(a.time) -
                    Number(b.time)
            );


    if (
        allFive.length === 0
    ) {

        return {

            trades: [],

            candles: [],

            debug:
                createEmptyDebug(
                    settings
                )
        };
    }


    // =========================================================
    // CREATE 15M CANDLES
    // =========================================================

    const allFifteen =
        to15(allFive);


    // =========================================================
    // 15M MACD
    // =========================================================

    const allFifteenMACD =
        macd(
            allFifteen,
            fast,
            slow,
            signal
        );


    // =========================================================
    // 15M EMA 50
    // =========================================================

    const fifteenClose =
        allFifteen.map(
            candle =>
                Number(candle.close)
        );


    const fifteenEMA50 =
        calculateEMA(
            fifteenClose,
            50
        );


    // =========================================================
    // 15M INDICATOR MAP
    // =========================================================

    const fifteenMap =
        new Map();


    for (
        let i = 0;
        i < allFifteen.length;
        i++
    ) {

        const candle =
            allFifteen[i];

        const macdData =
            allFifteenMACD[i];


        fifteenMap.set(
            Number(candle.time),
            {

                ...candle,

                macd:
                    macdData?.macd ??
                    null,

                signal:
                    macdData?.signal ??
                    null,

                histogram:
                    macdData?.histogram ??
                    null,

                ema50:
                    fifteenEMA50[i] ??
                    null
            }
        );
    }


    // =========================================================
    // 5M EMA HIGH / LOW
    // =========================================================

    const fiveEMAHigh =
        emaHigh(
            allFive,
            emaPeriod
        );


    const fiveEMALow =
        emaLow(
            allFive,
            emaPeriod
        );


    // =========================================================
    // ADD INDICATORS TO 5M
    // =========================================================

    const calculatedFive =
        allFive.map(
            (candle, i) => {

                return {

                    ...candle,

                    emaHigh:
                        fiveEMAHigh[i] ??
                        null,

                    emaLow:
                        fiveEMALow[i] ??
                        null
                };
            }
        );


    // =========================================================
    // BACKTEST PERIOD
    // =========================================================

    const start =
        Number(settings.start);

    const end =
        Number(settings.end);


    const five =
        calculatedFive.filter(
            candle => {

                const time =
                    Number(candle.time);


                if (
                    Number.isFinite(start) &&
                    Number.isFinite(end)
                ) {

                    return (
                        time >= start &&
                        time <= end
                    );
                }


                return true;
            }
        );


    if (
        five.length === 0
    ) {

        return {

            trades: [],

            candles: [],

            debug:
                createEmptyDebug(
                    settings
                )
        };
    }


    // =========================================================
    // DEBUG
    // =========================================================

    const debug =
        createEmptyDebug(
            settings
        );


    debug.totalHistorical =
        allFive.length;

    debug.total5m =
        five.length;


    // =========================================================
    // STATE
    // =========================================================

    let pendingSetup =
        null;


    let activeTrade =
        null;


    const trades = [];


    // =========================================================
    // MAIN LOOP
    // =========================================================

    for (
        let i = 0;
        i < five.length;
        i++
    ) {

        const candle =
            five[i];


        const time =
            Number(candle.time);


        const open =
            Number(candle.open);

        const high =
            Number(candle.high);

        const low =
            Number(candle.low);

        const close =
            Number(candle.close);


        if (
            !Number.isFinite(open) ||
            !Number.isFinite(high) ||
            !Number.isFinite(low) ||
            !Number.isFinite(close)
        ) {

            continue;
        }


        // =====================================================
        // FIND PREVIOUS COMPLETED 15M CANDLE
        // =====================================================

        const current15Start =
            Math.floor(
                time / 900
            ) * 900;


        const previous15Time =
            current15Start - 900;


        const previous15 =
            fifteenMap.get(
                previous15Time
            );


        if (!previous15) {

            continue;
        }


        // =====================================================
        // 15M TREND
        // =====================================================

        const price15 =
            Number(previous15.close);

        const ema50 =
            Number(previous15.ema50);

        const macd15 =
            Number(previous15.macd);

        const signal15 =
            Number(previous15.signal);


        const trendBullish =
            Number.isFinite(price15) &&
            Number.isFinite(ema50) &&
            price15 > ema50;


        const trendBearish =
            Number.isFinite(price15) &&
            Number.isFinite(ema50) &&
            price15 < ema50;


        const macdBullish =
            Number.isFinite(macd15) &&
            Number.isFinite(signal15) &&
            macd15 > signal15;


        const macdBearish =
            Number.isFinite(macd15) &&
            Number.isFinite(signal15) &&
            macd15 < signal15;


        const longTrend =
            trendBullish &&
            macdBullish;


        const shortTrend =
            trendBearish &&
            macdBearish;


        if (trendBullish) {
            debug.trendBullish++;
        }

        if (trendBearish) {
            debug.trendBearish++;
        }

        if (macdBullish) {
            debug.macdBullish++;
        }

        if (macdBearish) {
            debug.macdBearish++;
        }

        if (longTrend) {
            debug.longTrend++;
        }

        if (shortTrend) {
            debug.shortTrend++;
        }


        // =====================================================
        // ACTIVE TRADE HAS ABSOLUTE PRIORITY
        // =====================================================
        //
        // If a trade exists:
        //
        // - No new setup
        // - No new trade
        // - No pending setup
        //
        // Only SL/TP is checked.
        //
        // =====================================================

        if (activeTrade) {

            pendingSetup = null;


            // =================================================
            // BUY
            // =================================================

            if (
                activeTrade.side === "BUY"
            ) {

                const hitSL =
                    low <= activeTrade.sl;

                const hitTP =
                    high >= activeTrade.tp;


                // ------------------------------------------------
                // BOTH HIT
                // Conservative = SL first
                // ------------------------------------------------

                if (
                    hitSL &&
                    hitTP
                ) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    debug.stopLosses++;


                    // IMPORTANT:
                    // Do NOT search for another setup
                    // on this same candle.
                    continue;
                }


                // ------------------------------------------------
                // SL
                // ------------------------------------------------

                if (hitSL) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    debug.stopLosses++;


                    continue;
                }


                // ------------------------------------------------
                // TP
                // ------------------------------------------------

                if (hitTP) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            time,

                        exitPrice:
                            activeTrade.tp,

                        result:
                            "TP",

                        r:
                            activeTrade.rr
                    });


                    activeTrade =
                        null;


                    debug.takeProfits++;


                    continue;
                }


                // ------------------------------------------------
                // STILL ACTIVE
                // ------------------------------------------------

                debug.activeTradeCandles++;


                continue;
            }


            // =================================================
            // SELL
            // =================================================

            if (
                activeTrade.side === "SELL"
            ) {

                const hitSL =
                    high >= activeTrade.sl;

                const hitTP =
                    low <= activeTrade.tp;


                // ------------------------------------------------
                // BOTH HIT
                // Conservative = SL first
                // ------------------------------------------------

                if (
                    hitSL &&
                    hitTP
                ) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    debug.stopLosses++;


                    continue;
                }


                // ------------------------------------------------
                // SL
                // ------------------------------------------------

                if (hitSL) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    debug.stopLosses++;


                    continue;
                }


                // ------------------------------------------------
                // TP
                // ------------------------------------------------

                if (hitTP) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            time,

                        exitPrice:
                            activeTrade.tp,

                        result:
                            "TP",

                        r:
                            activeTrade.rr
                    });


                    activeTrade =
                        null;


                    debug.takeProfits++;


                    continue;
                }


                // ------------------------------------------------
                // STILL ACTIVE
                // ------------------------------------------------

                debug.activeTradeCandles++;


                continue;
            }
        }


        // =====================================================
        // PENDING SETUP
        // =====================================================
        //
        // At this point there is NO active trade.
        //
        // Only one pending setup can exist.
        //
        // =====================================================

        if (pendingSetup) {


            // =================================================
            // BUY BREAKOUT
            // =================================================

            if (
                pendingSetup.side === "BUY"
            ) {

                const breakout =
                    high >=
                    pendingSetup.setupHigh;


                if (breakout) {

                    const entry =
                        pendingSetup.setupHigh;


                    const sl =
                        pendingSetup.setupLow;


                    const risk =
                        entry - sl;


                    if (risk > 0) {

                        const riskAmount =
                            capital *
                            (
                                riskPercent / 100
                            );


                        const positionSize =
                            riskAmount /
                            risk;


                        const notional =
                            positionSize *
                            entry;


                        const margin =
                            notional /
                            leverage;


                        const tp =
                            entry +
                            risk * rr;


                        activeTrade = {

                            side:
                                "BUY",

                            setupTime:
                                pendingSetup.setupTime,

                            setupHigh:
                                pendingSetup.setupHigh,

                            setupLow:
                                pendingSetup.setupLow,

                            sweepLevel:
                                pendingSetup.sweepLevel,

                            setupEMAHigh:
                                pendingSetup.setupEMAHigh,

                            entryTime:
                                time,

                            entry,

                            sl,

                            tp,

                            risk,

                            rr,

                            leverage,

                            riskAmount,

                            positionSize,

                            notional,

                            margin,

                            breakoutCandle:
                                pendingSetup.candleNumber,

                            trend15Price:
                                pendingSetup.trend15Price,

                            ema50:
                                pendingSetup.ema50,

                            macd15:
                                pendingSetup.macd15,

                            signal15:
                                pendingSetup.signal15
                        };


                        debug.entries++;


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


                        pendingSetup =
                            null;


                        // =================================================
                        // IMPORTANT
                        // =================================================
                        //
                        // Trade has now become active.
                        //
                        // Do NOT evaluate another setup
                        // on this same candle.
                        //
                        // =================================================

                        continue;
                    }


                    // Invalid risk
                    pendingSetup =
                        null;


                    continue;
                }
            }


            // =================================================
            // SELL BREAKDOWN
            // =================================================

            if (
                pendingSetup.side === "SELL"
            ) {

                const breakdown =
                    low <=
                    pendingSetup.setupLow;


                if (breakdown) {

                    const entry =
                        pendingSetup.setupLow;


                    const sl =
                        pendingSetup.setupHigh;


                    const risk =
                        sl - entry;


                    if (risk > 0) {

                        const riskAmount =
                            capital *
                            (
                                riskPercent / 100
                            );


                        const positionSize =
                            riskAmount /
                            risk;


                        const notional =
                            positionSize *
                            entry;


                        const margin =
                            notional /
                            leverage;


                        const tp =
                            entry -
                            risk * rr;


                        activeTrade = {

                            side:
                                "SELL",

                            setupTime:
                                pendingSetup.setupTime,

                            setupHigh:
                                pendingSetup.setupHigh,

                            setupLow:
                                pendingSetup.setupLow,

                            sweepLevel:
                                pendingSetup.sweepLevel,

                            setupEMALow:
                                pendingSetup.setupEMALow,

                            entryTime:
                                time,

                            entry,

                            sl,

                            tp,

                            risk,

                            rr,

                            leverage,

                            riskAmount,

                            positionSize,

                            notional,

                            margin,

                            breakdownCandle:
                                pendingSetup.candleNumber,

                            trend15Price:
                                pendingSetup.trend15Price,

                            ema50:
                                pendingSetup.ema50,

                            macd15:
                                pendingSetup.macd15,

                            signal15:
                                pendingSetup.signal15
                        };


                        debug.entries++;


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


                        pendingSetup =
                            null;


                        continue;
                    }


                    // Invalid risk
                    pendingSetup =
                        null;


                    continue;
                }
            }


            // =================================================
            // CANDLE 1 FAILED
            // =================================================

            if (
                pendingSetup &&
                pendingSetup.candleNumber === 1
            ) {

                pendingSetup.candleNumber =
                    2;


                continue;
            }


            // =================================================
            // CANDLE 2 FAILED
            // =================================================

            if (
                pendingSetup &&
                pendingSetup.candleNumber === 2
            ) {

                debug.cancelled++;


                pendingSetup =
                    null;
            }
        }


        // =====================================================
        // NEW SETUP
        // =====================================================
        //
        // There must be:
        //
        // activeTrade === null
        // pendingSetup === null
        //
        // =====================================================

        if (
            activeTrade ||
            pendingSetup
        ) {

            continue;
        }


        // Need previous candles for liquidity calculation.

        if (
            i < liquidityLookback
        ) {

            continue;
        }


        // =====================================================
        // PREVIOUS 5-CANDLE LIQUIDITY
        // =====================================================

        let previousLow =
            Infinity;


        let previousHigh =
            -Infinity;


        for (
            let j =
                i - liquidityLookback;
            j < i;
            j++
        ) {

            const previous =
                five[j];


            const previousCandleLow =
                Number(previous.low);

            const previousCandleHigh =
                Number(previous.high);


            if (
                Number.isFinite(
                    previousCandleLow
                )
            ) {

                previousLow =
                    Math.min(
                        previousLow,
                        previousCandleLow
                    );
            }


            if (
                Number.isFinite(
                    previousCandleHigh
                )
            ) {

                previousHigh =
                    Math.max(
                        previousHigh,
                        previousCandleHigh
                    );
            }
        }


        if (
            !Number.isFinite(previousLow) ||
            !Number.isFinite(previousHigh)
        ) {

            continue;
        }


        // =====================================================
        // BUY SETUP
        // =====================================================

        if (
            enableBuy &&
            longTrend
        ) {

            debug.buyTrendCandidates++;


            const bullish =
                close > open;


            if (bullish) {

                debug.buyBullish++;


                // ------------------------------------------------
                // LIQUIDITY SWEEP
                // ------------------------------------------------

                const sweptLow =
                    low <
                    previousLow;


                if (sweptLow) {

                    debug.liquidityLowSweeps++;


                    // --------------------------------------------
                    // CLOSE BACK ABOVE LIQUIDITY
                    // --------------------------------------------

                    const closedBackAbove =
                        close >
                        previousLow;


                    if (closedBackAbove) {

                        debug.closeBackAboveSweep++;


                        // ----------------------------------------
                        // EMA HIGH
                        // ----------------------------------------

                        const emaHighValue =
                            Number(
                                candle.emaHigh
                            );


                        if (
                            Number.isFinite(
                                emaHighValue
                            )
                        ) {

                            const touchesEMA =
                                low <=
                                emaHighValue;


                            const reclaimsEMA =
                                close >=
                                emaHighValue;


                            if (
                                touchesEMA &&
                                reclaimsEMA
                            ) {

                                debug.buyEMAReclaim++;


                                // --------------------------------
                                // VALID BUY SETUP
                                // --------------------------------

                                pendingSetup = {

                                    side:
                                        "BUY",

                                    setupTime:
                                        time,

                                    setupHigh:
                                        high,

                                    setupLow:
                                        low,

                                    sweepLevel:
                                        previousLow,

                                    setupEMAHigh:
                                        emaHighValue,

                                    trend15Price:
                                        price15,

                                    ema50,

                                    macd15,

                                    signal15,

                                    candleNumber:
                                        1
                                };


                                debug.validBuySetups++;


                                continue;
                            }
                        }
                    }
                }
            }
        }


        // =====================================================
        // SELL SETUP
        // =====================================================

        if (
            enableSell &&
            shortTrend
        ) {

            debug.sellTrendCandidates++;


            const bearish =
                close < open;


            if (bearish) {

                debug.sellBearish++;


                // ------------------------------------------------
                // LIQUIDITY SWEEP
                // ------------------------------------------------

                const sweptHigh =
                    high >
                    previousHigh;


                if (sweptHigh) {

                    debug.liquidityHighSweeps++;


                    // --------------------------------------------
                    // CLOSE BACK BELOW
                    // --------------------------------------------

                    const closedBackBelow =
                        close <
                        previousHigh;


                    if (closedBackBelow) {

                        debug.closeBackBelowSweep++;


                        // ----------------------------------------
                        // EMA LOW
                        // ----------------------------------------

                        const emaLowValue =
                            Number(
                                candle.emaLow
                            );


                        if (
                            Number.isFinite(
                                emaLowValue
                            )
                        ) {

                            const touchesEMA =
                                high >=
                                emaLowValue;


                            const reclaimsEMA =
                                close <=
                                emaLowValue;


                            if (
                                touchesEMA &&
                                reclaimsEMA
                            ) {

                                debug.sellEMAReclaim++;


                                // --------------------------------
                                // VALID SELL SETUP
                                // --------------------------------

                                pendingSetup = {

                                    side:
                                        "SELL",

                                    setupTime:
                                        time,

                                    setupHigh:
                                        high,

                                    setupLow:
                                        low,

                                    sweepLevel:
                                        previousHigh,

                                    setupEMALow:
                                        emaLowValue,

                                    trend15Price:
                                        price15,

                                    ema50,

                                    macd15,

                                    signal15,

                                    candleNumber:
                                        1
                                };


                                debug.validSellSetups++;


                                continue;
                            }
                        }
                    }
                }
            }
        }
    }


    // =========================================================
    // RETURN
    // =========================================================

    return {

        trades,

        candles: five,

        debug
    };
}


// ============================================================
// DEBUG OBJECT
// ============================================================

function createEmptyDebug(
    settings = {}
) {

    return {

        totalHistorical: 0,

        total5m: 0,


        buyEnabled:
            settings.enableBuy === true,

        sellEnabled:
            settings.enableSell === true,


        leverage:
            Number(settings.leverage) || 1,


        liquidityLookback:
            Number(
                settings.liquidityLookback
            ) || 5,


        // -----------------------------------------------------
        // 15M TREND
        // -----------------------------------------------------

        trendBullish: 0,

        trendBearish: 0,

        macdBullish: 0,

        macdBearish: 0,

        longTrend: 0,

        shortTrend: 0,


        // -----------------------------------------------------
        // BUY
        // -----------------------------------------------------

        buyTrendCandidates: 0,

        buyBullish: 0,

        liquidityLowSweeps: 0,

        closeBackAboveSweep: 0,

        buyEMAReclaim: 0,

        validBuySetups: 0,

        buyBreakout1: 0,

        buyBreakout2: 0,


        // -----------------------------------------------------
        // SELL
        // -----------------------------------------------------

        sellTrendCandidates: 0,

        sellBearish: 0,

        liquidityHighSweeps: 0,

        closeBackBelowSweep: 0,

        sellEMAReclaim: 0,

        validSellSetups: 0,

        sellBreakdown1: 0,

        sellBreakdown2: 0,


        // -----------------------------------------------------
        // TRADES
        // -----------------------------------------------------

        entries: 0,

        stopLosses: 0,

        takeProfits: 0,

        activeTradeCandles: 0,

        cancelled: 0
    };
}