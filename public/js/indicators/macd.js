// ============================================================
// MACD INDICATOR
// ============================================================

import { ema } from "./ema.js";


// ============================================================
// MACD
// ============================================================
//
// MACD Line   = Fast EMA - Slow EMA
// Signal Line = EMA of MACD Line
//
// Default:
// Fast   = 12
// Slow   = 26
// Signal = 9
//
// ============================================================

export function macd(
    candles,
    fast = 12,
    slow = 26,
    signal = 9
) {

    // ---------------------------------------------------------
    // Safety check
    // ---------------------------------------------------------

    if (
        !Array.isArray(candles) ||
        candles.length === 0
    ) {
        return [];
    }


    // =========================================================
    // CLOSE PRICES
    // =========================================================

    const closes =
        candles.map(
            candle =>
                Number(candle.close)
        );


    // =========================================================
    // FAST EMA
    // =========================================================

    const fastEMA =
        ema(
            closes,
            fast
        );


    // =========================================================
    // SLOW EMA
    // =========================================================

    const slowEMA =
        ema(
            closes,
            slow
        );


    // =========================================================
    // MACD LINE
    // =========================================================
    //
    // MACD = Fast EMA - Slow EMA
    //
    // =========================================================

    const macdLine =
        closes.map(
            (_, i) => {

                if (
                    fastEMA[i] === null ||
                    slowEMA[i] === null
                ) {
                    return null;
                }

                return (
                    fastEMA[i] -
                    slowEMA[i]
                );
            }
        );


    // =========================================================
    // SIGNAL LINE
    // =========================================================
    //
    // Signal = EMA(MACD)
    //
    // =========================================================

    const signalLine =
        ema(
            macdLine,
            signal
        );


    // =========================================================
    // RETURN MACD DATA
    // =========================================================

    return candles.map(
        (candle, i) => {

            const currentMACD =
                macdLine[i];

            const currentSignal =
                signalLine[i];


            const previousMACD =
                i > 0
                    ? macdLine[i - 1]
                    : null;


            const previousSignal =
                i > 0
                    ? signalLine[i - 1]
                    : null;


            // -------------------------------------------------
            // BULLISH CROSS
            // -------------------------------------------------
            //
            // Previous:
            // MACD <= Signal
            //
            // Current:
            // MACD > Signal
            //
            // -------------------------------------------------

            const bullishCross =
                previousMACD !== null &&
                previousSignal !== null &&
                currentMACD !== null &&
                currentSignal !== null &&
                previousMACD <= previousSignal &&
                currentMACD > currentSignal;


            // -------------------------------------------------
            // BEARISH CROSS
            // -------------------------------------------------
            //
            // Previous:
            // MACD >= Signal
            //
            // Current:
            // MACD < Signal
            //
            // -------------------------------------------------

            const bearishCross =
                previousMACD !== null &&
                previousSignal !== null &&
                currentMACD !== null &&
                currentSignal !== null &&
                previousMACD >= previousSignal &&
                currentMACD < currentSignal;


            return {

                ...candle,

                macd:
                    currentMACD,

                signal:
                    currentSignal,

                // MACD > Signal
                macdAbove:
                    currentMACD !== null &&
                    currentSignal !== null &&
                    currentMACD > currentSignal,

                // MACD < Signal
                macdBelow:
                    currentMACD !== null &&
                    currentSignal !== null &&
                    currentMACD < currentSignal,

                // MACD bullish crossover
                bullishCross,

                // MACD bearish crossover
                bearishCross
            };
        }
    );
}