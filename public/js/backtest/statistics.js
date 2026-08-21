// ============================================================
// STATISTICS
// ============================================================
//
// Calculates performance statistics from backtest trades.
//
// Expected trade format:
//
// {
//     r: 3,
//     result: "TP",
//     exitTime: 1234567890
// }
//
// R:
// +3R = 3 × risk amount
// -1R = 1 × risk amount loss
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
    // 2. INITIAL VALUES
    // =========================================================

    let equity = capital;

    let peakEquity = capital;

    let maxDrawdown = 0;

    let maxDrawdownAmount = 0;

    let maxDrawdownStart = null;

    let maxDrawdownEnd = null;

    let currentDrawdownStart = null;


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
    // 6. WIN / LOSS STREAKS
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
        // RISK AMOUNT
        //
        // IMPORTANT:
        //
        // We use CURRENT EQUITY.
        //
        // Example:
        //
        // Capital = ₹2000
        // Risk = 1%
        //
        // First trade risk = ₹20
        //
        // After equity becomes ₹2060:
        // Next risk = ₹20.60
        //
        // This is compounding.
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


            currentLossStreak = 0;

            currentWinStreak = 0;


            currentLossStreak++;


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


        // =====================================================
        // PEAK EQUITY
        // =====================================================

        if (
            equity >
            peakEquity
        ) {

            peakEquity =
                equity;

            currentDrawdownStart =
                null;
        }


        // =====================================================
        // DRAWDOWN
        // =====================================================

        const drawdownAmount =
            peakEquity -
            equity;


        const drawdownPct =
            peakEquity > 0
                ? (
                    drawdownAmount /
                    peakEquity
                ) * 100
                : 0;


        if (
            drawdownAmount >
            maxDrawdownAmount
        ) {

            maxDrawdownAmount =
                drawdownAmount;

            maxDrawdown =
                drawdownPct;

            maxDrawdownEnd =
                trade.exitTime ??
                null;
        }


        // =====================================================
        // EQUITY CURVE
        // =====================================================

        curve.push({

            time:
                trade.exitTime ??
                null,

            equity,

            drawdown:
                drawdownAmount,

            drawdownPct
        });
    }


    // =========================================================
    // 9. TOTAL TRADES
    // =========================================================

    const total =
        wins +
        losses +
        breakeven;


    // =========================================================
    // 10. WIN RATE
    // =========================================================

    const winRate =
        total > 0
            ? (
                wins /
                total
            ) * 100
            : 0;


    // =========================================================
    // 11. LOSS RATE
    // =========================================================

    const lossRate =
        total > 0
            ? (
                losses /
                total
            ) * 100
            : 0;


    // =========================================================
    // 12. PROFIT FACTOR
    // =========================================================

    let profitFactor = 0;

    if (grossLoss > 0) {

        profitFactor =
            grossProfit /
            grossLoss;

    } else if (grossProfit > 0) {

        profitFactor =
            Infinity;
    }


    // =========================================================
    // 13. AVERAGE R
    // =========================================================

    const averageR =
        total > 0
            ? totalR / total
            : 0;


    // =========================================================
    // 14. AVERAGE WIN R
    // =========================================================

    const averageWinR =
        wins > 0
            ? winningR / wins
            : 0;


    // =========================================================
    // 15. AVERAGE LOSS R
    // =========================================================

    const averageLossR =
        losses > 0
            ? losingR / losses
            : 0;


    // =========================================================
    // 16. AVERAGE WIN ₹
    // =========================================================

    const averageWin =
        wins > 0
            ? grossProfit / wins
            : 0;


    // =========================================================
    // 17. AVERAGE LOSS ₹
    // =========================================================

    const averageLoss =
        losses > 0
            ? grossLoss / losses
            : 0;


    // =========================================================
    // 18. EXPECTANCY
    // =========================================================
    //
    // Average R earned per trade.
    //
    // Example:
    //
    // 26% wins at +3R
    // 74% losses at -1R
    //
    // Expectancy:
    //
    // 0.26 × 3
    // -
    // 0.74 × 1
    //
    // = +0.04R
    //
    // =========================================================

    const expectancyR =
        total > 0
            ? totalR / total
            : 0;


    // =========================================================
    // 19. EXPECTANCY IN MONEY
    // =========================================================

    const expectancyMoney =
        total > 0
            ? totalProfit / total
            : 0;


    // =========================================================
    // 20. RETURN %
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
    // 21. MAX DRAWDOWN %
    // =========================================================

    const maxDD =
        maxDrawdown;


    // =========================================================
    // 22. RECOVERY
    // =========================================================

    const recovery =
        maxDrawdownAmount > 0
            ? totalProfit /
              maxDrawdownAmount
            : 0;


    // =========================================================
    // 23. LONG / SHORT STATISTICS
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
    // 24. RETURN STATISTICS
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
        // WIN RATE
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

        maxDD,

        maxDrawdownAmount,

        maxDrawdownStart,

        maxDrawdownEnd,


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