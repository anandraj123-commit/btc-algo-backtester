import { emaHigh, emaLow } from "../indicators/ema.js";
import { macd } from "../indicators/macd.js";
import { to15 } from "./dataProcessor.js";
import { adx } from "../indicators/adx.js";


// ============================================================
// BACKTESTER
// ============================================================
//
// IMPORTANT:
// Indicators are calculated on ALL supplied candles first.
//
// This gives EMA and MACD historical warm-up data.
//
// Only AFTER indicators are calculated do we filter candles
// between settings.start and settings.end for trading.
//
// BUY and SELL strategies can independently be enabled/disabled.
//
// Leverage is used for position sizing only.
// Risk is still controlled by:
//     Capital × Risk %
//
// Therefore:
//     1% risk with 200× leverage
// does NOT mean risking 200% of capital.
//
// ============================================================


export function backtest(candles, settings) {

    // =========================================================
    // 1. VALIDATE INPUT
    // =========================================================

    if (
        !Array.isArray(candles) ||
        candles.length === 0
    ) {

        return {
            trades: [],
            candles: [],
            debug: {
                totalHistorical: 0,
                total5m: 0,

                buyEnabled:
                    settings?.enableBuy !== false,

                sellEnabled:
                    settings?.enableSell !== false,

                adxEnabled:
                    settings?.enableADX === true,

                adxPeriod:
                    Number(settings?.adxPeriod) || 14,

                adxThreshold:
                    Number(settings?.adxThreshold) || 20,

                adxAboveThreshold: 0,
                adxBelowThreshold: 0,
                adxRejected: 0,

                adxValidBuySetups: 0,
                adxValidSellSetups: 0,

                leverage:
                    Number(settings?.leverage) || 1,

                macd5Above: 0,
                macd15Above: 0,
                bothMACDAbove: 0,

                green: 0,
                highAboveEMA: 0,
                lowTouchesEMA: 0,
                validBuySetups: 0,

                buyBreakout1: 0,
                buyBreakout2: 0,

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
    // 2. STRATEGY SWITCHES
    // =========================================================

    const enableBuy =
        settings?.enableBuy === true;

    const enableSell =
        settings?.enableSell === true;


    // =========================================================
    // ADX SETTINGS
    // =========================================================

    const enableADX =
        settings?.enableADX === true;

    let adxPeriod =
        Number(settings?.adxPeriod);

    let adxThreshold =
        Number(settings?.adxThreshold);


    if (
        !Number.isFinite(adxPeriod) ||
        adxPeriod <= 0
    ) {

        adxPeriod = 14;
    }


    if (
        !Number.isFinite(adxThreshold) ||
        adxThreshold < 0
    ) {

        adxThreshold = 20;
    }


    // =========================================================
    // 3. LEVERAGE
    // =========================================================

    let leverage =
        Number(settings?.leverage);


    if (
        !Number.isFinite(leverage) ||
        leverage <= 0
    ) {

        leverage = 1;
    }


    // =========================================================
    // 4. SORT COMPLETE DATASET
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
                    a.time - b.time
            );


    // =========================================================
    // 5. CREATE 15-MINUTE CANDLES FROM ALL DATA
    // =========================================================

    const allFifteen =
        to15(allFive);


    // =========================================================
    // 6. CALCULATE 5-MINUTE MACD
    // =========================================================

    const allFiveMACD =
        macd(
            allFive,
            settings.fast,
            settings.slow,
            settings.signal
        );


    // =========================================================
    // 7. CALCULATE 15-MINUTE MACD
    // =========================================================

    const allFifteenMACD =
        macd(
            allFifteen,
            settings.fast,
            settings.slow,
            settings.signal
        );


    // =========================================================
    // 8. CALCULATE EMA HIGH / LOW
    // =========================================================

    const allEMAHigh =
        emaHigh(
            allFive,
            settings.ema
        );


    const allEMALow =
        emaLow(
            allFive,
            settings.ema
        );


    // =========================================================
    // CALCULATE ADX
    // =========================================================

    const allADX =
        adx(
            allFive,
            adxPeriod
        );


    // =========================================================
    // 9. ATTACH EMA / ADX VALUES TO 5M MACD DATA
    // =========================================================

    const calculatedFive =
        allFiveMACD.map(
            (candle, i) => {

                return {

                    ...candle,

                    emaHigh:
                        allEMAHigh[i] ?? null,

                    emaLow:
                        allEMALow[i] ?? null,

                    adx:
                        allADX[i] ?? null
                };
            }
        );


    // =========================================================
    // 10. CREATE 15M MACD MAP
    // =========================================================

    const fifteenMap =
        new Map();


    for (
        const candle
        of allFifteenMACD
    ) {

        fifteenMap.set(
            candle.time,
            candle
        );
    }


    // =========================================================
    // 11. FILTER ONLY BACKTEST PERIOD
    // =========================================================

    const five =
        calculatedFive.filter(
            candle =>
                candle.time >= settings.start &&
                candle.time <= settings.end
        );


    // =========================================================
    // 12. EMPTY RESULT
    // =========================================================

    if (five.length === 0) {

        return {

            trades: [],

            candles: [],

            debug: {

                totalHistorical:
                    allFive.length,

                total5m: 0,

                buyEnabled:
                    enableBuy,

                sellEnabled:
                    enableSell,

                adxEnabled:
                    enableADX,

                adxPeriod,

                adxThreshold,

                adxAboveThreshold: 0,

                adxBelowThreshold: 0,

                adxRejected: 0,

                adxValidBuySetups: 0,

                adxValidSellSetups: 0,

                leverage,

                macd5Above: 0,
                macd15Above: 0,
                bothMACDAbove: 0,

                green: 0,
                highAboveEMA: 0,
                lowTouchesEMA: 0,
                validBuySetups: 0,

                buyBreakout1: 0,
                buyBreakout2: 0,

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
    // 13. STATE
    // =========================================================

    let pendingSetup = null;

    let activeTrade = null;

    const trades = [];


    // =========================================================
    // 14. DEBUG
    // =========================================================

    const debug = {

        totalHistorical:
            allFive.length,

        total5m:
            five.length,

        buyEnabled:
            enableBuy,

        sellEnabled:
            enableSell,


        // =====================================================
        // ADX
        // =====================================================

        adxEnabled:
            enableADX,

        adxPeriod,

        adxThreshold,

        adxAboveThreshold: 0,

        adxBelowThreshold: 0,

        adxRejected: 0,

        adxValidBuySetups: 0,

        adxValidSellSetups: 0,


        // =====================================================
        // LEVERAGE
        // =====================================================

        leverage,


        // =====================================================
        // BUY
        // =====================================================

        macd5Above: 0,

        macd15Above: 0,

        bothMACDAbove: 0,

        green: 0,

        highAboveEMA: 0,

        lowTouchesEMA: 0,

        validBuySetups: 0,

        buyBreakout1: 0,

        buyBreakout2: 0,


        // =====================================================
        // SELL
        // =====================================================

        macd5Below: 0,

        macd15Below: 0,

        bothMACDBelow: 0,

        red: 0,

        lowBelowEMA: 0,

        highTouchesEMA: 0,

        validSellSetups: 0,

        sellBreakdown1: 0,

        sellBreakdown2: 0,


        // =====================================================
        // GENERAL
        // =====================================================

        cancelled: 0
    };


    // =========================================================
    // 15. PROCESS EACH 5M CANDLE
    // =========================================================

    for (
        let i = 0;
        i < five.length;
        i++
    ) {

        const candle =
            five[i];


        // =====================================================
        // 16. FIND PREVIOUS COMPLETED 15M CANDLE
        // =====================================================

        const current15Start =
            Math.floor(
                candle.time / 900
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
        // 17. 5M MACD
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
        // 18. 15M MACD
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
        // 19. BOTH MACD CONDITIONS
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
        // 20. ADX DEBUG VALUE
        // =====================================================
        //
        // Count ADX values only when ADX has actually
        // produced a valid numeric value.
        //
        // The filter itself is only applied when enableADX
        // is TRUE.
        //
        // =====================================================

        if (
            Number.isFinite(candle.adx)
        ) {

            if (
                candle.adx >= adxThreshold
            ) {

                debug.adxAboveThreshold++;

            } else {

                debug.adxBelowThreshold++;
            }
        }


        // =====================================================
        // 21. MANAGE ACTIVE TRADE FIRST
        // =====================================================

        if (activeTrade) {


            // =================================================
            // BUY
            // =================================================

            if (
                activeTrade.side === "BUY"
            ) {

                const hitSL =
                    candle.low <=
                    activeTrade.sl;


                const hitTP =
                    candle.high >=
                    activeTrade.tp;


                // ------------------------------------------------
                // BOTH SL AND TP HIT
                //
                // Conservative assumption:
                // SL happened first.
                // ------------------------------------------------

                if (
                    hitSL &&
                    hitTP
                ) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    continue;
                }


                // ------------------------------------------------
                // SL
                // ------------------------------------------------

                if (hitSL) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    continue;
                }


                // ------------------------------------------------
                // TP
                // ------------------------------------------------

                if (hitTP) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.tp,

                        result:
                            "TP",

                        r:
                            Number(settings.rr)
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
                    candle.high >=
                    activeTrade.sl;


                const hitTP =
                    candle.low <=
                    activeTrade.tp;


                // ------------------------------------------------
                // BOTH SL AND TP HIT
                // ------------------------------------------------

                if (
                    hitSL &&
                    hitTP
                ) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    continue;
                }


                // ------------------------------------------------
                // SL
                // ------------------------------------------------

                if (hitSL) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.sl,

                        result:
                            "SL",

                        r:
                            -1
                    });


                    activeTrade =
                        null;


                    continue;
                }


                // ------------------------------------------------
                // TP
                // ------------------------------------------------

                if (hitTP) {

                    trades.push({

                        ...activeTrade,

                        exitTime:
                            candle.time,

                        exitPrice:
                            activeTrade.tp,

                        result:
                            "TP",

                        r:
                            Number(settings.rr)
                    });


                    activeTrade =
                        null;


                    continue;
                }
            }


            // -------------------------------------------------
            // Trade remains active.
            //
            // No new setup is allowed.
            // -------------------------------------------------

            continue;
        }


        // =====================================================
        // 22. CHECK PENDING SETUP
        // =====================================================

        if (pendingSetup) {


            // =================================================
            // BUY PENDING SETUP
            // =================================================

            if (
                pendingSetup.side === "BUY"
            ) {

                const breakout =
                    candle.high >=
                    pendingSetup.setupHigh;


                if (breakout) {

                    const entry =
                        pendingSetup.setupHigh;


                    const sl =
                        pendingSetup.setupLow;


                    const risk =
                        entry - sl;


                    if (risk > 0) {

                        const rr =
                            Number(settings.rr);


                        const tp =
                            entry +
                            risk * rr;


                        const capital =
                            Number(settings.capital);


                        const riskPercent =
                            Number(settings.risk);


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


                        activeTrade = {

                            side:
                                "BUY",

                            setupTime:
                                pendingSetup.setupTime,

                            setupHigh:
                                pendingSetup.setupHigh,

                            setupLow:
                                pendingSetup.setupLow,

                            setupEMAHigh:
                                pendingSetup.setupEMAHigh,

                            setupEMALow:
                                pendingSetup.setupEMALow,

                            setupADX:
                                pendingSetup.setupADX,

                            setupMACD5:
                                pendingSetup.setupMACD5,

                            setupSignal5:
                                pendingSetup.setupSignal5,

                            setupMACD15:
                                pendingSetup.setupMACD15,

                            setupSignal15:
                                pendingSetup.setupSignal15,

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
                            pendingSetup.candleNumber ===
                            1
                        ) {

                            debug.buyBreakout1++;
                        }


                        if (
                            pendingSetup.candleNumber ===
                            2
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
            // SELL PENDING SETUP
            // =================================================

            if (
                pendingSetup.side === "SELL"
            ) {

                const breakdown =
                    candle.low <=
                    pendingSetup.setupLow;


                if (breakdown) {

                    const entry =
                        pendingSetup.setupLow;


                    const sl =
                        pendingSetup.setupHigh;


                    const risk =
                        sl - entry;


                    if (risk > 0) {

                        const rr =
                            Number(settings.rr);


                        const tp =
                            entry -
                            risk * rr;


                        const capital =
                            Number(settings.capital);


                        const riskPercent =
                            Number(settings.risk);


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


                        activeTrade = {

                            side:
                                "SELL",

                            setupTime:
                                pendingSetup.setupTime,

                            setupHigh:
                                pendingSetup.setupHigh,

                            setupLow:
                                pendingSetup.setupLow,

                            setupEMAHigh:
                                pendingSetup.setupEMAHigh,

                            setupEMALow:
                                pendingSetup.setupEMALow,

                            setupADX:
                                pendingSetup.setupADX,

                            setupMACD5:
                                pendingSetup.setupMACD5,

                            setupSignal5:
                                pendingSetup.setupSignal5,

                            setupMACD15:
                                pendingSetup.setupMACD15,

                            setupSignal15:
                                pendingSetup.setupSignal15,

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
                            pendingSetup.candleNumber ===
                            1
                        ) {

                            debug.sellBreakdown1++;
                        }


                        if (
                            pendingSetup.candleNumber ===
                            2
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
            // MOVE CANDLE 1 → CANDLE 2
            // =================================================

            if (
                pendingSetup &&
                pendingSetup.candleNumber ===
                1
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
                pendingSetup.candleNumber ===
                2
            ) {

                debug.cancelled++;


                pendingSetup =
                    null;
            }
        }


        // =====================================================
        // 23. FIND NEW BUY / SELL SETUP
        // =====================================================

        if (!pendingSetup) {

            // =====================================================
            // BUY STRATEGY
            // =====================================================

            if (
                enableBuy === true &&
                bothMACDAbove === true
            ) {

                const isGreen =
                    candle.close >
                    candle.open;


                if (!isGreen) {

                    continue;
                }


                const adxPass =
                    !enableADX ||
                    (
                        Number.isFinite(candle.adx) &&
                        candle.adx >= adxThreshold
                    );


                // =================================================
                // ADX REJECTION
                // =================================================

                if (
                    enableADX &&
                    !adxPass
                ) {

                    debug.adxRejected++;

                    continue;
                }


                // =================================================
                // ADX VALID BUY SETUP
                // =================================================

                if (
                    enableADX &&
                    adxPass
                ) {

                    debug.adxValidBuySetups++;
                }


                debug.green++;


                const validEMAHigh =
                    Number.isFinite(
                        candle.emaHigh
                    );


                if (validEMAHigh) {

                    const highAboveEMA =
                        candle.high >
                        candle.emaHigh;


                    if (highAboveEMA) {

                        debug.highAboveEMA++;

                        debug.validBuySetups++;


                        pendingSetup = {

                            side: "BUY",

                            setupTime:
                                candle.time,

                            setupHigh:
                                candle.high,

                            setupLow:
                                candle.low,

                            setupEMAHigh:
                                candle.emaHigh,

                            setupEMALow:
                                candle.emaLow,

                            setupADX:
                                candle.adx,

                            setupMACD5:
                                candle.macd,

                            setupSignal5:
                                candle.signal,

                            setupMACD15:
                                previous15.macd,

                            setupSignal15:
                                previous15.signal,

                            candleNumber: 1
                        };


                        console.log(
                            "******** BUY SETUP CREATED ********"
                        );

                        console.log(
                            "ADX:",
                            candle.adx
                        );


                        continue;
                    }
                }
            }


            // =====================================================
            // SELL STRATEGY
            // =====================================================

            if (
                enableSell === true &&
                bothMACDBelow === true
            ) {

                const isRed =
                    candle.close <
                    candle.open;


                if (isRed) {

                    debug.red++;


                    // =================================================
                    // ADX FILTER
                    // =================================================

                    const adxPass =
                        !enableADX ||
                        (
                            Number.isFinite(candle.adx) &&
                            candle.adx >= adxThreshold
                        );


                    // =================================================
                    // ADX REJECTION
                    // =================================================

                    if (
                        enableADX &&
                        !adxPass
                    ) {

                        debug.adxRejected++;

                        continue;
                    }


                    // =================================================
                    // ADX VALID SELL SETUP
                    // =================================================

                    if (
                        enableADX &&
                        adxPass
                    ) {

                        debug.adxValidSellSetups++;
                    }


                    // =================================================
                    // EMA LOW
                    // =================================================

                    const validEMALow =
                        Number.isFinite(
                            candle.emaLow
                        );


                    if (validEMALow) {


                        // =============================================
                        // LOW < EMA LOW
                        // =============================================

                        const lowBelowEMA =
                            candle.low <
                            candle.emaLow;


                        if (lowBelowEMA) {

                            debug.lowBelowEMA++;


                            // =============================================
                            // HIGH >= EMA LOW
                            // =============================================

                            const highTouchesEMA =
                                candle.high >=
                                candle.emaLow;


                            if (highTouchesEMA) {

                                debug.highTouchesEMA++;

                                debug.validSellSetups++;


                                pendingSetup = {

                                    side: "SELL",

                                    setupTime:
                                        candle.time,

                                    setupHigh:
                                        candle.high,

                                    setupLow:
                                        candle.low,

                                    setupEMAHigh:
                                        candle.emaHigh,

                                    setupEMALow:
                                        candle.emaLow,

                                    setupADX:
                                        candle.adx,

                                    setupMACD5:
                                        candle.macd,

                                    setupSignal5:
                                        candle.signal,

                                    setupMACD15:
                                        previous15.macd,

                                    setupSignal15:
                                        previous15.signal,

                                    candleNumber: 1
                                };


                                console.log(
                                    "******** SELL SETUP CREATED ********"
                                );

                                console.log(
                                    "BUY ENABLED:",
                                    enableBuy
                                );

                                console.log(
                                    "SELL ENABLED:",
                                    enableSell
                                );

                                console.log(
                                    "ADX ENABLED:",
                                    enableADX
                                );

                                console.log(
                                    "ADX:",
                                    candle.adx
                                );

                                console.log(
                                    "ADX THRESHOLD:",
                                    adxThreshold
                                );

                                console.log(
                                    "SELL LOW:",
                                    candle.low
                                );

                                console.log(
                                    "EMA LOW:",
                                    candle.emaLow
                                );


                                continue;
                            }
                        }
                    }
                }
            }
        }
    }


    // =========================================================
    // 24. RETURN
    // =========================================================

    return {

        trades,

        candles: five,

        debug
    };
}