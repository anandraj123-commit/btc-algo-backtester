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

let equityChartReady = false;

// ============================================================
// SHORTCUT
// ============================================================

const $ = (id) => document.getElementById(id);

// ============================================================
// LOG
// ============================================================

function log(message) {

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

    element.textContent =
        status;
}

// ============================================================
// DEFAULT DATES
// ============================================================

function setDefaultDates() {

    const now =
        new Date();

    // Default = last 7 days
    const start =
        new Date(
            now.getTime() -
            7 * 24 * 60 * 60 * 1000
        );

    function formatDate(date) {

        const local =
            new Date(
                date.getTime() -
                date.getTimezoneOffset() * 60000
            );

        return local
            .toISOString()
            .slice(0, 16);
    }

    $("start").value =
        formatDate(start);

    $("end").value =
        formatDate(now);
}

// ============================================================
// INITIAL UI
// ============================================================

function initializeUI() {

    setDefaultDates();

    // Default settings
    if (!$("symbol").value) {
        $("symbol").value =
            CONFIG.symbol;
    }

    if (!$("fast").value) {
        $("fast").value =
            CONFIG.fast;
    }

    if (!$("slow").value) {
        $("slow").value =
            CONFIG.slow;
    }

    if (!$("signal").value) {
        $("signal").value =
            CONFIG.signal;
    }

    if (!$("ema").value) {
        $("ema").value =
            CONFIG.emaPeriod;
    }

    // RR is fixed to 3 in the strategy
    // unless we later add it to UI.

    updateDataSourceUI();
}

// ============================================================
// DATA SOURCE UI
// ============================================================

function updateDataSourceUI() {

    const source =
        $("source").value;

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
// FORMAT NUMBER
// ============================================================

function formatNumber(value, decimals = 2) {

    if (!Number.isFinite(Number(value))) {
        return "-";
    }

    return Number(value)
        .toLocaleString("en-IN", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
}

// ============================================================
// FORMAT PRICE
// ============================================================

function formatPrice(value) {

    return formatNumber(value, 2);
}

// ============================================================
// FORMAT DATE/TIME
// ============================================================

function formatDateTime(timestamp) {

    if (!timestamp) {
        return "-";
    }

    return new Date(
        Number(timestamp) * 1000
    ).toLocaleString();
}

// ============================================================
// CLEAR RESULTS
// ============================================================

function clearResults() {

    if ($("metrics")) {
        $("metrics").innerHTML = "";
    }

    if ($("trades")) {
        $("trades").innerHTML = "";
    }

    if ($("log")) {
        $("log").textContent = "";
    }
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
            data[data.length - 1];

        $("info").textContent =
            `${data.length.toLocaleString()} 5m candles loaded from CSV`;

        log(
            `Loaded ${data.length.toLocaleString()} candles`
        );

        log(
            `Data start: ${formatDateTime(first.time)}`
        );

        log(
            `Data end: ${formatDateTime(last.time)}`
        );

        setStatus("DATA READY");

    } catch (error) {

        setStatus("ERROR");

        log(
            `CSV ERROR: ${error.message}`
        );

        console.error(error);
    }
}

// ============================================================
// FETCH DELTA DATA
// ============================================================

async function fetchDeltaData() {

    try {

        setStatus("FETCHING");

        log("Starting Delta historical data request...");

        const symbol =
            $("symbol").value ||
            CONFIG.symbol;

        const startDate =
            new Date(
                $("start").value
            );

        const endDate =
            new Date(
                $("end").value
            );

        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime())
        ) {

            throw new Error(
                "Please select valid start and end dates."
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
                startDate.getTime() / 1000
            );

        const end =
            Math.floor(
                endDate.getTime() / 1000
            );

        log(
            `Symbol: ${symbol}`
        );

        log(
            `Start: ${formatDateTime(start)}`
        );

        log(
            `End: ${formatDateTime(end)}`
        );

        log(
            "Fetching 5-minute candles..."
        );

        data =
            await fetchBatches({
                symbol,
                start,
                end
            });

        if (!data.length) {

            throw new Error(
                "Delta returned no candle data."
            );
        }

        // Remove duplicates
        const unique =
            new Map();

        for (const candle of data) {

            unique.set(
                candle.time,
                candle
            );
        }

        data =
            [...unique.values()]
                .sort(
                    (a, b) =>
                        a.time - b.time
                );

        const first =
            data[0];

        const last =
            data[data.length - 1];

        $("info").textContent =
            `${data.length.toLocaleString()} 5m candles loaded from Delta`;

        log(
            `Successfully loaded ${data.length.toLocaleString()} candles`
        );

        log(
            `Actual data start: ${formatDateTime(first.time)}`
        );

        log(
            `Actual data end: ${formatDateTime(last.time)}`
        );

        setStatus("DATA READY");

    } catch (error) {

        setStatus("ERROR");

        log(
            `DELTA ERROR: ${error.message}`
        );

        console.error(error);
    }
}

