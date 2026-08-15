import { emaHigh } from "../indicators/ema.js";
import { macd } from "../indicators/macd.js";
import { to15 } from "./dataProcessor.js";

export function backtest(candles, settings) {
    // =========================================================
    // 1. FILTER 5-MINUTE DATA
    // =========================================================

    const five = candles
        .filter(
            (c) =>
                c.time >= settings.start &&
                c.time <= settings.end
        )
        .sort((a, b) => a.time - b.time);

    if (five.length === 0) {
        return {
            trades: [],
            candles: [],
            debug: {
                total5m: 0,
                macd5Above: 0,
                macd15Above: 0,
                bothMACDAbove: 0,
                green: 0,
                highAboveEMA: 0,
                lowTouchesEMA: 0,
                validSetups: 0,
                breakout1: 0,
                breakout2: 0,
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
    //
    // MACD:
    // Fast = 12
    // Slow = 26
    // Signal = 9
    // =========================================================

    const fiveMACD = macd(
        five,
        settings.fast,
        settings.slow,
        settings.signal
    );

    const fifteenMACD = macd(
        fifteen,
        settings.fast,
        settings.slow,
        settings.signal
    );

    // =========================================================
    // 4. CALCULATE 9 EMA HIGH
    // =========================================================

    const emaHighValues = emaHigh(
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
    // 7. DEBUG INFORMATION
    // =========================================================

    const debug = {
        total5m: 0,

        macd5Above: 0,

        macd15Above: 0,

        bothMACDAbove: 0,

        green: 0,

        highAboveEMA: 0,

        lowTouchesEMA: 0,

        validSetups: 0,

        breakout1: 0,

        breakout2: 0,

        cancelled: 0
    };

    // =========================================================
    // 8. PROCESS EACH 5-MINUTE CANDLE
    // =========================================================

    for (let i = 0; i < fiveMACD.length; i++) {

        const current5 = fiveMACD[i];

        const candle = {
            ...current5,
            emaHigh: emaHighValues[i]
        };

        debug.total5m++;

        // =====================================================
        // 9. FIND PREVIOUS COMPLETED 15-MINUTE CANDLE
        // =====================================================

        /*
            Example:

            10:00 - 10:15
            15-minute candle

            10:15
            5-minute candle

            At 10:15 we are allowed to use
            the completed 10:00-10:15 candle.
        */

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
        // 10. 5-MINUTE MACD CONDITION
        //
        // MACD LINE > SIGNAL LINE
        // =====================================================

        const macd5Above =
            candle.macd !== null &&
            candle.signal !== null &&
            candle.macd > candle.signal;

        if (macd5Above) {
            debug.macd5Above++;
        }

        // =====================================================
        // 11. 15-MINUTE MACD CONDITION
        //
        // MACD LINE > SIGNAL LINE
        // =====================================================

        const macd15Above =
            previous15.macd !== null &&
            previous15.signal !== null &&
            previous15.macd > previous15.signal;

        if (macd15Above) {
            debug.macd15Above++;
        }

        // =====================================================
        // 12. BOTH MACD CONDITIONS
        // =====================================================

        const bothMACDAbove =
            macd5Above &&
            macd15Above;

        if (bothMACDAbove) {
            debug.bothMACDAbove++;
        }

        // =====================================================
        // 13. MANAGE ACTIVE TRADE FIRST
        // =====================================================

        if (activeTrade) {

            const hitSL =
                candle.low <= activeTrade.sl;

            const hitTP =
                candle.high >= activeTrade.tp;

            // -------------------------------------------------
            // BOTH SL AND TP HIT IN SAME CANDLE
            //
            // We use conservative assumption:
            // SL is hit first.
            // -------------------------------------------------

            if (hitSL && hitTP) {

                trades.push({
                    ...activeTrade,

                    exitTime: candle.time,

                    exitPrice: activeTrade.sl,

                    result: "SL",

                    r: -1
                });

                activeTrade = null;

                continue;
            }

            // -------------------------------------------------
            // STOP LOSS
            // -------------------------------------------------

            if (hitSL) {

                trades.push({
                    ...activeTrade,

                    exitTime: candle.time,

                    exitPrice: activeTrade.sl,

                    result: "SL",

                    r: -1
                });

                activeTrade = null;

                continue;
            }

            // -------------------------------------------------
            // TAKE PROFIT
            // -------------------------------------------------

            if (hitTP) {

                trades.push({
                    ...activeTrade,

                    exitTime: candle.time,

                    exitPrice: activeTrade.tp,

                    result: "TP",

                    r: settings.rr
                });

                activeTrade = null;

                continue;
            }

            // -------------------------------------------------
            // TRADE IS STILL ACTIVE
            //
            // IMPORTANT:
            // Do NOT look for a new setup.
            // -------------------------------------------------

            continue;
        }

        // =====================================================
        // 14. CHECK PENDING SETUP
        //
        // We are allowed only TWO candles:
        //
        // Candle 1
        // Candle 2
        // =====================================================

        if (pendingSetup) {

            // -------------------------------------------------
            // CHECK BREAKOUT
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

                // Safety check
                if (risk > 0) {

                    const tp =
                        entry +
                        risk * settings.rr;

                    activeTrade = {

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

                    // -----------------------------------------
                    // CANDLE 1 BREAKOUT
                    // -----------------------------------------

                    if (
                        pendingSetup.candleNumber === 1
                    ) {

                        debug.breakout1++;
                    }

                    // -----------------------------------------
                    // CANDLE 2 BREAKOUT
                    // -----------------------------------------

                    if (
                        pendingSetup.candleNumber === 2
                    ) {

                        debug.breakout2++;
                    }

                    pendingSetup = null;

                    continue;
                }

                // Invalid setup where SL >= entry
                pendingSetup = null;

                continue;
            }

            // -------------------------------------------------
            // MOVE FROM CANDLE 1 TO CANDLE 2
            // -------------------------------------------------

            if (
                pendingSetup.candleNumber === 1
            ) {

                pendingSetup.candleNumber = 2;

                continue;
            }

            // -------------------------------------------------
            // CANDLE 2 FAILED
            //
            // CANCEL SETUP
            // -------------------------------------------------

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

            // -------------------------------------------------
            // MACD CONDITION
            // -------------------------------------------------

            if (!bothMACDAbove) {
                continue;
            }

            // -------------------------------------------------
            // GREEN CANDLE
            // -------------------------------------------------

            const isGreen =
                candle.close >
                candle.open;

            if (!isGreen) {
                continue;
            }

            debug.green++;

            // -------------------------------------------------
            // 9 EMA HIGH MUST EXIST
            // -------------------------------------------------

            if (
                candle.emaHigh === null ||
                candle.emaHigh === undefined ||
                !Number.isFinite(candle.emaHigh)
            ) {
                continue;
            }

            // -------------------------------------------------
            // HIGH MUST BE ABOVE 9 EMA HIGH
            // -------------------------------------------------

            const highAboveEMA =
                candle.high >
                candle.emaHigh;

            if (!highAboveEMA) {
                continue;
            }

            debug.highAboveEMA++;

            // -------------------------------------------------
            // LOW MUST TOUCH OR GO BELOW EMA HIGH
            // -------------------------------------------------

            const lowTouchesEMA =
                candle.low <=
                candle.emaHigh;

            if (!lowTouchesEMA) {
                continue;
            }

            debug.lowTouchesEMA++;

            // =================================================
            // VALID SETUP FOUND
            // =================================================

            debug.validSetups++;

            // -------------------------------------------------
            // Setup candle
            // -------------------------------------------------

            pendingSetup = {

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

    // =========================================================
    // 16. RETURN RESULT
    // =========================================================

    return {

        trades,

        candles: five,

        debug
    };
}