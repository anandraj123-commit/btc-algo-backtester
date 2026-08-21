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

    const now = new Date();

    const start = new Date(
        now.getTime() -
        7 * 24 * 60 * 60 * 1000
    );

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

    // ========================================================
    // DEFAULT DATES
    // ========================================================

    setDefaultDates();

    // ========================================================
    // SYMBOL
    // ========================================================

    if ($("symbol") && !$("symbol").value) {

        $("symbol").value =
            CONFIG.symbol;
    }

    // ========================================================
    // MACD FAST
    // ========================================================

    if ($("fast") && !$("fast").value) {

        $("fast").value =
            CONFIG.fast;
    }

    // ========================================================
    // MACD SLOW
    // ========================================================

    if ($("slow") && !$("slow").value) {

        $("slow").value =
            CONFIG.slow;
    }

    // ========================================================
    // MACD SIGNAL
    // ========================================================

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
    // BUY STRATEGY DEFAULT
    // ========================================================

    if ($("enableBuy")) {

        $("enableBuy").checked =
            true;
    }

    // ========================================================
    // SELL STRATEGY DEFAULT
    // ========================================================

    if ($("enableSell")) {

        $("enableSell").checked =
            true;
    }

    // ========================================================
    // LEVERAGE DEFAULT
    // ========================================================

    if ($("leverage") && !$("leverage").value) {

        $("leverage").value =
            "200";
    }

    updateDataSourceUI();

    updateStrategyUI();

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

    if (buyToggle && buyStatus) {

        buyStatus.textContent =
            buyToggle.checked
                ? "ON"
                : "OFF";
    }

    if (sellToggle && sellStatus) {

        sellStatus.textContent =
            sellToggle.checked
                ? "ON"
                : "OFF";
    }
}

// ============================================================
// STRATEGY UI / LOG
// ============================================================

function updateStrategyUI() {

    const buyEnabled =
        $("enableBuy")
            ? $("enableBuy").checked
            : true;

    const sellEnabled =
        $("enableSell")
            ? $("enableSell").checked
            : true;

    updateStrategyStatus();

    log(
        `BUY Strategy: ${
            buyEnabled
                ? "ON"
                : "OFF"
        }`
    );

    log(
        `SELL Strategy: ${
            sellEnabled
                ? "ON"
                : "OFF"
        }`
    );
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

        if (!file) {
            return;
        }

        setStatus(
            "LOADING CSV"
        );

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

        setStatus(
            "DATA READY"
        );

    } catch (error) {

        setStatus(
            "ERROR"
        );

        log(
            `CSV ERROR: ${error.message}`
        );

        console.error(
            error
        );
    }
}

// ============================================================
// FETCH DELTA DATA
// ============================================================

