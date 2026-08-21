console.log("MY APP.JS STARTED");

import { CONFIG } from "./config.js";
import { fetchBatches } from "./delta/deltaClient.js";
import { csv } from "./backtest/dataProcessor.js";
import { backtest } from "./backtest/backtester.js";
import { stats } from "./backtest/statistics.js";
import { charts } from "./charts/charts.js";

// ============================================================
// GLOBAL DATA
// ============================================================

let data = [];


// ============================================================
// SHORTCUT
// ============================================================

const $ = (id) =>
    document.getElementById(id);


// ============================================================
// LOG
// ============================================================

function log(message = "") {

    const logBox = $("log");

    if (!logBox) return;

    const time =
        new Date().toLocaleTimeString();

    logBox.textContent +=
        `[${time}] ${message}\n`;

    logBox.scrollTop =
        logBox.scrollHeight;
}


// ============================================================
// STATUS
// ============================================================

function setStatus(status) {

    const element = $("status");

    if (!element) return;

    element.textContent = status;
}


// ============================================================
// DEFAULT DATES
// ============================================================

function setDefaultDates() {

    const now = new Date();

    const start =
        new Date(
            now.getTime() -
            7 * 24 * 60 * 60 * 1000
        );


    function formatDateTimeLocal(date) {

        const year =
            date.getFullYear();

        const month =
            String(
                date.getMonth() + 1
            ).padStart(2, "0");

        const day =
            String(
                date.getDate()
            ).padStart(2, "0");

        const hours =
            String(
                date.getHours()
            ).padStart(2, "0");

        const minutes =
            String(
                date.getMinutes()
            ).padStart(2, "0");

        return (
            `${year}-${month}-${day}T${hours}:${minutes}`
        );
    }


    if ($("start")) {

        $("start").value =
            formatDateTimeLocal(start);
    }


    if ($("end")) {

        $("end").value =
            formatDateTimeLocal(now);
    }
}


// ============================================================
// INITIAL UI
// ============================================================

function initializeUI() {

    setDefaultDates();


    // ========================================================
    // SYMBOL
    // ========================================================

    if (
        $("symbol") &&
        !$("symbol").value
    ) {

        $("symbol").value =
            CONFIG.symbol;
    }


    // ========================================================
    // MACD FAST
    // ========================================================

    if (
        $("fast") &&
        !$("fast").value
    ) {

        $("fast").value =
            CONFIG.fast;
    }


    // ========================================================
    // MACD SLOW
    // ========================================================

    if (
        $("slow") &&
        !$("slow").value
    ) {

        $("slow").value =
            CONFIG.slow;
    }


    // ========================================================
    // MACD SIGNAL
    // ========================================================

    if (
        $("signal") &&
        !$("signal").value
    ) {

        $("signal").value =
            CONFIG.signal;
    }


    // ========================================================
    // EMA
    // ========================================================

    if (
        $("ema") &&
        !$("ema").value
    ) {

        $("ema").value =
            CONFIG.emaPeriod;
    }


    // ========================================================
    // BUY
    // ========================================================

    if ($("enableBuy")) {

        $("enableBuy").checked =
            true;
    }


    // ========================================================
    // SELL
    // ========================================================

    if ($("enableSell")) {

        $("enableSell").checked =
            true;
    }


    // ========================================================
    // LEVERAGE
    // ========================================================

    if (
        $("leverage") &&
        !$("leverage").value
    ) {

        $("leverage").value =
            "200";
    }


    updateDataSourceUI();

    updateStrategyStatus();
}


// ============================================================
// DATA SOURCE UI
// ============================================================

function updateDataSourceUI() {

    const source =
        $("source")?.value;

    const chooseButton =
        $("choose");

    const fetchButton =
        $("fetch");


    if (source === "csv") {

        if (chooseButton) {

            chooseButton.style.display =
                "inline-block";
        }

        if (fetchButton) {

            fetchButton.style.display =
                "none";
        }

    } else {

        if (chooseButton) {

            chooseButton.style.display =
                "none";
        }

        if (fetchButton) {

            fetchButton.style.display =
                "inline-block";
        }
    }
}


// ============================================================
// STRATEGY STATUS
// ============================================================

function updateStrategyStatus() {

    const buyToggle =
        $("enableBuy");

    const sellToggle =
        $("enableSell");

    const buyStatus =
        $("buyStatus");

    const sellStatus =
        $("sellStatus");


    if (
        buyToggle &&
        buyStatus
    ) {

        buyStatus.textContent =
            buyToggle.checked
                ? "ON"
                : "OFF";

        buyStatus.classList.toggle(
            "off",
            !buyToggle.checked
        );
    }


    if (
        sellToggle &&
        sellStatus
    ) {

        sellStatus.textContent =
            sellToggle.checked
                ? "ON"
                : "OFF";

        sellStatus.classList.toggle(
            "off",
            !sellToggle.checked
        );
    }
}


