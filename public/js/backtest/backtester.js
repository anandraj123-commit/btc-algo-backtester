import { emaHigh, emaLow } from "../indicators/ema.js";
import { macd } from "../indicators/macd.js";
import { to15 } from "./dataProcessor.js";


// ============================================================
// BACKTESTER
// ============================================================
//
// BUY
// ------------------------------------------------------------
// 15M MACD > Signal
// 5M MACD > Signal
// Green candle
// High > EMA High
// Low <= EMA High
// Entry = Setup High Break
// SL = Setup Low
// TP = Entry + Risk × RR
//
// SELL
// ------------------------------------------------------------
// 15M MACD < Signal
// 5M MACD < Signal
// Red candle
// Low < EMA Low
// High >= EMA Low
// Entry = Setup Low Break
// SL = Setup High
// TP = Entry - Risk × RR
//
// DAILY SL RULE
// ------------------------------------------------------------
// If Max Consecutive SL is 2:
//
// SL #1 -> continue trading
// TP     -> SL counter stays 1
// SL #2 -> STOP ALL NEW TRADES FOR THAT DAY
//
// BUY + SELL SLs are counted together.
//
// Next trading day:
// counter resets to 0.
//
// IMPORTANT:
// TP NEVER resets the SL counter.
//
// ============================================================


