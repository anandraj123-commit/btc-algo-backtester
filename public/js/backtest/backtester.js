import { emaHigh, emaLow } from "../indicators/ema.js";
import { macd } from "../indicators/macd.js";
import { to15 } from "./dataProcessor.js";

// ============================================================
// STRATEGY
// ============================================================
//
// 15M:
// BUY  = Price > EMA 50 AND MACD > Signal
// SELL = Price < EMA 50 AND MACD < Signal
//
// 5M BUY:
// 1. Bullish candle
// 2. Previous confirmed local low exists
// 3. Candle sweeps below local low
// 4. Candle closes back above local low
// 5. Candle touches EMA 9 High
// 6. Candle closes/reclaims EMA 9 High
// 7. Next 2 candles can break setup high
// 8. SL = setup low
// 9. TP = Entry + Risk × RR
//
// 5M SELL:
// 1. Bearish candle
// 2. Previous confirmed local high exists
// 3. Candle sweeps above local high
// 4. Candle closes back below local high
// 5. Candle touches EMA 9 Low
// 6. Candle closes/reclaims EMA 9 Low
// 7. Next 2 candles can break setup low
// 8. SL = setup high
// 9. TP = Entry - Risk × RR
//
// RISK:
// Risk % is based on CURRENT EQUITY.
// Example:
// ₹2,000 equity + 1% risk = ₹20
// ₹2,500 equity + 1% risk = ₹25
//
// ============================================================


// ============================================================
// EMA 50 CALCULATOR
// ============================================================