// ============================================================
// FORMAT NUMBER
// ============================================================

function formatNumber(
    value,
    decimals = 2
) {

    if (
        !Number.isFinite(
            Number(value)
        )
    ) {

        return "-";
    }


    return Number(value)
        .toLocaleString(
            "en-IN",
            {
                minimumFractionDigits:
                    decimals,

                maximumFractionDigits:
                    decimals
            }
        );
}


// ============================================================
// FORMAT PRICE
// ============================================================

function formatPrice(value) {

    return formatNumber(
        value,
        2
    );
}


// ============================================================
// FORMAT DATE/TIME
// ============================================================

function formatDateTime(timestamp) {

    if (
        timestamp === null ||
        timestamp === undefined ||
        timestamp === ""
    ) {

        return "-";
    }


    const numeric =
        Number(timestamp);


    if (
        !Number.isFinite(numeric)
    ) {

        return "-";
    }


    return new Date(
        numeric * 1000
    ).toLocaleString();
}


// ============================================================
// FORMAT DURATION
// ============================================================

function formatDuration(seconds) {

    if (
        !Number.isFinite(
            Number(seconds)
        ) ||
        Number(seconds) <= 0
    ) {

        return "-";
    }


    const totalSeconds =
        Math.floor(
            Number(seconds)
        );


    const days =
        Math.floor(
            totalSeconds /
            86400
        );


    const hours =
        Math.floor(
            (
                totalSeconds %
                86400
            ) /
            3600
        );


    const minutes =
        Math.floor(
            (
                totalSeconds %
                3600
            ) /
            60
        );


    if (days > 0) {

        return `${days}d ${hours}h ${minutes}m`;
    }


    if (hours > 0) {

        return `${hours}h ${minutes}m`;
    }


    return `${minutes}m`;
}


// ============================================================
// CSV FILE
// ============================================================

async function handleCSVFile(event) {

    try {

        const file =
            event.target.files[0];

        if (!file) {
            return;
        }


        setStatus("LOADING CSV");


        log(
            `Loading CSV: ${file.name}`
        );


        const text =
            await file.text();


        data =
            csv(text);


        if (!data.length) {

            throw new Error(
                "CSV contains no valid candle data."
            );
        }


        const first =
            data[0];

        const last =
            data[
                data.length - 1
            ];


        if ($("info")) {

            $("info").textContent =
                `${data.length.toLocaleString()} 5m candles loaded from CSV`;
        }


        log(
            `Loaded ${data.length.toLocaleString()} candles`
        );


        log(
            `Data start: ${
                formatDateTime(first.time)
            }`
        );


        log(
            `Data end: ${
                formatDateTime(last.time)
            }`
        );


        setStatus("DATA READY");

    } catch (error) {

        setStatus("ERROR");


        log(
            `CSV ERROR: ${error.message}`
        );


        console.error(
            "CSV error:",
            error
        );
    }
}


// ============================================================
// FETCH DELTA DATA
// ============================================================

async function fetchDeltaData() {

    try {

        setStatus("FETCHING");


        log("");

        log("================================");

        log("DELTA DATA FETCH");

        log("================================");


        const symbol =
            $("symbol")?.value ||
            CONFIG.symbol;


        const startValue =
            $("start")?.value;


        const endValue =
            $("end")?.value;


        if (!startValue) {

            throw new Error(
                "Start date is required."
            );
        }


        if (!endValue) {

            throw new Error(
                "End date is required."
            );
        }


        const startDate =
            new Date(
                startValue
            );


        const endDate =
            new Date(
                endValue
            );


        if (
            Number.isNaN(
                startDate.getTime()
            )
        ) {

            throw new Error(
                "Please select a valid start date."
            );
        }


        if (
            Number.isNaN(
                endDate.getTime()
            )
        ) {

            throw new Error(
                "Please select a valid end date."
            );
        }


        if (
            endDate <= startDate
        ) {

            throw new Error(
                "End date must be after start date."
            );
        }


        const start =
            Math.floor(
                startDate.getTime() /
                1000
            );


        const end =
            Math.floor(
                endDate.getTime() /
                1000
            );


        log(
            `Symbol: ${symbol}`
        );


        log(
            `Start: ${
                formatDateTime(start)
            }`
        );


        log(
            `End: ${
                formatDateTime(end)
            }`
        );


        log(
            "Fetching Delta historical candles..."
        );


        const fetchedData =
            await fetchBatches({
                symbol,
                start,
                end
            });


        if (
            !Array.isArray(
                fetchedData
            )
        ) {

            throw new Error(
                "Delta fetch did not return an array."
            );
        }


        if (!fetchedData.length) {

            throw new Error(
                "Delta returned no candle data."
            );
        }


        log(
            `Raw candles received: ${
                fetchedData.length.toLocaleString()
            }`
        );


        // ====================================================
        // REMOVE DUPLICATES
        // ====================================================

        const unique =
            new Map();


        for (
            const candle of fetchedData
        ) {

            if (
                candle &&
                candle.time !== undefined &&
                candle.time !== null
            ) {

                unique.set(
                    Number(candle.time),
                    candle
                );
            }
        }


        data =
            [...unique.values()]
                .sort(
                    (a, b) =>
                        Number(a.time) -
                        Number(b.time)
                );


        if (!data.length) {

            throw new Error(
                "No valid candles found."
            );
        }


        const first =
            data[0];

        const last =
            data[
                data.length - 1
            ];


        if ($("info")) {

            $("info").textContent =
                `${data.length.toLocaleString()} 5m candles loaded from Delta`;
        }


        log(
            `Loaded ${
                data.length.toLocaleString()
            } unique 5m candles`
        );


        log(
            `Actual start: ${
                formatDateTime(first.time)
            }`
        );


        log(
            `Actual end: ${
                formatDateTime(last.time)
            }`
        );


        setStatus("DATA READY");


    } catch (error) {

        setStatus("ERROR");


        log(
            `DELTA ERROR: ${error.message}`
        );


        console.error(
            "Delta fetch error:",
            error
        );
    }
}