export function backtest(candles, settings) {

    // =========================================================
    // 1. VALIDATE
    // =========================================================

    if (!Array.isArray(candles) || candles.length === 0) {

        return {
            trades: [],
            candles: [],
            debug: {
                totalHistorical: 0,
                total5m: 0,
                buyEnabled: settings?.enableBuy === true,
                sellEnabled: settings?.enableSell === true,
                leverage: Number(settings?.leverage) || 1,

                maxConsecutiveSL:
                    Number(settings?.maxConsecutiveSL) || 2,

                enableDailySLStop:
                    settings?.enableDailySLStop === true,

                dailySLStops: 0,
                dailySLCount: 0,
                tradingStoppedToday: false
            }
        };
    }


    // =========================================================
    // 2. SETTINGS
    // =========================================================

    const enableBuy =
        settings?.enableBuy === true;

    const enableSell =
        settings?.enableSell === true;

    const enableDailySLStop =
        settings?.enableDailySLStop === true;


    let maxConsecutiveSL =
        Number(settings?.maxConsecutiveSL);


    if (
        !Number.isFinite(maxConsecutiveSL) ||
        maxConsecutiveSL < 1
    ) {
        maxConsecutiveSL = 2;
    }


    let leverage =
        Number(settings?.leverage);


    if (
        !Number.isFinite(leverage) ||
        leverage <= 0
    ) {
        leverage = 1;
    }


    // =========================================================
    // 3. DAILY STATE
    // =========================================================

    let tradingDay = null;

    let dailySLCount = 0;

    let tradingStoppedToday = false;


    // =========================================================
    // 4. SORT DATA
    // =========================================================

    const allFive = [...candles]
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


    // =========================================================
    // 5. 15 MIN DATA
    // =========================================================

    const allFifteen =
        to15(allFive);


    // =========================================================
    // 6. MACD
    // =========================================================

    const allFiveMACD =
        macd(
            allFive,
            settings.fast,
            settings.slow,
            settings.signal
        );


    const allFifteenMACD =
        macd(
            allFifteen,
            settings.fast,
            settings.slow,
            settings.signal
        );


    // =========================================================
    // 7. EMA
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
    // 8. MERGE INDICATORS
    // =========================================================

    const calculatedFive =
        allFiveMACD.map(
            (candle, i) => ({

                ...candle,

                emaHigh:
                    allEMAHigh[i] ?? null,

                emaLow:
                    allEMALow[i] ?? null
            })
        );


    // =========================================================
    // 9. 15M MAP
    // =========================================================

    const fifteenMap =
        new Map();


    for (const candle of allFifteenMACD) {

        fifteenMap.set(
            candle.time,
            candle
        );
    }


    // =========================================================
    // 10. FILTER BACKTEST RANGE
    // =========================================================

    const five =
        calculatedFive.filter(
            candle =>
                candle.time >= settings.start &&
                candle.time <= settings.end
        );


    if (five.length === 0) {

        return {
            trades: [],
            candles: [],
            debug: {
                totalHistorical: allFive.length,
                total5m: 0,

                buyEnabled: enableBuy,
                sellEnabled: enableSell,

                leverage,

                enableDailySLStop,

                maxConsecutiveSL,

                dailySLStops: 0,
                dailySLCount: 0,
                tradingStoppedToday: false
            }
        };
    }


    // =========================================================
    // 11. TRADE STATE
    // =========================================================

    let pendingSetup = null;

    let activeTrade = null;

    const trades = [];


    // =========================================================
    // 12. DEBUG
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

        leverage,

        enableDailySLStop,

        maxConsecutiveSL,

        dailySLStops: 0,

        dailySLCount: 0,

        tradingStoppedToday: false,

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
    };


    // =========================================================
    // HELPER
    // =========================================================

    function getTradingDay(timestamp) {

        return new Date(timestamp * 1000)
            .toLocaleDateString(
                "en-CA",
                {
                    timeZone: "Asia/Kolkata"
                }
            );
    }


    // =========================================================
    // IMPORTANT HELPER:
    // RECORD SL
    // =========================================================

    function recordSL(trade, candle) {

        trades.push({

            ...trade,

            exitTime:
                candle.time,

            exitPrice:
                trade.sl,

            result:
                "SL",

            r:
                -1
        });


        // =============================================
        // INCREMENT DAILY SL COUNT
        // =============================================

        dailySLCount++;


        console.log(
            "SL HIT",
            trade.side,
            "Date:",
            tradingDay,
            "Daily SL:",
            dailySLCount,
            "/",
            maxConsecutiveSL
        );


        // =============================================
        // STOP FOR DAY
        // =============================================

        if (
            enableDailySLStop &&
            dailySLCount >= maxConsecutiveSL
        ) {

            tradingStoppedToday = true;

            pendingSetup = null;

            debug.dailySLStops++;


            console.log(
                "🚫 DAILY SL LIMIT REACHED",
                "| Date:",
                tradingDay,
                "| SL:",
                dailySLCount,
                "| Limit:",
                maxConsecutiveSL
            );
        }


        debug.dailySLCount =
            dailySLCount;

        debug.tradingStoppedToday =
            tradingStoppedToday;
    }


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


        // =====================================================
        // CURRENT TRADING DAY
        // =====================================================

        const candleDate =
            getTradingDay(candle.time);


        // =====================================================
        // NEW DAY
        // =====================================================

        if (
            tradingDay !== candleDate
        ) {

            tradingDay =
                candleDate;


            // RESET DAILY SL
            dailySLCount = 0;


            // RESET STOP
            tradingStoppedToday = false;


            // CANCEL old pending setup
            pendingSetup = null;


            debug.dailySLCount = 0;

            debug.tradingStoppedToday =
                false;


            console.log(
                "📅 NEW TRADING DAY:",
                tradingDay
            );
        }


        // =====================================================
        // ABSOLUTE DAILY STOP
        // =====================================================
        //
        // THIS IS THE MOST IMPORTANT PART.
        //
        // Once 2 SL happen:
        //
        // NOTHING BELOW THIS POINT CAN CREATE A TRADE.
        //
        // =====================================================

        if (
            enableDailySLStop &&
            tradingStoppedToday
        ) {

            pendingSetup = null;

            continue;
        }


        // =====================================================
        // FIND PREVIOUS 15M CANDLE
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
        // 5M MACD
        // =====================================================

        const macd5Above =
            candle.macd != null &&
            candle.signal != null &&
            candle.macd > candle.signal;


        const macd5Below =
            candle.macd != null &&
            candle.signal != null &&
            candle.macd < candle.signal;


        if (macd5Above)
            debug.macd5Above++;


        if (macd5Below)
            debug.macd5Below++;


        // =====================================================
        // 15M MACD
        // =====================================================

        const macd15Above =
            previous15.macd != null &&
            previous15.signal != null &&
            previous15.macd >
            previous15.signal;


        const macd15Below =
            previous15.macd != null &&
            previous15.signal != null &&
            previous15.macd <
            previous15.signal;


        if (macd15Above)
            debug.macd15Above++;


        if (macd15Below)
            debug.macd15Below++;


        // =====================================================
        // BOTH MACD
        // =====================================================

        const bothMACDAbove =
            macd5Above &&
            macd15Above;


        const bothMACDBelow =
            macd5Below &&
            macd15Below;


        if (bothMACDAbove)
            debug.bothMACDAbove++;


        if (bothMACDBelow)
            debug.bothMACDBelow++;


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
                    candle.low <=
                    activeTrade.sl;


                const hitTP =
                    candle.high >=
                    activeTrade.tp;


                // BOTH HIT
                // Conservative = SL first

                if (
                    hitSL &&
                    hitTP
                ) {

                    recordSL(
                        activeTrade,
                        candle
                    );

                    activeTrade =
                        null;

                    continue;
                }


                // SL

                if (hitSL) {

                    recordSL(
                        activeTrade,
                        candle
                    );

                    activeTrade =
                        null;

                    continue;
                }


                // TP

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


                    // IMPORTANT:
                    // TP DOES NOT RESET DAILY SL COUNT.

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


                // BOTH HIT
                // Conservative = SL first

                if (
                    hitSL &&
                    hitTP
                ) {

                    recordSL(
                        activeTrade,
                        candle
                    );

                    activeTrade =
                        null;

                    continue;
                }


                // SL

                if (hitSL) {

                    recordSL(
                        activeTrade,
                        candle
                    );

                    activeTrade =
                        null;

                    continue;
                }


                // TP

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


                    // IMPORTANT:
                    // TP DOES NOT RESET DAILY SL COUNT.

                    activeTrade =
                        null;

                    continue;
                }
            }


            // Trade still active
            continue;
        }


        // =====================================================
        // PENDING SETUP
        // =====================================================

        if (pendingSetup) {


            // =================================================
            // BUY BREAKOUT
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
                            riskPercent /
                            100;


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
            // SELL BREAKDOWN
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
                            riskPercent /
                            100;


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
            // MOVE CANDLE 1 → CANDLE 2
            // =================================================

            if (
                pendingSetup &&
                pendingSetup.candleNumber === 1
            ) {

                pendingSetup.candleNumber = 2;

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

                pendingSetup = null;
            }
        }


        // =====================================================
        // DAILY STOP CHECK AGAIN
        // =====================================================

        if (
            enableDailySLStop &&
            tradingStoppedToday
        ) {

            pendingSetup = null;

            continue;
        }


        // =====================================================
        // NEW BUY SETUP
        // =====================================================

        if (
            !pendingSetup &&
            !tradingStoppedToday &&
            enableBuy &&
            bothMACDAbove
        ) {

            const isGreen =
                candle.close >
                candle.open;


            if (isGreen) {

                debug.green++;


                if (
                    Number.isFinite(
                        candle.emaHigh
                    )
                ) {

                    const highAboveEMA =
                        candle.high >
                        candle.emaHigh;


                    if (highAboveEMA) {

                        debug.highAboveEMA++;


                        const lowTouchesEMA =
                            candle.low <=
                            candle.emaHigh;


                        if (lowTouchesEMA) {

                            debug.lowTouchesEMA++;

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
                                "BUY SETUP",
                                new Date(
                                    candle.time * 1000
                                ).toLocaleString(
                                    "en-IN",
                                    {
                                        timeZone:
                                            "Asia/Kolkata"
                                    }
                                )
                            );


                            continue;
                        }
                    }
                }
            }
        }


        // =====================================================
        // NEW SELL SETUP
        // =====================================================

        if (
            !pendingSetup &&
            !tradingStoppedToday &&
            enableSell &&
            bothMACDBelow
        ) {

            const isRed =
                candle.close <
                candle.open;


            if (isRed) {

                debug.red++;


                if (
                    Number.isFinite(
                        candle.emaLow
                    )
                ) {

                    const lowBelowEMA =
                        candle.low <
                        candle.emaLow;


                    if (lowBelowEMA) {

                        debug.lowBelowEMA++;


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
                                "SELL SETUP",
                                new Date(
                                    candle.time * 1000
                                ).toLocaleString(
                                    "en-IN",
                                    {
                                        timeZone:
                                            "Asia/Kolkata"
                                    }
                                )
                            );


                            continue;
                        }
                    }
                }
            }
        }
    }


    // =========================================================
    // FINAL DEBUG
    // =========================================================

    debug.dailySLCount =
        dailySLCount;

    debug.tradingStoppedToday =
        tradingStoppedToday;


    // =========================================================
    // RETURN
    // =========================================================

    return {

        trades,

        candles: five,

        debug
    };
}