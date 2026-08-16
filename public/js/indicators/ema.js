// ============================================================
// EMA INDICATOR
// ============================================================

export function ema(values, period) {

    // Validate period
    period = Number(period);

    if (
        !Number.isFinite(period) ||
        period <= 0
    ) {
        return Array(values.length).fill(null);
    }

    period = Math.floor(period);

    // Output array
    const out =
        Array(values.length).fill(null);

    // EMA multiplier
    const multiplier =
        2 / (period + 1);

    let previousEMA = null;

    let sum = 0;

    let count = 0;


    // =========================================================
    // CALCULATE EMA
    // =========================================================

    for (
        let i = 0;
        i < values.length;
        i++
    ) {

        const value =
            Number(values[i]);


        // -----------------------------------------------------
        // Ignore invalid values
        // -----------------------------------------------------

        if (
            !Number.isFinite(value)
        ) {
            continue;
        }


        // -----------------------------------------------------
        // First EMA value is based on SMA
        // -----------------------------------------------------

        if (
            count < period
        ) {

            sum += value;

            count++;


            if (
                count === period
            ) {

                previousEMA =
                    sum / period;

                out[i] =
                    previousEMA;
            }

            continue;
        }


        // -----------------------------------------------------
        // Normal EMA calculation
        //
        // EMA =
        // (Price - Previous EMA) × Multiplier
        // + Previous EMA
        // -----------------------------------------------------

        previousEMA =
            (
                value -
                previousEMA
            ) *
            multiplier +
            previousEMA;


        out[i] =
            previousEMA;
    }


    return out;
}


// ============================================================
// EMA HIGH
// ============================================================
//
// BUY strategy uses:
//
// High > EMA High
//
// Low <= EMA High
//
// ============================================================

export function emaHigh(
    candles,
    period = 9
) {

    if (
        !Array.isArray(candles)
    ) {
        return [];
    }


    const highs =
        candles.map(
            candle =>
                Number(candle.high)
        );


    return ema(
        highs,
        period
    );
}


// ============================================================
// EMA LOW
// ============================================================
//
// SELL strategy uses:
//
// Low < EMA Low
//
// High >= EMA Low
//
// ============================================================

export function emaLow(
    candles,
    period = 9
) {

    if (
        !Array.isArray(candles)
    ) {
        return [];
    }


    const lows =
        candles.map(
            candle =>
                Number(candle.low)
        );


    return ema(
        lows,
        period
    );
}