// ============================================================
// BUILD SETTINGS
// ============================================================

function getSettings() {

    const startElement =
        $("start");

    const endElement =
        $("end");


    const start =
        startElement?.value
            ? Math.floor(
                new Date(
                    startElement.value
                ).getTime() /
                1000
            )
            : 0;


    const end =
        endElement?.value
            ? Math.floor(
                new Date(
                    endElement.value
                ).getTime() /
                1000
            )
            : 0;


    // ========================================================
    // STRATEGY
    // ========================================================

    const enableBuy =
        $("enableBuy")
            ? $("enableBuy").checked === true
            : false;


    const enableSell =
        $("enableSell")
            ? $("enableSell").checked === true
            : false;


    // ========================================================
    // CAPITAL
    // ========================================================

    const capital =
        $("capital")
            ? Number(
                $("capital").value
            )
            : 0;


    // ========================================================
    // RISK
    // ========================================================

    const risk =
        $("risk")
            ? Number(
                $("risk").value
            )
            : 0;


    // ========================================================
    // LEVERAGE
    // ========================================================

    const leverage =
        $("leverage")
            ? Number(
                $("leverage").value
            )
            : 1;


    // ========================================================
    // RR
    // ========================================================

    const rr =
        $("rr")
            ? Number(
                $("rr").value
            )
            : 0;


    // ========================================================
    // MACD
    // ========================================================

    const fast =
        $("fast")
            ? Number(
                $("fast").value
            )
            : 12;


    const slow =
        $("slow")
            ? Number(
                $("slow").value
            )
            : 26;


    const signal =
        $("signal")
            ? Number(
                $("signal").value
            )
            : 9;


    // ========================================================
    // EMA
    // ========================================================

    const ema =
        $("ema")
            ? Number(
                $("ema").value
            )
            : 9;


    // ========================================================
    // LOCAL LOOKBACK
    // ========================================================

    const localLookback =
        $("localLookback")
            ? Number(
                $("localLookback").value
            )
            : 20;


    const settings = {

        start,

        end,

        capital,

        risk,

        leverage,

        rr,

        fast,

        slow,

        signal,

        ema,

        localLookback,

        enableBuy,

        enableSell
    };


    console.log(
        "========== FINAL SETTINGS =========="
    );

    console.log(settings);


    return settings;
}


// ============================================================
// VALIDATE SETTINGS
// ============================================================

function validateSettings(settings) {

    if (
        settings.enableBuy !== true &&
        settings.enableSell !== true
    ) {

        throw new Error(
            "Please enable at least BUY or SELL strategy."
        );
    }


    if (
        !Number.isFinite(
            settings.capital
        ) ||
        settings.capital <= 0
    ) {

        throw new Error(
            "Capital must be greater than 0."
        );
    }


    if (
        !Number.isFinite(
            settings.risk
        ) ||
        settings.risk <= 0
    ) {

        throw new Error(
            "Risk must be greater than 0."
        );
    }


    if (
        !Number.isFinite(
            settings.rr
        ) ||
        settings.rr <= 0
    ) {

        throw new Error(
            "Risk/Reward must be greater than 0."
        );
    }


    if (
        !Number.isFinite(
            settings.leverage
        ) ||
        settings.leverage <= 0
    ) {

        throw new Error(
            "Leverage must be greater than 0."
        );
    }


    if (
        !Number.isFinite(
            settings.ema
        ) ||
        settings.ema <= 0
    ) {

        throw new Error(
            "EMA period must be greater than 0."
        );
    }


    if (
        !Number.isFinite(
            settings.localLookback
        ) ||
        settings.localLookback < 3
    ) {

        throw new Error(
            "Local swing lookback must be at least 3."
        );
    }


    if (
        settings.start &&
        settings.end &&
        settings.end <= settings.start
    ) {

        throw new Error(
            "Backtest end date must be after start date."
        );
    }
}