function calculateEMA(values, period = 50) {

    const result =
        new Array(values.length).fill(null);

    period = Number(period);

    if (
        !Number.isFinite(period) ||
        period <= 0 ||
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

    for (
        let i = 0;
        i < values.length;
        i++
    ) {

        const value =
            Number(values[i]);

        if (!Number.isFinite(value)) {
            continue;
        }

        if (previousEMA === null) {

            if (i < period - 1) {
                sum += value;
                continue;
            }

            sum = 0;

            let valid = true;

            for (
                let j = i - period + 1;
                j <= i;
                j++
            ) {

                const v =
                    Number(values[j]);

                if (!Number.isFinite(v)) {

                    valid = false;
                    break;
                }

                sum += v;
            }

            if (!valid) {

                sum = 0;
                continue;
            }

            previousEMA =
                sum / period;

            result[i] =
                previousEMA;

            continue;
        }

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
// FIND PREVIOUS CONFIRMED LOCAL LOW
// ============================================================
//
// Local low:
//
//       left     swing     right
//        102       98       101
//                   ↑
//              local low
//
// The right candle must already be completed.
// Therefore we never use the current setup candle
// as the confirmation candle.
//
// ============================================================

function findPreviousLocalLow(
    candles,
    index,
    lookback = 20
) {

    const start =
        Math.max(
            1,
            index - lookback
        );

    for (
        let i = index - 2;
        i >= start;
        i--
    ) {

        const left =
            Number(
                candles[i - 1]?.low
            );

        const current =
            Number(
                candles[i]?.low
            );

        const right =
            Number(
                candles[i + 1]?.low
            );

        if (
            !Number.isFinite(left) ||
            !Number.isFinite(current) ||
            !Number.isFinite(right)
        ) {
            continue;
        }

        if (
            current < left &&
            current < right
        ) {

            return current;
        }
    }

    return null;
}


// ============================================================
// FIND PREVIOUS CONFIRMED LOCAL HIGH
// ============================================================

function findPreviousLocalHigh(
    candles,
    index,
    lookback = 20
) {

    const start =
        Math.max(
            1,
            index - lookback
        );

    for (
        let i = index - 2;
        i >= start;
        i--
    ) {

        const left =
            Number(
                candles[i - 1]?.high
            );

        const current =
            Number(
                candles[i]?.high
            );

        const right =
            Number(
                candles[i + 1]?.high
            );

        if (
            !Number.isFinite(left) ||
            !Number.isFinite(current) ||
            !Number.isFinite(right)
        ) {
            continue;
        }

        if (
            current > left &&
            current > right
        ) {

            return current;
        }
    }

    return null;
}


// ============================================================
// MAIN BACKTEST
// ============================================================

export function backtest(
    candles,
    settings = {}
) {

    // =========================================================
    // VALIDATE
    // =========================================================

    if (
        !Array.isArray(candles) ||
        candles.length === 0
    ) {

        return {

            trades: [],

            candles: [],

            debug:
                createEmptyDebug(settings)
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


    const localLookback =
        Number(settings.localLookback) > 0
            ? Number(settings.localLookback)
            : 20;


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


    if (allFive.length === 0) {

        return {

            trades: [],

            candles: [],

            debug:
                createEmptyDebug(settings)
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
    // ATTACH INDICATORS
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


    if (five.length === 0) {

        return {

            trades: [],

            candles: [],

            debug:
                createEmptyDebug(settings)
        };
    }


    // =========================================================
    // DEBUG
    // =========================================================

    const debug =
        createEmptyDebug(settings);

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
    // EQUITY
    // =========================================================
    //
    // IMPORTANT:
    // This is used to calculate the risk amount at ENTRY.
    //
    // Every trade risks riskPercent of CURRENT equity.
    //
    // =========================================================

    let equity =
        capital;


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
        // PREVIOUS COMPLETED 15M CANDLE
        // =====================================================

        const current15Start =
            Math.floor(
                Number(candle.time) / 900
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


        if (trendBullish)
            debug.trendBullish++;

        if (trendBearish)
            debug.trendBearish++;

        if (macdBullish)
            debug.macdBullish++;

        if (macdBearish)
            debug.macdBearish++;

        if (longTrend)
            debug.longTrend++;

        if (shortTrend)
            debug.shortTrend++;


        // =====================================================
        // MANAGE ACTIVE TRADE
        // =====================================================

        if (activeTrade) {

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


                // Conservative:
                // if both hit in same candle,
                // assume SL happened first.

                if (
                    hitSL &&
                    hitTP
                ) {

                    const r = -1;

                    const pnl =
                        r *
                        activeTrade.riskAmount;

                    equity += pnl;

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r,

                        pnl,

                        equityAfter:
                            equity
                    });


                    activeTrade =
                        null;

                    continue;
                }


                if (hitSL) {

                    const r = -1;

                    const pnl =
                        r *
                        activeTrade.riskAmount;

                    equity += pnl;

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r,

                        pnl,

                        equityAfter:
                            equity
                    });


                    activeTrade =
                        null;

                    continue;
                }


                if (hitTP) {

                    const r = rr;

                    const pnl =
                        r *
                        activeTrade.riskAmount;

                    equity += pnl;

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.tp,

                        result:
                            "TP",

                        r,

                        pnl,

                        equityAfter:
                            equity
                    });


                    activeTrade =
                        null;

                    continue;
                }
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


                if (
                    hitSL &&
                    hitTP
                ) {

                    const r = -1;

                    const pnl =
                        r *
                        activeTrade.riskAmount;

                    equity += pnl;

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r,

                        pnl,

                        equityAfter:
                            equity
                    });


                    activeTrade =
                        null;

                    continue;
                }


                if (hitSL) {

                    const r = -1;

                    const pnl =
                        r *
                        activeTrade.riskAmount;

                    equity += pnl;

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r,

                        pnl,

                        equityAfter:
                            equity
                    });


                    activeTrade =
                        null;

                    continue;
                }


                if (hitTP) {

                    const r = rr;

                    const pnl =
                        r *
                        activeTrade.riskAmount;

                    equity += pnl;

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.tp,

                        result:
                            "TP",

                        r,

                        pnl,

                        equityAfter:
                            equity
                    });


                    activeTrade =
                        null;

                    continue;
                }
            }


            continue;
        }


        // =====================================================
        // CHECK PENDING SETUP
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

                        // =====================================
                        // CURRENT EQUITY RISK
                        // =====================================

                        const riskAmount =
                            equity *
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

                            trend15Price:
                                pendingSetup.trend15Price,

                            ema50:
                                pendingSetup.ema50,

                            macd15:
                                pendingSetup.macd15,

                            signal15:
                                pendingSetup.signal15,

                            entryTime:
                                candle.time,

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


                        pendingSetup =
                            null;

                        continue;
                    }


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

                        // =====================================
                        // CURRENT EQUITY RISK
                        // =====================================

                        const riskAmount =
                            equity *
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

                            trend15Price:
                                pendingSetup.trend15Price,

                            ema50:
                                pendingSetup.ema50,

                            macd15:
                                pendingSetup.macd15,

                            signal15:
                                pendingSetup.signal15,

                            entryTime:
                                candle.time,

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


                        pendingSetup =
                            null;

                        continue;
                    }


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
        // FIND NEW SETUP
        // =====================================================

        if (!pendingSetup) {

            if (i < 3) {
                continue;
            }


            // =================================================
            // BUY
            // =================================================

            if (
                enableBuy &&
                longTrend
            ) {

                debug.buyTrendCandidates++;


                const bullish =
                    close > open;


                if (bullish) {

                    debug.buyBullish++;


                    const previousLocalLow =
                        findPreviousLocalLow(
                            five,
                            i,
                            localLookback
                        );


                    if (
                        Number.isFinite(
                            previousLocalLow
                        )
                    ) {

                        debug.localLowFound++;


                        const sweptLow =
                            low <
                            previousLocalLow;


                        if (sweptLow) {

                            debug.liquidityLowSweeps++;


                            const closedBackAbove =
                                close >
                                previousLocalLow;


                            if (closedBackAbove) {

                                debug.closeBackAboveSweep++;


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


                                        pendingSetup = {

                                            side:
                                                "BUY",

                                            setupTime:
                                                candle.time,

                                            setupHigh:
                                                high,

                                            setupLow:
                                                low,

                                            sweepLevel:
                                                previousLocalLow,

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
            }


            // =================================================
            // SELL
            // =================================================

            if (
                enableSell &&
                shortTrend
            ) {

                debug.sellTrendCandidates++;


                const bearish =
                    close < open;


                if (bearish) {

                    debug.sellBearish++;


                    const previousLocalHigh =
                        findPreviousLocalHigh(
                            five,
                            i,
                            localLookback
                        );


                    if (
                        Number.isFinite(
                            previousLocalHigh
                        )
                    ) {

                        debug.localHighFound++;


                        const sweptHigh =
                            high >
                            previousLocalHigh;


                        if (sweptHigh) {

                            debug.liquidityHighSweeps++;


                            const closedBackBelow =
                                close <
                                previousLocalHigh;


                            if (closedBackBelow) {

                                debug.closeBackBelowSweep++;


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


                                        pendingSetup = {

                                            side:
                                                "SELL",

                                            setupTime:
                                                candle.time,

                                            setupHigh:
                                                high,

                                            setupLow:
                                                low,

                                            sweepLevel:
                                                previousLocalHigh,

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
// EMPTY DEBUG
// ============================================================

function createEmptyDebug(settings = {}) {

    return {

        totalHistorical: 0,

        total5m: 0,

        buyEnabled:
            settings.enableBuy === true,

        sellEnabled:
            settings.enableSell === true,

        leverage:
            Number(settings.leverage) || 1,


        // 15M
        trendBullish: 0,
        trendBearish: 0,

        macdBullish: 0,
        macdBearish: 0,

        longTrend: 0,
        shortTrend: 0,


        // BUY
        buyTrendCandidates: 0,

        buyBullish: 0,

        localLowFound: 0,

        liquidityLowSweeps: 0,

        closeBackAboveSweep: 0,

        buyEMAReclaim: 0,

        validBuySetups: 0,

        buyBreakout1: 0,

        buyBreakout2: 0,


        // SELL
        sellTrendCandidates: 0,

        sellBearish: 0,

        localHighFound: 0,

        liquidityHighSweeps: 0,

        closeBackBelowSweep: 0,

        sellEMAReclaim: 0,

        validSellSetups: 0,

        sellBreakdown1: 0,

        sellBreakdown2: 0,


        // Pending
        cancelled: 0
    };
}