async function fetchDeltaData() {

    try {

        setStatus(
            "FETCHING"
        );

        log("");
        log("================================");
        log("DELTA DATA FETCH");
        log("================================");

        log(
            "Starting Delta historical data request..."
        );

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
            new Date(startValue);

        const endDate =
            new Date(endValue);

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
            `Start timestamp: ${start}`
        );

        log(
            `End timestamp: ${end}`
        );

        log(
            `Start: ${formatDateTime(start)}`
        );

        log(
            `End: ${formatDateTime(end)}`
        );

        log(
            "Calling fetchBatches()..."
        );

        // ====================================================
        // FETCH DATA
        // ====================================================

        const fetchedData =
            await fetchBatches({
                symbol,
                start,
                end
            });

        // ====================================================
        // CHECK RESPONSE
        // ====================================================

        if (
            !Array.isArray(
                fetchedData
            )
        ) {

            throw new Error(
                "Delta fetch did not return an array of candles."
            );
        }

        log(
            `Raw Delta candles received: ${
                fetchedData.length.toLocaleString()
            }`
        );

        if (!fetchedData.length) {

            throw new Error(
                "Delta returned no candle data."
            );
        }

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
                    candle.time,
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

        // ====================================================
        // FINAL DATA CHECK
        // ====================================================

        if (!data.length) {

            throw new Error(
                "Delta data was received, but no valid candles were found."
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
            `Successfully loaded ${
                data.length.toLocaleString()
            } unique candles`
        );

        log(
            `Actual data start: ${formatDateTime(first.time)}`
        );

        log(
            `Actual data end: ${formatDateTime(last.time)}`
        );

        log(
            "Delta data fetch completed successfully."
        );

        setStatus(
            "DATA READY"
        );

    } catch (error) {

        setStatus(
            "ERROR"
        );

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

    // ========================================================
    // DATE RANGE
    // ========================================================

    const startElement =
        $("start");

    const endElement =
        $("end");

    const start =
        startElement
            ? Math.floor(
                new Date(
                    startElement.value
                ).getTime() /
                1000
            )
            : 0;

    const end =
        endElement
            ? Math.floor(
                new Date(
                    endElement.value
                ).getTime() /
                1000
            )
            : 0;

    // ========================================================
    // BUY / SELL STRATEGY
    // ========================================================

    const buyElement =
        $("enableBuy");

    const sellElement =
        $("enableSell");

    const enableBuy =
        buyElement
            ? buyElement.checked === true
            : false;

    const enableSell =
        sellElement
            ? sellElement.checked === true
            : false;

    // ========================================================
    // CAPITAL
    // ========================================================

    const capitalElement =
        $("capital");

    const capital =
        capitalElement
            ? Number(
                capitalElement.value
            )
            : 0;

    // ========================================================
    // RISK
    // ========================================================

    const riskElement =
        $("risk");

    const risk =
        riskElement
            ? Number(
                riskElement.value
            )
            : 0;

    // ========================================================
    // LEVERAGE
    // ========================================================

    const leverageElement =
        $("leverage");

    const leverage =
        leverageElement
            ? Number(
                leverageElement.value
            )
            : 1;

    // ========================================================
    // RISK / REWARD
    // ========================================================

    const rrElement =
        $("rr");

    const rr =
        rrElement
            ? Number(
                rrElement.value
            )
            : 0;

    // ========================================================
    // MACD
    // ========================================================

    const fastElement =
        $("fast");

    const slowElement =
        $("slow");

    const signalElement =
        $("signal");

    const fast =
        fastElement
            ? Number(
                fastElement.value
            )
            : 12;

    const slow =
        slowElement
            ? Number(
                slowElement.value
            )
            : 26;

    const signal =
        signalElement
            ? Number(
                signalElement.value
            )
            : 9;

    // ========================================================
    // EMA
    // ========================================================

    const emaElement =
        $("ema");

    const ema =
        emaElement
            ? Number(
                emaElement.value
            )
            : 9;

    // ========================================================
    // FINAL SETTINGS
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

        enableSell
    };

    // ========================================================
    // DEBUG
    // ========================================================

    console.log(
        "========== GET SETTINGS =========="
    );

    console.log(
        "BUY checkbox:",
        buyElement
    );

    console.log(
        "SELL checkbox:",
        sellElement
    );

    console.log(
        "BUY Strategy:",
        enableBuy
            ? "ON"
            : "OFF"
    );

    console.log(
        "SELL Strategy:",
        enableSell
            ? "ON"
            : "OFF"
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

    console.log(
        "========== VALIDATING SETTINGS =========="
    );

    console.log(
        "enableBuy:",
        settings.enableBuy,
        typeof settings.enableBuy
    );

    console.log(
        "enableSell:",
        settings.enableSell,
        typeof settings.enableSell
    );

    // ========================================================
    // AT LEAST ONE STRATEGY MUST BE ENABLED
    // ========================================================

    if (
        settings.enableBuy !== true &&
        settings.enableSell !== true
    ) {

        throw new Error(
            "Please enable at least BUY or SELL strategy."
        );
    }

    // ========================================================
    // CAPITAL
    // ========================================================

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

    // ========================================================
    // RISK
    // ========================================================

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

    // ========================================================
    // RR
    // ========================================================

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

    // ========================================================
    // LEVERAGE
    // ========================================================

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
            Number.isFinite(
                result.pf
            )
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

function renderDebug(debug) {

    log("");
    log("--------------------------------");
    log("STRATEGY DEBUG");
    log("--------------------------------");

    // ========================================================
    // GENERAL
    // ========================================================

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

    if (!table) {
        return;
    }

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
                            ? "color: #65e6a2;"
                            : "color: #ff7070;";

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
                "No data loaded. Fetch Delta data or upload a CSV first."
            );
        }

        setStatus(
            "BACKTESTING"
        );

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
        // LOG CAPITAL
        // ====================================================

        log(
            `Initial capital: ₹${formatNumber(
                settings.capital
            )}`
        );

        // ====================================================
        // LOG RISK
        // ====================================================

        log(
            `Risk per trade: ${settings.risk}%`
        );

        // ====================================================
        // LOG LEVERAGE
        // ====================================================

        log(
            `Leverage: ${settings.leverage}×`
        );

        // ====================================================
        // LOG RR
        // ====================================================

        log(
            `Risk/Reward: 1:${settings.rr}`
        );

        // ====================================================
        // LOG MACD
        // ====================================================

        log(
            `MACD: ${settings.fast}/${settings.slow}/${settings.signal}`
        );

        // ====================================================
        // LOG EMA
        // ====================================================

        log(
            `EMA Period: ${settings.ema}`
        );

        // ====================================================
        // LOG STRATEGIES
        // ====================================================

        log("");
        log("--------------------------------");
        log("SELECTED STRATEGIES");
        log("--------------------------------");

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
        // LOG DATE
        // ====================================================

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

        // ====================================================
        // WARMUP
        // ====================================================

        log(
            `Indicator warm-up data available: ${
                data.length.toLocaleString()
            } candles`
        );

        // ====================================================
        // RUN STRATEGY
        // ====================================================

        const result =
            backtest(
                data,
                settings
            );

        // ====================================================
        // CHECK RESULT
        // ====================================================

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
                "Backtester result does not contain trades array."
            );
        }

        // ====================================================
        // LOG TRADE COUNT
        // ====================================================

        log(
            `Strategy generated ${
                result.trades.length
            } completed trades.`
        );

        // ====================================================
        // CALCULATE STATISTICS
        // ====================================================

        const statistics =
            stats(
                result.trades,
                settings.capital,
                settings.risk
            );

        // ====================================================
        // RENDER METRICS
        // ====================================================

        renderMetrics(
            statistics
        );

        // ====================================================
        // RENDER TRADES
        // ====================================================

        renderTrades(
            result.trades
        );

        // ====================================================
        // RENDER DEBUG
        // ====================================================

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
            `Position leverage setting: ${settings.leverage}×`
        );

        log(
            "Risk calculation remains based on the configured Risk / Trade %."
        );

        setStatus(
            "COMPLETE"
        );

    } catch (error) {

        setStatus(
            "ERROR"
        );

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
            "Select a date range and load BTCUSD 5-minute candles.";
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

    // ========================================================
    // RESET BUY
    // ========================================================

    if ($("enableBuy")) {

        $("enableBuy").checked =
            true;
    }

    // ========================================================
    // RESET SELL
    // ========================================================

    if ($("enableSell")) {

        $("enableSell").checked =
            true;
    }

    // ========================================================
    // RESET LEVERAGE
    // ========================================================

    if ($("leverage")) {

        $("leverage").value =
            "200";
    }

    // ========================================================
    // RESET DATES
    // ========================================================

    setDefaultDates();

    updateStrategyStatus();

    setStatus(
        "READY"
    );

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
// CSV FILE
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
// RUN BACKTEST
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
// BUY STRATEGY TOGGLE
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
// SELL STRATEGY TOGGLE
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
// LEVERAGE CHANGE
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
// START APPLICATION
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