// ============================================================
// RENDER METRICS
// ============================================================

function renderMetrics(result) {

    const metrics =
        $("metrics");


    if (!metrics) {
        return;
    }


    const items = [

        [
            "Total Trades",
            result.total
        ],

        [
            "Wins",
            result.wins
        ],

        [
            "Losses",
            result.losses
        ],

        [
            "Breakeven",
            result.breakeven
        ],

        [
            "Win Rate",
            `${formatNumber(
                result.winRate,
                2
            )}%`
        ],

        [
            "Loss Rate",
            `${formatNumber(
                result.lossRate,
                2
            )}%`
        ],

        [
            "Total R",
            `${formatNumber(
                result.totalR,
                2
            )}R`
        ],

        [
            "Expectancy",
            `${formatNumber(
                result.expectancyR,
                3
            )}R`
        ],

        [
            "P&L",
            `₹${formatNumber(
                result.pnl,
                2
            )}`
        ],

        [
            "Return",
            `${formatNumber(
                result.returnPct,
                2
            )}%`
        ],

        [
            "Profit Factor",
            Number.isFinite(
                result.profitFactor
            )
                ? formatNumber(
                    result.profitFactor,
                    2
                )
                : "∞"
        ],

        [
            "Max DD",
            `${formatNumber(
                result.maxDD,
                2
            )}%`
        ],

        [
            "Max DD ₹",
            `₹${formatNumber(
                result.maxDrawdownAmount,
                2
            )}`
        ],

        [
            "Recovery Factor",
            formatNumber(
                result.recovery,
                2
            )
        ],

        [
            "Max Win Streak",
            result.maxWinStreak
        ],

        [
            "Max Loss Streak",
            result.maxLossStreak
        ]
    ];


    metrics.innerHTML =
        items
            .map(
                ([label, value]) => `
                    <div class="metric">

                        <small>
                            ${label}
                        </small>

                        <strong>
                            ${value}
                        </strong>

                    </div>
                `
            )
            .join("");
}


// ============================================================
// RENDER DRAWDOWN
// ============================================================

function renderDrawdownStats(result) {

    log("");

    log("--------------------------------");

    log("DRAWDOWN ANALYSIS");

    log("--------------------------------");


    log(
        `Maximum Drawdown: ${
            formatNumber(
                result.maxDD,
                2
            )
        }%`
    );


    log(
        `Maximum Drawdown Amount: ₹${
            formatNumber(
                result.maxDrawdownAmount,
                2
            )
        }`
    );


    log(
        `Peak Equity Before Max DD: ₹${
            formatNumber(
                result.maxDrawdownPeakEquity,
                2
            )
        }`
    );


    log(
        `Trough Equity: ₹${
            formatNumber(
                result.maxDrawdownTroughEquity,
                2
            )
        }`
    );


    log(
        `Drawdown Start: ${
            formatDateTime(
                result.maxDrawdownStart
            )
        }`
    );


    log(
        `Drawdown Bottom: ${
            formatDateTime(
                result.maxDrawdownEnd
            )
        }`
    );


    log(
        `Longest Drawdown Duration: ${
            formatDuration(
                result.longestDrawdownDuration
            )
        }`
    );


    if (
        result.longestDrawdownStart !== null
    ) {

        log(
            `Longest DD Start: ${
                formatDateTime(
                    result.longestDrawdownStart
                )
            }`
        );
    }


    if (
        result.longestDrawdownEnd !== null
    ) {

        log(
            `Longest DD Recovery: ${
                formatDateTime(
                    result.longestDrawdownEnd
                )
            }`
        );
    }


    if (
        result.currentDrawdownDuration > 0
    ) {

        log(
            `Current Unrecovered DD Duration: ${
                formatDuration(
                    result.currentDrawdownDuration
                )
            }`
        );
    }


    log(
        `Recovery Factor: ${
            formatNumber(
                result.recovery,
                2
            )
        }`
    );


    log("--------------------------------");
}


// ============================================================
// RENDER DEBUG
// ============================================================