// ============================================================
// BUILD SETTINGS
// ============================================================

function getSettings() {

    const start =
        Math.floor(
            new Date(
                $("start").value
            ).getTime() / 1000
        );

    const end =
        Math.floor(
            new Date(
                $("end").value
            ).getTime() / 1000
        );

    return {

        start,

        end,

        capital:
            Number(
                $("capital").value
            ),

        risk:
            Number(
                $("risk").value
            ),

        fast:
            Number(
                $("fast").value
            ),

        slow:
            Number(
                $("slow").value
            ),

        signal:
            Number(
                $("signal").value
            ),

        ema:
            Number(
                $("ema").value
            ),

            rr:
            Number(
                $("rr").value
            )
    };
}

// ============================================================
// VALIDATE SETTINGS
// ============================================================

function validateSettings(settings) {

    // ========================================================
    // DATE VALIDATION
    // ========================================================

    if (
        !Number.isFinite(settings.start) ||
        !Number.isFinite(settings.end)
    ) {

        throw new Error(
            "Invalid start or end date."
        );
    }

    if (
        settings.end <= settings.start
    ) {

        throw new Error(
            "End date must be after start date."
        );
    }


    // ========================================================
    // CAPITAL VALIDATION
    // ========================================================

    if (
        !Number.isFinite(settings.capital) ||
        settings.capital <= 0
    ) {

        throw new Error(
            "Initial capital must be greater than zero."
        );
    }


    // ========================================================
    // RISK VALIDATION
    // ========================================================

    if (
        !Number.isFinite(settings.risk) ||
        settings.risk <= 0
    ) {

        throw new Error(
            "Risk per trade must be greater than zero."
        );
    }


    // ========================================================
    // RISK / REWARD VALIDATION
    // ========================================================

    if (
        !Number.isFinite(settings.rr) ||
        settings.rr <= 0
    ) {

        throw new Error(
            "Risk/Reward must be greater than zero."
        );
    }


    // ========================================================
    // MACD FAST VALIDATION
    // ========================================================

    if (
        !Number.isInteger(settings.fast) ||
        settings.fast <= 0
    ) {

        throw new Error(
            "MACD Fast must be a positive integer."
        );
    }


    // ========================================================
    // MACD SLOW VALIDATION
    // ========================================================

    if (
        !Number.isInteger(settings.slow) ||
        settings.slow <= settings.fast
    ) {

        throw new Error(
            "MACD Slow must be greater than MACD Fast."
        );
    }


    // ========================================================
    // MACD SIGNAL VALIDATION
    // ========================================================

    if (
        !Number.isInteger(settings.signal) ||
        settings.signal <= 0
    ) {

        throw new Error(
            "MACD Signal must be a positive integer."
        );
    }


    // ========================================================
    // EMA VALIDATION
    // ========================================================

    if (
        !Number.isInteger(settings.ema) ||
        settings.ema <= 0
    ) {

        throw new Error(
            "EMA period must be a positive integer."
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
            result.w
        ],

        [
            "Losses",
            result.l
        ],

        [
            "Win Rate",
            `${formatNumber(result.winRate, 2)}%`
        ],

        [
            "Total R",
            `${formatNumber(result.totalR, 2)}R`
        ],

        [
            "P&L",
            `₹${formatNumber(result.pnl, 2)}`
        ],

        [
            "Profit Factor",
            Number.isFinite(result.pf)
                ? formatNumber(result.pf, 2)
                : "∞"
        ],

        [
            "Max DD",
            `${formatNumber(result.maxDD, 2)}%`
        ]
    ];

    metrics.innerHTML =
        items
            .map(
                ([label, value]) => `
                    <div class="metric">
                        <small>${label}</small>
                        <strong>${value}</strong>
                    </div>
                `
            )
            .join("");
}

// ============================================================
// RENDER DEBUG INFORMATION
// ============================================================

