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

const $ = (id) => document.getElementById(id);

// ============================================================
// LOG
// ============================================================

function log(message) {

    const logBox = $("log");

    if (!logBox) return;

    const time = new Date().toLocaleTimeString();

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
// DEFAULT DATE FORMAT
// ============================================================

function formatDateTimeLocal(date) {

    const year =
        date.getFullYear();

    const month =
        String(date.getMonth() + 1)
            .padStart(2, "0");

    const day =
        String(date.getDate())
            .padStart(2, "0");

    const hours =
        String(date.getHours())
            .padStart(2, "0");

    const minutes =
        String(date.getMinutes())
            .padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}`;
}

// ============================================================
// DEFAULT DATES
// ============================================================

function setDefaultDates() {

    const now = new Date();

    const start = new Date(
        now.getTime() -
        7 * 24 * 60 * 60 * 1000
    );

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
// UPDATE STRATEGY STATUS
// ============================================================

function updateStrategyStatus() {

    const buyToggle =
        $("enableBuy");

    const sellToggle =
        $("enableSell");

    const dailySLToggle =
        $("enableDailySLStop");

    const buyStatus =
        $("buyStatus");

    const sellStatus =
        $("sellStatus");

    const dailySLStatus =
        $("dailySLStatus");

    if (buyStatus) {

        buyStatus.textContent =
            buyToggle?.checked
                ? "ON"
                : "OFF";
    }

    if (sellStatus) {

        sellStatus.textContent =
            sellToggle?.checked
                ? "ON"
                : "OFF";
    }

    if (dailySLStatus) {

        dailySLStatus.textContent =
            dailySLToggle?.checked
                ? "ON"
                : "OFF";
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

    if ($("symbol") && !$("symbol").value) {

        $("symbol").value =
            CONFIG.symbol;
    }

    // ========================================================
    // MACD
    // ========================================================

    if ($("fast") && !$("fast").value) {

        $("fast").value =
            CONFIG.fast;
    }

    if ($("slow") && !$("slow").value) {

        $("slow").value =
            CONFIG.slow;
    }

    if ($("signal") && !$("signal").value) {

        $("signal").value =
            CONFIG.signal;
    }

    // ========================================================
    // EMA
    // ========================================================

    if ($("ema") && !$("ema").value) {

        $("ema").value =
            CONFIG.emaPeriod;
    }

    // ========================================================
    // BUY
    // ========================================================

    if ($("enableBuy")) {

        $("enableBuy").checked = true;
    }

    // ========================================================
    // SELL
    // ========================================================

    if ($("enableSell")) {

        $("enableSell").checked = true;
    }

    // ========================================================
    // CONSECUTIVE SL STOP
    // ========================================================

    if ($("enableDailySLStop")) {

        $("enableDailySLStop").checked = false;
    }

    if ($("maxConsecutiveSL")) {

        $("maxConsecutiveSL").value = 2;
    }

    // ========================================================
    // LEVERAGE
    // ========================================================

    if ($("leverage")) {

        $("leverage").value = "200";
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
// FORMAT TIMESTAMP
// ============================================================

function formatDateTime(timestamp) {

    if (
        timestamp === null ||
        timestamp === undefined ||
        timestamp === ""
    ) {

        return "-";
    }

    return new Date(
        Number(timestamp) * 1000
    ).toLocaleString();
}

// ============================================================
// CSV FILE
// ============================================================

async function handleCSVFile(event) {

    try {

        const file =
            event.target.files[0];

        if (!file) return;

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

        if ($("info")) {

            $("info").textContent =
                `${data.length.toLocaleString()} 5m candles loaded from CSV`;
        }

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

        log("");
        log("================================");
        log("FETCH DELTA DATA");
        log("================================");

        const symbol =
            $("symbol")?.value ||
            CONFIG.symbol;

        const startValue =
            $("start")?.value;

        const endValue =
            $("end")?.value;

        if (!startValue || !endValue) {

            throw new Error(
                "Please select Start and End dates."
            );
        }

        const startDate =
            new Date(startValue);

        const endDate =
            new Date(endValue);

        if (
            Number.isNaN(
                startDate.getTime()
            )
        ) {

            throw new Error(
                "Invalid start date."
            );
        }

        if (
            Number.isNaN(
                endDate.getTime()
            )
        ) {

            throw new Error(
                "Invalid end date."
            );
        }

        if (
            endDate <= startDate
        ) {

            throw new Error(
                "End date must be after Start date."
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
            "Fetching 5-minute candles from Delta..."
        );

        const fetched =
            await fetchBatches({
                symbol,
                start,
                end
            });

        if (
            !Array.isArray(fetched) ||
            !fetched.length
        ) {

            throw new Error(
                "Delta returned no candle data."
            );
        }

        // ====================================================
        // REMOVE DUPLICATES
        // ====================================================

        const unique =
            new Map();

        for (const candle of fetched) {

            if (
                candle &&
                Number.isFinite(
                    Number(candle.time)
                )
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
                "No valid candles remained after processing."
            );
        }

        const first =
            data[0];

        const last =
            data[data.length - 1];

        if ($("info")) {

            $("info").textContent =
                `${data.length.toLocaleString()} 5m candles loaded from Delta`;
        }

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

        console.error(
            "Delta fetch error:",
            error
        );
    }
}

// ============================================================
// GET SETTINGS
// ============================================================

function getSettings() {

    // ========================================================
    // DATES
    // ========================================================

    const startValue =
        $("start")?.value;

    const endValue =
        $("end")?.value;

    const startDate =
        startValue
            ? new Date(startValue)
            : null;

    const endDate =
        endValue
            ? new Date(endValue)
            : null;

    const start =
        startDate &&
        !Number.isNaN(
            startDate.getTime()
        )
            ? Math.floor(
                startDate.getTime() / 1000
            )
            : 0;

    const end =
        endDate &&
        !Number.isNaN(
            endDate.getTime()
        )
            ? Math.floor(
                endDate.getTime() / 1000
            )
            : 0;

    // ========================================================
    // BUY / SELL
    // ========================================================

    const enableBuy =
        $("enableBuy")
            ? $("enableBuy").checked
            : false;

    const enableSell =
        $("enableSell")
            ? $("enableSell").checked
            : false;

    // ========================================================
    // CONSECUTIVE SL STOP
    // ========================================================

    const enableConsecutiveSLStop =
        $("enableDailySLStop")
            ? $("enableDailySLStop").checked
            : false;

    let maxConsecutiveSL =
        $("maxConsecutiveSL")
            ? Number(
                $("maxConsecutiveSL").value
            )
            : 2;

    if (
        !Number.isFinite(maxConsecutiveSL) ||
        maxConsecutiveSL < 1
    ) {

        maxConsecutiveSL = 1;
    }

    maxConsecutiveSL =
        Math.floor(maxConsecutiveSL);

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
    // SETTINGS OBJECT
    // ========================================================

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

        enableBuy,
        enableSell,

        // IMPORTANT
        enableConsecutiveSLStop,
        enableDailySLStop:
            enableConsecutiveSLStop,

        maxConsecutiveSL
    };

    // ========================================================
    // DEBUG
    // ========================================================

    console.log(
        "========== GET SETTINGS =========="
    );

    console.log(
        "BUY:",
        enableBuy
    );

    console.log(
        "SELL:",
        enableSell
    );

    console.log(
        "Consecutive SL Stop:",
        enableConsecutiveSLStop
    );

    console.log(
        "Max Consecutive SL:",
        maxConsecutiveSL
    );

    console.log(
        "FINAL SETTINGS:",
        settings
    );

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
        settings.enableConsecutiveSLStop &&
        (
            !Number.isFinite(
                settings.maxConsecutiveSL
            ) ||
            settings.maxConsecutiveSL < 1
        )
    ) {

        throw new Error(
            "Max Consecutive SL must be at least 1."
        );
    }

    if (
        settings.start &&
        settings.end &&
        settings.end <= settings.start
    ) {

        throw new Error(
            "End date must be after Start date."
        );
    }

    if (
        settings.fast >= settings.slow
    ) {

        throw new Error(
            "MACD Fast must be smaller than MACD Slow."
        );
    }
}

// ============================================================
// RENDER METRICS
// ============================================================

function renderMetrics(result) {

    const metrics =
        $("metrics");

    if (!metrics) return;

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
            `${formatNumber(
                result.winRate,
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
            "P&L",
            `₹${formatNumber(
                result.pnl,
                2
            )}`
        ],

        [
            "Profit Factor",
            Number.isFinite(result.pf)
                ? formatNumber(
                    result.pf,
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
// RENDER DEBUG
// ============================================================

function renderDebug(debug = {}) {

    log("");
    log("--------------------------------");
    log("STRATEGY DEBUG");
    log("--------------------------------");

    log(
        `5M candles: ${
            debug.total5m?.toLocaleString() ?? 0
        }`
    );

    // ========================================================
    // BUY
    // ========================================================

    log("");
    log("BUY STRATEGY");
    log("--------------------------------");

    log(
        `5M MACD > Signal: ${
            debug.macd5Above?.toLocaleString() ?? 0
        }`
    );

    log(
        `15M MACD > Signal: ${
            debug.macd15Above?.toLocaleString() ?? 0
        }`
    );

    log(
        `Both BUY MACD conditions: ${
            debug.bothMACDAbove?.toLocaleString() ?? 0
        }`
    );

    log(
        `Green candles: ${
            debug.green?.toLocaleString() ?? 0
        }`
    );

    log(
        `High > EMA High: ${
            debug.highAboveEMA?.toLocaleString() ?? 0
        }`
    );

    log(
        `Low <= EMA High: ${
            debug.lowTouchesEMA?.toLocaleString() ?? 0
        }`
    );

    log(
        `Valid BUY setups: ${
            debug.validBuySetups?.toLocaleString() ?? 0
        }`
    );

    log(
        `BUY breakout Candle 1: ${
            debug.buyBreakout1?.toLocaleString() ?? 0
        }`
    );

    log(
        `BUY breakout Candle 2: ${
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
        `5M MACD < Signal: ${
            debug.macd5Below?.toLocaleString() ?? 0
        }`
    );

    log(
        `15M MACD < Signal: ${
            debug.macd15Below?.toLocaleString() ?? 0
        }`
    );

    log(
        `Both SELL MACD conditions: ${
            debug.bothMACDBelow?.toLocaleString() ?? 0
        }`
    );

    log(
        `Red candles: ${
            debug.red?.toLocaleString() ?? 0
        }`
    );

    log(
        `Low < EMA Low: ${
            debug.lowBelowEMA?.toLocaleString() ?? 0
        }`
    );

    log(
        `High >= EMA Low: ${
            debug.highTouchesEMA?.toLocaleString() ?? 0
        }`
    );

    log(
        `Valid SELL setups: ${
            debug.validSellSetups?.toLocaleString() ?? 0
        }`
    );

    log(
        `SELL breakdown Candle 1: ${
            debug.sellBreakdown1?.toLocaleString() ?? 0
        }`
    );

    log(
        `SELL breakdown Candle 2: ${
            debug.sellBreakdown2?.toLocaleString() ?? 0
        }`
    );

    // ========================================================
    // CONSECUTIVE SL
    // ========================================================

    log("");
    log("CONSECUTIVE SL CONTROL");
    log("--------------------------------");

    log(
        `Stop After Consecutive SL: ${
            debug.consecutiveSLStopEnabled
                ? "ON"
                : "OFF"
        }`
    );

    log(
        `Max Consecutive SL: ${
            debug.maxConsecutiveSL ?? "-"
        }`
    );

    log(
        `Trades blocked by SL stop: ${
            debug.tradesBlockedByConsecutiveSL?.toLocaleString() ?? 0
        }`
    );

    log(
        `SL stop events: ${
            debug.consecutiveSLStopEvents?.toLocaleString() ?? 0
        }`
    );

    // ========================================================
    // GENERAL
    // ========================================================

    log("");
    log("GENERAL");
    log("--------------------------------");

    log(
        `Cancelled setups: ${
            debug.cancelled?.toLocaleString() ?? 0
        }`
    );

    log("--------------------------------");
}

// ============================================================
// RENDER TRADES
// ============================================================

function renderTrades(trades) {

    const table =
        $("trades");

    if (!table) return;

    if (
        !trades ||
        !trades.length
    ) {

        table.innerHTML = `
            <tr>
                <td colspan="10">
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
                            ? "color:#65e6a2;"
                            : "color:#ff7070;";

                    const sideClass =
                        trade.side === "BUY"
                            ? "color:#65e6a2;font-weight:bold;"
                            : "color:#ff7070;font-weight:bold;";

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
            !Array.isArray(data) ||
            !data.length
        ) {

            throw new Error(
                "No data loaded. Fetch Delta data or upload a CSV first."
            );
        }

        setStatus("BACKTESTING");

        log("");
        log("================================");
        log("STARTING BACKTEST");
        log("================================");

        // ====================================================
        // IMPORTANT:
        // READ ALL INPUTS AGAIN HERE.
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
            `Initial capital: ₹${formatNumber(
                settings.capital
            )}`
        );

        log(
            `Risk per trade: ${settings.risk}%`
        );

        log(
            `Leverage: ${settings.leverage}×`
        );

        log(
            `Risk/Reward: 1:${settings.rr}`
        );

        log(
            `MACD: ${settings.fast}/${settings.slow}/${settings.signal}`
        );

        log(
            `EMA Period: ${settings.ema}`
        );

        log(
            `BUY Strategy: ${
                settings.enableBuy
                    ? "ON"
                    : "OFF"
            }`
        );

        log(
            `SELL Strategy: ${
                settings.enableSell
                    ? "ON"
                    : "OFF"
            }`
        );

        // ====================================================
        // CONSECUTIVE SL LOG
        // ====================================================

        log(
            `Stop After Consecutive SL: ${
                settings.enableConsecutiveSLStop
                    ? "ON"
                    : "OFF"
            }`
        );

        log(
            `Max Consecutive SL: ${
                settings.maxConsecutiveSL
            }`
        );

        log(
            `Backtest Start: ${formatDateTime(
                settings.start
            )}`
        );

        log(
            `Backtest End: ${formatDateTime(
                settings.end
            )}`
        );

        log(
            `Loaded candles: ${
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

        if (
            !result ||
            !Array.isArray(
                result.trades
            )
        ) {

            throw new Error(
                "Backtester did not return valid trade data."
            );
        }

        log(
            `Strategy generated ${
                result.trades.length
            } completed trades.`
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

        // ====================================================
        // CHARTS
        // ====================================================

        charts(
            statistics.curve
        );

        // ====================================================
        // SUMMARY
        // ====================================================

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
                Number.isFinite(
                    statistics.pf
                )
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

        log(
            `Position leverage: ${settings.leverage}×`
        );

        log(
            "Risk calculation uses configured Risk / Trade %."
        );

        if (
            settings.enableConsecutiveSLStop
        ) {

            log(
                `Consecutive SL protection ACTIVE: stop after ${settings.maxConsecutiveSL} consecutive SL(s).`
            );
        } else {

            log(
                "Consecutive SL protection is OFF."
            );
        }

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
// RESET APPLICATION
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

    // ========================================================
    // BUY
    // ========================================================

    if ($("enableBuy")) {

        $("enableBuy").checked = true;
    }

    // ========================================================
    // SELL
    // ========================================================

    if ($("enableSell")) {

        $("enableSell").checked = true;
    }

    // ========================================================
    // CONSECUTIVE SL
    // ========================================================

    if ($("enableDailySLStop")) {

        $("enableDailySLStop").checked = false;
    }

    if ($("maxConsecutiveSL")) {

        $("maxConsecutiveSL").value = 2;
    }

    // ========================================================
    // LEVERAGE
    // ========================================================

    if ($("leverage")) {

        $("leverage").value = "200";
    }

    // ========================================================
    // OTHER DEFAULTS
    // ========================================================

    if ($("capital")) {

        $("capital").value = 2000;
    }

    if ($("risk")) {

        $("risk").value = 1;
    }

    if ($("rr")) {

        $("rr").value = 3;
    }

    if ($("fast")) {

        $("fast").value = 12;
    }

    if ($("slow")) {

        $("slow").value = 26;
    }

    if ($("signal")) {

        $("signal").value = 9;
    }

    if ($("ema")) {

        $("ema").value = 9;
    }

    setDefaultDates();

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
        "Consecutive SL Stop: OFF"
    );

    log(
        "Max Consecutive SL: 2"
    );

    log(
        "Leverage: 200×"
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

            $("file")?.click();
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

            updateStrategyStatus();

            log(
                `BUY Strategy: ${
                    $("enableBuy").checked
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

            updateStrategyStatus();

            log(
                `SELL Strategy: ${
                    $("enableSell").checked
                        ? "ON"
                        : "OFF"
                }`
            );
        }
    );
}

// ============================================================
// CONSECUTIVE SL TOGGLE
// ============================================================

if ($("enableDailySLStop")) {

    $("enableDailySLStop").addEventListener(
        "change",
        () => {

            updateStrategyStatus();

            log(
                `Stop After Consecutive SL: ${
                    $("enableDailySLStop").checked
                        ? "ON"
                        : "OFF"
                }`
            );

            log(
                `Max Consecutive SL: ${
                    $("maxConsecutiveSL")?.value || 2
                }`
            );
        }
    );
}

// ============================================================
// MAX CONSECUTIVE SL INPUT
// ============================================================

if ($("maxConsecutiveSL")) {

    $("maxConsecutiveSL").addEventListener(
        "input",
        () => {

            let value =
                Number(
                    $("maxConsecutiveSL").value
                );

            if (
                !Number.isFinite(value) ||
                value < 1
            ) {

                value = 1;
            }

            value =
                Math.floor(value);

            $("maxConsecutiveSL").value =
                value;

            log(
                `Max Consecutive SL changed to: ${value}`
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
    "Strategy controls: BUY ON/OFF + SELL ON/OFF"
);

log(
    "Consecutive SL protection control enabled."
);

log(
    "Leverage control enabled."
);

log(
    "Strategy: BUY + SELL"
);

log(
    "BUY: 15M MACD > Signal AND 5M MACD > Signal"
);

log(
    "BUY Setup: Green + High > EMA High + Low <= EMA High"
);

log(
    "BUY Entry: Setup High Break within next 2 candles"
);

log(
    "BUY SL: Setup Low"
);

log(
    "SELL: 15M MACD < Signal AND 5M MACD < Signal"
);

log(
    "SELL Setup: Red + Low < EMA Low + High >= EMA Low"
);

log(
    "SELL Entry: Setup Low Break within next 2 candles"
);

log(
    "SELL SL: Setup High"
);

log(
    "Risk/Reward: Configurable"
);

log(
    "Risk/Trade: Configurable percentage of capital"
);

log(
    "No new trade while another trade is active."
);