function renderDebug(debug) {

    log("");

    log("--------------------------------");

    log("STRATEGY DEBUG");

    log("--------------------------------");


    // ========================================================
    // GENERAL
    // ========================================================

    log(
        `Historical 5M candles: ${
            debug.totalHistorical?.toLocaleString() ?? 0
        }`
    );


    log(
        `Backtest 5M candles: ${
            debug.total5m?.toLocaleString() ?? 0
        }`
    );


    log(
        `BUY enabled: ${
            debug.buyEnabled
                ? "YES"
                : "NO"
        }`
    );


    log(
        `SELL enabled: ${
            debug.sellEnabled
                ? "YES"
                : "NO"
        }`
    );


    log(
        `Leverage: ${
            debug.leverage ?? "-"
        }×`
    );


    // ========================================================
    // 15M TREND
    // ========================================================

    log("");

    log("15M TREND FILTER");

    log("--------------------------------");


    log(
        `15M Bullish EMA50 trend: ${
            debug.trendBullish?.toLocaleString() ?? 0
        }`
    );


    log(
        `15M Bearish EMA50 trend: ${
            debug.trendBearish?.toLocaleString() ?? 0
        }`
    );


    log(
        `15M MACD Bullish: ${
            debug.macdBullish?.toLocaleString() ?? 0
        }`
    );


    log(
        `15M MACD Bearish: ${
            debug.macdBearish?.toLocaleString() ?? 0
        }`
    );


    log(
        `Valid BUY 15M trend: ${
            debug.longTrend?.toLocaleString() ?? 0
        }`
    );


    log(
        `Valid SELL 15M trend: ${
            debug.shortTrend?.toLocaleString() ?? 0
        }`
    );


    // ========================================================
    // BUY
    // ========================================================

    log("");

    log("BUY STRATEGY");

    log("--------------------------------");


    log(
        `BUY trend candidates: ${
            debug.buyTrendCandidates?.toLocaleString() ?? 0
        }`
    );


    log(
        `Bullish candles: ${
            debug.buyBullish?.toLocaleString() ?? 0
        }`
    );


    log(
        `Previous local lows found: ${
            debug.localLowFound?.toLocaleString() ?? 0
        }`
    );


    log(
        `Liquidity low sweeps: ${
            debug.liquidityLowSweeps?.toLocaleString() ?? 0
        }`
    );


    log(
        `Closed back above sweep: ${
            debug.closeBackAboveSweep?.toLocaleString() ?? 0
        }`
    );


    log(
        `EMA High reclaim: ${
            debug.buyEMAReclaim?.toLocaleString() ?? 0
        }`
    );


    log(
        `Valid BUY setups: ${
            debug.validBuySetups?.toLocaleString() ?? 0
        }`
    );


    log(
        `BUY breakout candle 1: ${
            debug.buyBreakout1?.toLocaleString() ?? 0
        }`
    );


    log(
        `BUY breakout candle 2: ${
            debug.buyBreakout2?.toLocaleString() ?? 0
        }`
    );


    // ========================================================
    // SELL
    // ========================================================

    log("");

    log("SELL STRATEGY");

    log("--------------------------------");


    log(
        `SELL trend candidates: ${
            debug.sellTrendCandidates?.toLocaleString() ?? 0
        }`
    );


    log(
        `Bearish candles: ${
            debug.sellBearish?.toLocaleString() ?? 0
        }`
    );


    log(
        `Previous local highs found: ${
            debug.localHighFound?.toLocaleString() ?? 0
        }`
    );


    log(
        `Liquidity high sweeps: ${
            debug.liquidityHighSweeps?.toLocaleString() ?? 0
        }`
    );


    log(
        `Closed back below sweep: ${
            debug.closeBackBelowSweep?.toLocaleString() ?? 0
        }`
    );


    log(
        `EMA Low reclaim: ${
            debug.sellEMAReclaim?.toLocaleString() ?? 0
        }`
    );


    log(
        `Valid SELL setups: ${
            debug.validSellSetups?.toLocaleString() ?? 0
        }`
    );


    log(
        `SELL breakdown candle 1: ${
            debug.sellBreakdown1?.toLocaleString() ?? 0
        }`
    );


    log(
        `SELL breakdown candle 2: ${
            debug.sellBreakdown2?.toLocaleString() ?? 0
        }`
    );


    // ========================================================
    // TRADE MANAGEMENT
    // ========================================================

    log("");

    log("TRADE MANAGEMENT");

    log("--------------------------------");


    log(
        `Cancelled setups: ${
            debug.cancelled?.toLocaleString() ?? 0
        }`
    );


    log(
        "Rule: Only ONE active trade at a time."
    );


    log(
        "New trades are blocked until SL or TP."
    );


    log("--------------------------------");
}


