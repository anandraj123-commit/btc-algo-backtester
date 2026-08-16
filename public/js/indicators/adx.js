// ============================================================
// ADX INDICATOR
// ============================================================

export function adx(candles, period = 14) {

    const length =
        candles.length;

    const result =
        new Array(length).fill(null);

    if (
        !Array.isArray(candles) ||
        length === 0
    ) {
        return result;
    }

    period =
        Number(period);

    if (
        !Number.isFinite(period) ||
        period <= 0
    ) {
        return result;
    }

    // ----------------------------------------------------------
    // TR / +DM / -DM
    // ----------------------------------------------------------

    const tr =
        new Array(length).fill(0);

    const plusDM =
        new Array(length).fill(0);

    const minusDM =
        new Array(length).fill(0);

    for (
        let i = 1;
        i < length;
        i++
    ) {

        const current =
            candles[i];

        const previous =
            candles[i - 1];

        const high =
            Number(current.high);

        const low =
            Number(current.low);

        const previousHigh =
            Number(previous.high);

        const previousLow =
            Number(previous.low);

        const previousClose =
            Number(previous.close);

        const highLow =
            high - low;

        const highClose =
            Math.abs(
                high - previousClose
            );

        const lowClose =
            Math.abs(
                low - previousClose
            );

        tr[i] =
            Math.max(
                highLow,
                highClose,
                lowClose
            );

        const upMove =
            high - previousHigh;

        const downMove =
            previousLow - low;

        if (
            upMove > downMove &&
            upMove > 0
        ) {

            plusDM[i] =
                upMove;
        }

        if (
            downMove > upMove &&
            downMove > 0
        ) {

            minusDM[i] =
                downMove;
        }
    }

    // ----------------------------------------------------------
    // Wilder smoothing
    // ----------------------------------------------------------

    let smoothedTR = 0;
    let smoothedPlusDM = 0;
    let smoothedMinusDM = 0;

    for (
        let i = 1;
        i <= period &&
        i < length;
        i++
    ) {

        smoothedTR +=
            tr[i];

        smoothedPlusDM +=
            plusDM[i];

        smoothedMinusDM +=
            minusDM[i];
    }

    const dx =
        new Array(length).fill(null);

    for (
        let i = period;
        i < length;
        i++
    ) {

        if (i > period) {

            smoothedTR =
                smoothedTR -
                (
                    smoothedTR /
                    period
                ) +
                tr[i];

            smoothedPlusDM =
                smoothedPlusDM -
                (
                    smoothedPlusDM /
                    period
                ) +
                plusDM[i];

            smoothedMinusDM =
                smoothedMinusDM -
                (
                    smoothedMinusDM /
                    period
                ) +
                minusDM[i];
        }

        if (
            smoothedTR <= 0
        ) {
            continue;
        }

        const plusDI =
            100 *
            (
                smoothedPlusDM /
                smoothedTR
            );

        const minusDI =
            100 *
            (
                smoothedMinusDM /
                smoothedTR
            );

        const denominator =
            plusDI +
            minusDI;

        if (
            denominator <= 0
        ) {
            continue;
        }

        dx[i] =
            100 *
            Math.abs(
                plusDI -
                minusDI
            ) /
            denominator;
    }

    // ----------------------------------------------------------
    // ADX = Wilder average of DX
    // ----------------------------------------------------------

    let firstADXIndex =
        -1;

    let dxSum = 0;
    let dxCount = 0;

    for (
        let i = period;
        i < length;
        i++
    ) {

        if (
            Number.isFinite(
                dx[i]
            )
        ) {

            dxSum +=
                dx[i];

            dxCount++;

            if (
                dxCount === period
            ) {

                firstADXIndex =
                    i;

                result[i] =
                    dxSum /
                    period;

                break;
            }
        }
    }

    if (
        firstADXIndex === -1
    ) {
        return result;
    }

    // ----------------------------------------------------------
    // Wilder smoothing of ADX
    // ----------------------------------------------------------

    for (
        let i =
            firstADXIndex + 1;
        i < length;
        i++
    ) {

        if (
            !Number.isFinite(
                dx[i]
            )
        ) {
            continue;
        }

        result[i] =
            (
                (
                    result[i - 1] *
                    (period - 1)
                ) +
                dx[i]
            ) /
            period;
    }

    return result;
}