function renderDebug(debug) {

    log("--------------------------------");
    log("STRATEGY DEBUG");
    log("--------------------------------");

    log(
        `5M candles: ${debug.total5m.toLocaleString()}`
    );

    log(
        `5M MACD > Signal: ${debug.macd5Above.toLocaleString()}`
    );

    log(
        `15M MACD > Signal: ${debug.macd15Above.toLocaleString()}`
    );

    log(
        `Both MACD conditions: ${debug.bothMACDAbove.toLocaleString()}`
    );

    log(
        `Green candles: ${debug.green.toLocaleString()}`
    );

    log(
        `High > 9 EMA High: ${debug.highAboveEMA.toLocaleString()}`
    );

    log(
        `Low <= 9 EMA High: ${debug.lowTouchesEMA.toLocaleString()}`
    );

    log(
        `VALID SETUPS: ${debug.validSetups.toLocaleString()}`
    );

    log(
        `Breakout on Candle 1: ${debug.breakout1.toLocaleString()}`
    );

    log(
        `Breakout on Candle 2: ${debug.breakout2.toLocaleString()}`
    );

    log(
        `Cancelled setups: ${debug.cancelled.toLocaleString()}`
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

    if (!trades.length) {

        table.innerHTML = `
            <tr>
                <td colspan="9">
                    No trades found.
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
                            : "color: #ff7070;";

                    return `
                        <tr>

                            <td>
                                ${index + 1}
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
                                ${trade.result}
                            </td>

                            <td>
                                ${trade.r}R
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

        if (!data.length) {

            throw new Error(
                "No data loaded. Fetch Delta data or upload a CSV first."
            );
        }

        setStatus("BACKTESTING");

        log("");
        log("================================");
        log("STARTING BACKTEST");
        log("================================");

        const settings =
            getSettings();

        validateSettings(settings);

        log(
            `Initial capital: ₹${formatNumber(settings.capital)}`
        );

        log(
            `Risk per trade: ${settings.risk}%`
        );

        log(
            `MACD: ${settings.fast}/${settings.slow}/${settings.signal}`
        );

        log(
            `EMA High: ${settings.ema}`
        );

        log(
            `Risk/Reward: 1:${settings.rr}`
        );

        // ----------------------------------------------------
        // Run strategy
        // ----------------------------------------------------

        const result =
            backtest(
                data,
                settings
            );

        // ----------------------------------------------------
        // Calculate statistics
        // ----------------------------------------------------

        const statistics =
            stats(
                result.trades,
                settings.capital,
                settings.risk
            );

        // ----------------------------------------------------
        // Render
        // ----------------------------------------------------

        renderMetrics(
            statistics
        );

        renderTrades(
            result.trades
        );

        renderDebug(
            result.debug
        );

        // ----------------------------------------------------
        // Equity chart
        // ----------------------------------------------------

        charts(
            statistics.curve
        );

        // ----------------------------------------------------
        // Summary
        // ----------------------------------------------------

        log("");
        log("================================");
        log("BACKTEST COMPLETE");
        log("================================");

        log(
            `Trades: ${statistics.total}`
        );

        log(
            `Wins: ${statistics.w}`
        );

        log(
            `Losses: ${statistics.l}`
        );

        log(
            `Win Rate: ${formatNumber(
                statistics.winRate,
                2
            )}%`
        );

        log(
            `Total R: ${formatNumber(
                statistics.totalR,
                2
            )}R`
        );

        log(
            `P&L: ₹${formatNumber(
                statistics.pnl,
                2
            )}`
        );

        log(
            `Profit Factor: ${
                Number.isFinite(statistics.pf)
                    ? formatNumber(
                        statistics.pf,
                        2
                    )
                    : "∞"
            }`
        );

        log(
            `Maximum Drawdown: ${formatNumber(
                statistics.maxDD,
                2
            )}%`
        );

        setStatus("COMPLETE");

    } catch (error) {

        setStatus("ERROR");

        log("");
        log(
            `BACKTEST ERROR: ${error.message}`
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
            "Load 5-minute BTC candles.";
    }

    if ($("metrics")) {

        $("metrics").innerHTML =
            "";
    }

    if ($("trades")) {

        $("trades").innerHTML =
            "";
    }

    if ($("log")) {

        $("log").textContent =
            "";
    }

    if ($("file")) {

        $("file").value =
            "";
    }

    setDefaultDates();

    setStatus("READY");

    log(
        "Application reset."
    );
}

// ============================================================
// EVENT LISTENERS
// ============================================================

// Data source
$("source").addEventListener(
    "change",
    updateDataSourceUI
);

// CSV button
$("choose").addEventListener(
    "click",
    () => {

        $("file").click();
    }
);

// CSV file selected
$("file").addEventListener(
    "change",
    handleCSVFile
);

// Delta fetch
$("fetch").addEventListener(
    "click",
    fetchDeltaData
);

// Run backtest
$("run").addEventListener(
    "click",
    runBacktest
);

// Reset
$("reset").addEventListener(
    "click",
    resetApplication
);

// ============================================================
// START APPLICATION
// ============================================================

initializeUI();

log(
    "BTC Algo Backtester initialized."
);

log(
    "Strategy: 15M MACD > Signal AND 5M MACD > Signal"
);

log(
    "Setup: Green + High > 9 EMA High + Low <= 9 EMA High"
);

log(
    "Breakout window: Next 2 candles"
);

log(
    "Risk/Reward: 1:3"
);