// ============================================================
// RENDER TRADES
// ============================================================

function renderTrades(trades) {

    const table =
        $("trades");


    if (!table) {
        return;
    }


    if (
        !Array.isArray(trades) ||
        !trades.length
    ) {

        table.innerHTML = `
            <tr>
                <td colspan="10">
                    No completed trades found.
                </td>
            </tr>
        `;

        return;
    }


    table.innerHTML =
        trades
            .map(
                (trade, index) => {

                    const resultClass =
                        trade.result === "TP"
                            ? "color: #65e6a2;"
                            : trade.result === "SL"
                                ? "color: #ff7070;"
                                : "color: #f5c542;";


                    const sideClass =
                        trade.side === "BUY"
                            ? "color: #65e6a2; font-weight: bold;"
                            : "color: #ff7070; font-weight: bold;";


                    return `
                        <tr>

                            <td>
                                ${index + 1}
                            </td>

                            <td style="${sideClass}">
                                ${trade.side || "-"}
                            </td>

                            <td>
                                ${formatDateTime(
                                    trade.setupTime
                                )}
                            </td>

                            <td>
                                ${formatDateTime(
                                    trade.entryTime
                                )}
                            </td>

                            <td>
                                ${formatPrice(
                                    trade.entry
                                )}
                            </td>

                            <td>
                                ${formatPrice(
                                    trade.sl
                                )}
                            </td>

                            <td>
                                ${formatPrice(
                                    trade.tp
                                )}
                            </td>

                            <td>
                                ${formatPrice(
                                    trade.exitPrice
                                )}
                            </td>

                            <td style="${resultClass}">
                                ${trade.result || "-"}
                            </td>

                            <td>
                                ${formatNumber(
                                    trade.r,
                                    2
                                )}R
                            </td>

                        </tr>
                    `;
                }
            )
            .join("");
}


// ============================================================
// RUN BACKTEST
// ============================================================

