// ============================================================
// STATISTICS
// ============================================================
//
// Calculates complete backtest performance statistics.
//
// Trade format:
//
// {
//     r: 3,
//     result: "TP",
//     side: "BUY",
//     exitTime: 1234567890
// }
//
// IMPORTANT:
// Risk is calculated from CURRENT EQUITY.
// Therefore this uses compounding.
//
// Example:
//
// Capital = ₹2000
// Risk = 1%
//
// Trade 1 risk = ₹20
// Trade 2 risk depends on updated equity.
//
// ============================================================

export function stats(
    trades = [],
    capital = 2000,
    riskPct = 1
) {

    // =========================================================
    // 1. VALIDATION
    // =========================================================

    if (!Array.isArray(trades)) {
        trades = [];
    }

    capital = Number(capital);

    if (
        !Number.isFinite(capital) ||
        capital <= 0
    ) {
        capital = 2000;
    }

    riskPct = Number(riskPct);

    if (
        !Number.isFinite(riskPct) ||
        riskPct <= 0
    ) {
        riskPct = 1;
    }


    // =========================================================
    // 2. INITIAL EQUITY
    // =========================================================

    let equity = capital;

    let peakEquity = capital;

    let peakTime = null;

    let maxDrawdown = 0;

    let maxDrawdownAmount = 0;

    let maxDrawdownStart = null;

    let maxDrawdownEnd = null;

    let maxDrawdownPeakEquity = capital;

    let maxDrawdownTroughEquity = capital;

    let currentDrawdownStart = null;

    let currentDrawdownPeakEquity = capital;

    let currentDrawdownPeakTime = null;

    let currentDrawdownBottom = capital;

    let currentDrawdownBottomTime = null;

    let currentDrawdownRecovered = false;

    let longestDrawdownDuration = 0;

    let longestDrawdownStart = null;

    let longestDrawdownEnd = null;


    // =========================================================
    // 3. TRADE COUNTERS
    // =========================================================

    let wins = 0;

    let losses = 0;

    let breakeven = 0;


    // =========================================================
    // 4. PROFIT / LOSS
    // =========================================================

    let grossProfit = 0;

    let grossLoss = 0;

    let totalProfit = 0;


    // =========================================================
    // 5. R STATISTICS
    // =========================================================

    let totalR = 0;

    let winningR = 0;

    let losingR = 0;


    // =========================================================
    // 6. STREAKS
    // =========================================================

    let currentWinStreak = 0;

    let currentLossStreak = 0;

    let maxWinStreak = 0;

    let maxLossStreak = 0;


    // =========================================================
    // 7. EQUITY CURVE
    // =========================================================

    const curve = [

        {
            time: null,

            equity: capital,

            peakEquity: capital,

            drawdown: 0,

            drawdownPct: 0
        }

    ];


    // =========================================================
    // 8. PROCESS TRADES
    // =========================================================

    for (
        let i = 0;
        i < trades.length;
        i++
    ) {

        const trade = trades[i];

        if (!trade) {
            continue;
        }


        // -----------------------------------------------------
        // R MULTIPLE
        // -----------------------------------------------------

        const r =
            Number(trade.r);


        if (!Number.isFinite(r)) {
            continue;
        }


        // -----------------------------------------------------
        // CURRENT RISK
        // -----------------------------------------------------

        const riskAmount =
            equity *
            (
                riskPct / 100
            );


        // -----------------------------------------------------
        // P&L
        // -----------------------------------------------------

        const pnl =
            r *
            riskAmount;


        equity += pnl;

        totalProfit += pnl;

        totalR += r;


        // =====================================================
        // WIN
        // =====================================================

        if (r > 0) {

            wins++;

            grossProfit += pnl;

            winningR += r;

            currentWinStreak++;

            currentLossStreak = 0;

            maxWinStreak =
                Math.max(
                    maxWinStreak,
                    currentWinStreak
                );
        }


        // =====================================================
        // LOSS
        // =====================================================

        else if (r < 0) {

            losses++;

            grossLoss +=
                Math.abs(pnl);

            losingR +=
                Math.abs(r);

            currentLossStreak++;

            currentWinStreak = 0;

            maxLossStreak =
                Math.max(
                    maxLossStreak,
                    currentLossStreak
                );
        }


        // =====================================================
        // BREAKEVEN
        // =====================================================

        else {

            breakeven++;

            currentWinStreak = 0;

            currentLossStreak = 0;
        }


        // -----------------------------------------------------
        // TRADE TIME
        // -----------------------------------------------------

        const tradeTime =
            trade.exitTime ??
            null;


        // =====================================================
        // NEW EQUITY HIGH
        // =====================================================

        if (
            equity >
            peakEquity
        ) {

            // -------------------------------------------------
            // If we were inside a drawdown, this is recovery.
            // -------------------------------------------------

            if (
                currentDrawdownStart !== null
            ) {

                const recoveryTime =
                    tradeTime !== null
                        ? Number(tradeTime)
                        : null;


                if (
                    recoveryTime !== null
                ) {

                    const duration =
                        recoveryTime -
                        currentDrawdownStart;


                    if (
                        duration >
                        longestDrawdownDuration
                    ) {

                        longestDrawdownDuration =
                            duration;

                        longestDrawdownStart =
                            currentDrawdownStart;

                        longestDrawdownEnd =
                            recoveryTime;
                    }
                }


                currentDrawdownRecovered =
                    true;
            }


            // -------------------------------------------------
            // New peak
            // -------------------------------------------------

            peakEquity =
                equity;

            peakTime =
                tradeTime;


            // -------------------------------------------------
            // Reset current drawdown
            // -------------------------------------------------

            currentDrawdownStart =
                null;

            currentDrawdownPeakEquity =
                equity;

            currentDrawdownPeakTime =
                tradeTime;

            currentDrawdownBottom =
                equity;

            currentDrawdownBottomTime =
                tradeTime;
        }


        // =====================================================
        // DRAW DOWN
        // =====================================================

        const drawdownAmount =
            Math.max(
                0,
                peakEquity -
                equity
            );


        const drawdownPct =
            peakEquity > 0
                ? (
                    drawdownAmount /
                    peakEquity
                ) * 100
                : 0;


        // =====================================================
        // START NEW DRAWDOWN
        // =====================================================

        if (
            drawdownAmount > 0 &&
            currentDrawdownStart === null
        ) {

            currentDrawdownStart =
                peakTime !== null
                    ? Number(peakTime)
                    : tradeTime;

            currentDrawdownPeakEquity =
                peakEquity;

            currentDrawdownPeakTime =
                peakTime;

            currentDrawdownBottom =
                equity;

            currentDrawdownBottomTime =
                tradeTime;

            currentDrawdownRecovered =
                false;
        }


        // =====================================================
        // UPDATE DRAW DOWN BOTTOM
        // =====================================================

        if (
            currentDrawdownStart !== null &&
            equity <
            currentDrawdownBottom
        ) {

            currentDrawdownBottom =
                equity;

            currentDrawdownBottomTime =
                tradeTime;
        }


        // =====================================================
        // MAXIMUM DRAW DOWN
        // =====================================================

        if (
            drawdownAmount >
            maxDrawdownAmount
        ) {

            maxDrawdownAmount =
                drawdownAmount;

            maxDrawdown =
                drawdownPct;

            maxDrawdownPeakEquity =
                peakEquity;

            maxDrawdownTroughEquity =
                equity;

            maxDrawdownStart =
                currentDrawdownStart;

            maxDrawdownEnd =
                tradeTime;
        }


        // =====================================================
        // EQUITY CURVE
        // =====================================================

        curve.push({

            time:
                tradeTime,

            equity,

            peakEquity,

            drawdown:
                drawdownAmount,

            drawdownPct
        });
    }


    // =========================================================
    // 9. HANDLE OPEN DRAW DOWN AT END
    // =========================================================

    if (
        currentDrawdownStart !== null &&
        !currentDrawdownRecovered
    ) {

        // Drawdown is still active at the end.
        // There is no recovery time yet.

        maxDrawdownEnd =
            maxDrawdownEnd;

    }


    // =========================================================
    // 10. TOTAL TRADES
    // =========================================================

    const total =
        wins +
        losses +
        breakeven;


    // =========================================================
    // 11. WIN RATE
    // =========================================================

    const winRate =
        total > 0
            ? (
                wins /
                total
            ) * 100
            : 0;


    // =========================================================
    // 12. LOSS RATE
    // =========================================================

    const lossRate =
        total > 0
            ? (
                losses /
                total
            ) * 100
            : 0;


    // =========================================================
    // 13. PROFIT FACTOR
    // =========================================================

    let profitFactor = 0;

    if (
        grossLoss > 0
    ) {

        profitFactor =
            grossProfit /
            grossLoss;

    } else if (
        grossProfit > 0
    ) {

        profitFactor =
            Infinity;
    }


    // =========================================================
    // 14. AVERAGE R
    // =========================================================

    const averageR =
        total > 0
            ? totalR / total
            : 0;


    // =========================================================
    // 15. AVERAGE WIN R
    // =========================================================

    const averageWinR =
        wins > 0
            ? winningR / wins
            : 0;


    // =========================================================
    // 16. AVERAGE LOSS R
    // =========================================================

    const averageLossR =
        losses > 0
            ? losingR / losses
            : 0;


    // =========================================================
    // 17. AVERAGE WIN ₹
    // =========================================================

    const averageWin =
        wins > 0
            ? grossProfit / wins
            : 0;


    // =========================================================
    // 18. AVERAGE LOSS ₹
    // =========================================================

    const averageLoss =
        losses > 0
            ? grossLoss / losses
            : 0;


    // =========================================================
    // 19. EXPECTANCY
    // =========================================================

    const expectancyR =
        total > 0
            ? totalR / total
            : 0;


    // =========================================================
    // 20. EXPECTANCY MONEY
    // =========================================================

    const expectancyMoney =
        total > 0
            ? totalProfit / total
            : 0;


    // =========================================================
    // 21. RETURN %
    // =========================================================

    const returnPct =
        capital > 0
            ? (
                (
                    equity -
                    capital
                ) /
                capital
            ) * 100
            : 0;


    // =========================================================
    // 22. RECOVERY FACTOR
    // =========================================================

    const recovery =
        maxDrawdownAmount > 0
            ? totalProfit /
              maxDrawdownAmount
            : 0;


    // =========================================================
    // 23. DRAWDOWN DURATION
    // =========================================================

    let currentDrawdownDuration = 0;

    if (
        currentDrawdownStart !== null &&
        trades.length > 0
    ) {

        const lastTrade =
            trades[
                trades.length - 1
            ];

        const lastTime =
            lastTrade?.exitTime;

        if (
            lastTime !== null &&
            lastTime !== undefined
        ) {

            currentDrawdownDuration =
                Number(lastTime) -
                Number(currentDrawdownStart);
        }
    }


    // =========================================================
    // 24. LONG / SHORT STATISTICS
    // =========================================================

    const buyTrades =
        trades.filter(
            t =>
                t?.side === "BUY"
        );


    const sellTrades =
        trades.filter(
            t =>
                t?.side === "SELL"
        );


    const buyWins =
        buyTrades.filter(
            t =>
                Number(t.r) > 0
        ).length;


    const sellWins =
        sellTrades.filter(
            t =>
                Number(t.r) > 0
        ).length;


    const buyLosses =
        buyTrades.filter(
            t =>
                Number(t.r) < 0
        ).length;


    const sellLosses =
        sellTrades.filter(
            t =>
                Number(t.r) < 0
        ).length;


    const buyWinRate =
        buyTrades.length > 0
            ? (
                buyWins /
                buyTrades.length
            ) * 100
            : 0;


    const sellWinRate =
        sellTrades.length > 0
            ? (
                sellWins /
                sellTrades.length
            ) * 100
            : 0;


    // =========================================================
    // 25. RETURN
    // =========================================================

    return {

        // -----------------------------------------------------
        // BASIC
        // -----------------------------------------------------

        total,

        wins,

        losses,

        breakeven,


        // -----------------------------------------------------
        // COMPATIBILITY ALIASES
        //
        // This fixes app.js:
        // result.w
        // result.l
        // result.pf
        // -----------------------------------------------------

        w:
            wins,

        l:
            losses,

        pf:
            profitFactor,


        // -----------------------------------------------------
        // RATES
        // -----------------------------------------------------

        winRate,

        lossRate,


        // -----------------------------------------------------
        // MONEY
        // -----------------------------------------------------

        startingCapital:
            capital,

        endingCapital:
            equity,

        pnl:
            totalProfit,

        returnPct,


        // -----------------------------------------------------
        // R
        // -----------------------------------------------------

        totalR,

        averageR,

        averageWinR,

        averageLossR,

        expectancyR,

        expectancyMoney,


        // -----------------------------------------------------
        // PROFIT / LOSS
        // -----------------------------------------------------

        grossProfit,

        grossLoss,

        averageWin,

        averageLoss,

        profitFactor,


        // -----------------------------------------------------
        // DRAWDOWN
        // -----------------------------------------------------

        maxDD:
            maxDrawdown,

        maxDrawdown,

        maxDrawdownAmount,

        maxDrawdownStart,

        maxDrawdownEnd,

        maxDrawdownPeakEquity,

        maxDrawdownTroughEquity,


        // -----------------------------------------------------
        // DRAWDOWN DURATION
        // -----------------------------------------------------

        longestDrawdownDuration,

        longestDrawdownStart,

        longestDrawdownEnd,

        currentDrawdownDuration,


        // -----------------------------------------------------
        // STREAKS
        // -----------------------------------------------------

        maxWinStreak,

        maxLossStreak,


        // -----------------------------------------------------
        // RECOVERY
        // -----------------------------------------------------

        recovery,


        // -----------------------------------------------------
        // BUY
        // -----------------------------------------------------

        buyTrades:
            buyTrades.length,

        buyWins,

        buyLosses,

        buyWinRate,


        // -----------------------------------------------------
        // SELL
        // -----------------------------------------------------

        sellTrades:
            sellTrades.length,

        sellWins,

        sellLosses,

        sellWinRate,


        // -----------------------------------------------------
        // EQUITY CURVE
        // -----------------------------------------------------

        curve
    };
}