function runBacktest() {

    try {

        // ====================================================
        // DATA CHECK
        // ====================================================

        if (
            !data ||
            !data.length
        ) {

            throw new Error(
                "No data loaded. Fetch Delta data or upload CSV first."
            );
        }


        setStatus("BACKTESTING");


        log("");

        log("================================");

        log("STARTING BACKTEST");

        log("================================");


        // ====================================================
        // SETTINGS
        // ====================================================

        const settings =
            getSettings();


        validateSettings(
            settings
        );


        // ====================================================
        // SETTINGS LOG
        // ====================================================

        log(
            `Initial capital: ₹${
                formatNumber(
                    settings.capital
                )
            }`
        );


        log(
            `Risk per trade: ${
                settings.risk
            }%`
        );


        log(
            `Leverage: ${
                settings.leverage
            }×`
        );


        log(
            `Risk/Reward: 1:${
                settings.rr
            }`
        );


        log(
            `15M MACD: ${
                settings.fast
            }/${
                settings.slow
            }/${
                settings.signal
            }`
        );


        log(
            `5M EMA High/Low: ${
                settings.ema
            }`
        );


        log(
            `Local swing lookback: ${
                settings.localLookback
            } candles`
        );


        // ====================================================
        // STRATEGIES
        // ====================================================

        log("");

        log("--------------------------------");

        log("SELECTED STRATEGIES");

        log("--------------------------------");


        log(
            `BUY: ${
                settings.enableBuy
                    ? "ON"
                    : "OFF"
            }`
        );


        log(
            `SELL: ${
                settings.enableSell
                    ? "ON"
                    : "OFF"
            }`
        );


        // ====================================================
        // STRATEGY DESCRIPTION
        // ====================================================

        log("");

        log("--------------------------------");

        log("CURRENT STRATEGY");

        log("--------------------------------");


        if (
            settings.enableBuy
        ) {

            log(
                "BUY: 15M Close > EMA50"
            );

            log(
                "BUY: 15M MACD > Signal"
            );

            log(
                "BUY: 5M sweeps previous local low"
            );

            log(
                "BUY: 5M closes back above swept low"
            );

            log(
                "BUY: Bullish candle"
            );

            log(
                "BUY: Low touches 9 EMA High"
            );

            log(
                "BUY: Close reclaims 9 EMA High"
            );

            log(
                "BUY: Entry = Setup High break"
            );

            log(
                "BUY: Entry allowed for next 2 candles"
            );

            log(
                "BUY: SL = Setup Low"
            );

            log(
                "BUY: TP = Entry + Risk × RR"
            );
        }


        if (
            settings.enableSell
        ) {

            log("");

            log(
                "SELL: 15M Close < EMA50"
            );

            log(
                "SELL: 15M MACD < Signal"
            );

            log(
                "SELL: 5M sweeps previous local high"
            );

            log(
                "SELL: 5M closes back below swept high"
            );

            log(
                "SELL: Bearish candle"
            );

            log(
                "SELL: High touches 9 EMA Low"
            );

            log(
                "SELL: Close reclaims 9 EMA Low"
            );

            log(
                "SELL: Entry = Setup Low break"
            );

            log(
                "SELL: Entry allowed for next 2 candles"
            );

            log(
                "SELL: SL = Setup High"
            );

            log(
                "SELL: TP = Entry - Risk × RR"
            );
        }


        log("");

        log(
            "TRADE LOCK: Only one active trade at a time."
        );


        log(
            "No new trade until current trade reaches SL or TP."
        );


        // ====================================================
        // DATE
        // ====================================================

        log("");

        log(
            `Backtest Start: ${
                formatDateTime(
                    settings.start
                )
            }`
        );


        log(
            `Backtest End: ${
                formatDateTime(
                    settings.end
                )
            }`
        );


        // ====================================================
        // DATA
        // ====================================================

        log("");

        log(
            `Input candles: ${
                data.length.toLocaleString()
            }`
        );


        // ====================================================
        // RUN BACKTEST
        // ====================================================

        const result =
            backtest(
                data,
                settings
            );


        if (!result) {

            throw new Error(
                "Backtester returned no result."
            );
        }


        if (
            !Array.isArray(
                result.trades
            )
        ) {

            throw new Error(
                "Backtester result does not contain trades."
            );
        }


        // ====================================================
        // TRADE COUNT
        // ====================================================

        log("");

        log(
            `Completed trades: ${
                result.trades.length
            }`
        );


        // ====================================================
        // STATISTICS
        // ====================================================

        const statistics =
            stats(
                result.trades,
                settings.capital,
                settings.risk
            );


        // ====================================================
        // RENDER
        // ====================================================

        renderMetrics(
            statistics
        );


        renderTrades(
            result.trades
        );


        renderDebug(
            result.debug || {}
        );


        renderDrawdownStats(
            statistics
        );


        // ====================================================
        // CHART
        // ====================================================

        if (
            typeof charts === "function"
        ) {

            charts(
                statistics.curve
            );
        }


        // ====================================================
        // SUMMARY
        // ====================================================

        log("");

        log("================================");

        log("BACKTEST COMPLETE");

        log("================================");


        log(
            `Total Trades: ${
                statistics.total
            }`
        );


        log(
            `Wins: ${
                statistics.wins
            }`
        );


        log(
            `Losses: ${
                statistics.losses
            }`
        );


        log(
            `Breakeven: ${
                statistics.breakeven
            }`
        );


        log(
            `Win Rate: ${
                formatNumber(
                    statistics.winRate,
                    2
                )
            }%`
        );


        log(
            `Loss Rate: ${
                formatNumber(
                    statistics.lossRate,
                    2
                )
            }%`
        );


        log(
            `Total R: ${
                formatNumber(
                    statistics.totalR,
                    2
                )
            }R`
        );


        log(
            `Expectancy: ${
                formatNumber(
                    statistics.expectancyR,
                    3
                )
            }R`
        );


        log(
            `P&L: ₹${
                formatNumber(
                    statistics.pnl,
                    2
                )
            }`
        );


        log(
            `Return: ${
                formatNumber(
                    statistics.returnPct,
                    2
                )
            }%`
        );


        log(
            `Profit Factor: ${
                Number.isFinite(
                    statistics.profitFactor
                )
                    ? formatNumber(
                        statistics.profitFactor,
                        2
                    )
                    : "∞"
            }`
        );


        log(
            `Maximum Drawdown: ${
                formatNumber(
                    statistics.maxDD,
                    2
                )
            }%`
        );


        log(
            `Maximum Drawdown Amount: ₹${
                formatNumber(
                    statistics.maxDrawdownAmount,
                    2
                )
            }`
        );


        log(
            `Recovery Factor: ${
                formatNumber(
                    statistics.recovery,
                    2
                )
            }`
        );


        log(
            `Leverage: ${
                settings.leverage
            }×`
        );


        log(
            "Risk is calculated from current equity."
        );


        log(
            "Only one active trade is allowed at any time."
        );


        log(
            "A new trade cannot be opened until the existing trade reaches TP or SL."
        );


        setStatus("COMPLETE");


    } catch (error) {

        setStatus("ERROR");


        log("");

        log(
            `BACKTEST ERROR: ${
                error.message
            }`
        );


        console.error(
            "Backtest error:",
            error
        );
    }
}


// ============================================================
// RESET
// ============================================================

function resetApplication() {

    data = [];


    if ($("info")) {

        $("info").textContent =
            "Select a date range and load BTCUSD 5-minute candles.";
    }


    if ($("metrics")) {

        $("metrics").innerHTML = "";
    }


    if ($("trades")) {

        $("trades").innerHTML = "";
    }


    if ($("log")) {

        $("log").textContent = "";
    }


    if ($("file")) {

        $("file").value = "";
    }


    if ($("enableBuy")) {

        $("enableBuy").checked =
            true;
    }


    if ($("enableSell")) {

        $("enableSell").checked =
            true;
    }


    if ($("leverage")) {

        $("leverage").value =
            "200";
    }


    if ($("ema")) {

        $("ema").value =
            CONFIG.emaPeriod;
    }


    if ($("rr")) {

        $("rr").value =
            3;
    }


    if ($("risk")) {

        $("risk").value =
            1;
    }


    if ($("capital")) {

        $("capital").value =
            2000;
    }


    setDefaultDates();

    updateDataSourceUI();

    updateStrategyStatus();


    setStatus("READY");


    log(
        "Application reset."
    );

    log(
        "BUY Strategy: ON"
    );

    log(
        "SELL Strategy: ON"
    );

    log(
        "Leverage: 200×"
    );

    log(
        "Capital: ₹2,000"
    );

    log(
        "Risk: 1%"
    );

    log(
        "RR: 1:3"
    );
}


// ============================================================
// EVENT LISTENERS
// ============================================================


// ============================================================
// DATA SOURCE
// ============================================================

if ($("source")) {

    $("source").addEventListener(
        "change",
        updateDataSourceUI
    );
}


// ============================================================
// CHOOSE CSV
// ============================================================

if ($("choose")) {

    $("choose").addEventListener(
        "click",
        () => {

            const fileInput =
                $("file");

            if (fileInput) {

                fileInput.click();
            }
        }
    );
}


// ============================================================
// CSV
// ============================================================

if ($("file")) {

    $("file").addEventListener(
        "change",
        handleCSVFile
    );
}


// ============================================================
// FETCH DELTA
// ============================================================

if ($("fetch")) {

    $("fetch").addEventListener(
        "click",
        fetchDeltaData
    );
}


// ============================================================
// RUN
// ============================================================

if ($("run")) {

    $("run").addEventListener(
        "click",
        runBacktest
    );
}


// ============================================================
// RESET
// ============================================================

if ($("reset")) {

    $("reset").addEventListener(
        "click",
        resetApplication
    );
}


// ============================================================
// BUY TOGGLE
// ============================================================

if ($("enableBuy")) {

    $("enableBuy").addEventListener(
        "change",
        () => {

            const enabled =
                $("enableBuy").checked;


            updateStrategyStatus();


            log(
                `BUY Strategy changed: ${
                    enabled
                        ? "ON"
                        : "OFF"
                }`
            );
        }
    );
}


// ============================================================
// SELL TOGGLE
// ============================================================

if ($("enableSell")) {

    $("enableSell").addEventListener(
        "change",
        () => {

            const enabled =
                $("enableSell").checked;


            updateStrategyStatus();


            log(
                `SELL Strategy changed: ${
                    enabled
                        ? "ON"
                        : "OFF"
                }`
            );
        }
    );
}


// ============================================================
// LEVERAGE
// ============================================================

if ($("leverage")) {

    $("leverage").addEventListener(
        "change",
        () => {

            log(
                `Leverage selected: ${
                    $("leverage").value
                }×`
            );
        }
    );
}


// ============================================================
// INITIALIZE
// ============================================================

initializeUI();


log(
    "BTC Algo Backtester initialized."
);


log(
    "Default date range: LAST 7 DAYS"
);


log(
    "Strategy: 15M Trend + 5M Liquidity Sweep + EMA Reclaim"
);


log(
    "BUY and SELL controls enabled."
);


log(
    "BUY: 15M Close > EMA50 + 15M MACD > Signal"
);


log(
    "BUY: Previous local low sweep"
);


log(
    "BUY: Close back above swept low"
);


log(
    "BUY: Bullish EMA High reclaim"
);


log(
    "BUY: Break setup high within next 2 candles"
);


log(
    "BUY: SL = setup low"
);


log(
    "SELL: 15M Close < EMA50 + 15M MACD < Signal"
);


log(
    "SELL: Previous local high sweep"
);


log(
    "SELL: Close back below swept high"
);


log(
    "SELL: Bearish EMA Low reclaim"
);


log(
    "SELL: Break setup low within next 2 candles"
);


log(
    "SELL: SL = setup high"
);


log(
    "Risk/Reward: Configurable"
);


log(
    "Risk/Trade: Configurable"
);


log(
    "IMPORTANT: Only ONE active trade at a time."
);


log(
    "A new trade cannot be opened until the existing trade reaches TP or SL."
);