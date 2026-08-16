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
    // HTML ID = enableBuy
    // ========================================================

    if ($("enableBuy")) {

        $("enableBuy").checked = true;
    }

    // ========================================================
    // SELL STRATEGY DEFAULT
    // HTML ID = enableSell
    // ========================================================

    if ($("enableSell")) {

        $("enableSell").checked = true;
    }

    // ========================================================
    // ADX DEFAULT
    // ========================================================

    if ($("enableADX")) {

        $("enableADX").checked = true;
    }
    
    if ($("adxStatus")) {
    
        $("adxStatus").textContent = "ON";
    }

    // ========================================================
    // LEVERAGE DEFAULT
    // ========================================================

    if ($("leverage") && !$("leverage").value) {

        $("leverage").value = "200";
    }

    // ========================================================
    // UPDATE UI
    // ========================================================

    updateDataSourceUI();

    updateStrategyUI();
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
// STRATEGY UI
// ============================================================

function updateStrategyUI() {

    const buyEnabled =
        $("buyStrategy")
            ? $("buyStrategy").checked
            : true;

    const sellEnabled =
        $("sellStrategy")
            ? $("sellStrategy").checked
            : true;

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

        log(
            "Starting Delta historical data request..."
        );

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
            Number.isNaN(
                startDate.getTime()
            ) ||
            Number.isNaN(
                endDate.getTime()
            )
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

        // ====================================================
        // REMOVE DUPLICATES
        // ====================================================

        const unique =
            new Map();

        for (
            const candle of data
        ) {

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

    const startElement = $("start");
    const endElement = $("end");

    const start =
        startElement
            ? Math.floor(
                new Date(
                    startElement.value
                ).getTime() / 1000
            )
            : 0;

    const end =
        endElement
            ? Math.floor(
                new Date(
                    endElement.value
                ).getTime() / 1000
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
    // ADX FILTER
    // ========================================================

    const adxElement =
        $("enableADX");

    const adxPeriodElement =
        $("adxPeriod");

    const adxThresholdElement =
        $("adxThreshold");


    const enableADX =
        adxElement
            ? adxElement.checked === true
            : false;


    const adxPeriod =
        adxPeriodElement
            ? Number(
                adxPeriodElement.value
            )
            : 14;


    const adxThreshold =
        adxThresholdElement
            ? Number(
                adxThresholdElement.value
            )
            : 20;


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
            : 20;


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

        enableSell,

        // ====================================================
        // ADX
        // ====================================================

        enableADX,

        adxPeriod,

        adxThreshold
    };


    // ========================================================
    // DEBUG
    // ========================================================

    console.log(
        "========== GET SETTINGS =========="
    );


    // ========================================================
    // BUY / SELL
    // ========================================================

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


    // ========================================================
    // ADX
    // ========================================================

    console.log(
        "ADX checkbox:",
        adxElement
    );

    console.log(
        "ADX Filter:",
        enableADX
            ? "ON"
            : "OFF"
    );

    console.log(
        "ADX Period:",
        adxPeriod
    );

    console.log(
        "ADX Minimum:",
        adxThreshold
    );


    // ========================================================
    // FINAL SETTINGS
    // ========================================================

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

    console.log(
        "enableADX:",
        settings.enableADX,
        typeof settings.enableADX
    );

    console.log(
        "adxPeriod:",
        settings.adxPeriod
    );

    console.log(
        "adxThreshold:",
        settings.adxThreshold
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


    // ========================================================
    // MACD FAST
    // ========================================================

    if (
        !Number.isFinite(
            settings.fast
        ) ||
        settings.fast <= 0
    ) {

        throw new Error(
            "MACD Fast must be greater than 0."
        );
    }


    // ========================================================
    // MACD SLOW
    // ========================================================

    if (
        !Number.isFinite(
            settings.slow
        ) ||
        settings.slow <= 0
    ) {

        throw new Error(
            "MACD Slow must be greater than 0."
        );
    }


    // ========================================================
    // MACD SIGNAL
    // ========================================================

    if (
        !Number.isFinite(
            settings.signal
        ) ||
        settings.signal <= 0
    ) {

        throw new Error(
            "MACD Signal must be greater than 0."
        );
    }


    // ========================================================
    // MACD PERIOD LOGIC
    // ========================================================

    if (
        settings.fast >=
        settings.slow
    ) {

        throw new Error(
            "MACD Fast must be smaller than MACD Slow."
        );
    }


    // ========================================================
    // EMA
    // ========================================================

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


    // ========================================================
    // ADX
    // ========================================================
    //
    // ADX is optional.
    //
    // If ADX is OFF:
    //
    //     ADX settings are not required for strategy logic.
    //
    // If ADX is ON:
    //
    //     Period and threshold must be valid.
    //
    // ========================================================

    if (
        settings.enableADX === true
    ) {

        // ----------------------------------------------------
        // ADX PERIOD
        // ----------------------------------------------------

        if (
            !Number.isFinite(
                settings.adxPeriod
            ) ||
            settings.adxPeriod <= 0
        ) {

            throw new Error(
                "ADX Period must be greater than 0."
            );
        }


        // ----------------------------------------------------
        // ADX THRESHOLD
        // ----------------------------------------------------

        if (
            !Number.isFinite(
                settings.adxThreshold
            ) ||
            settings.adxThreshold < 0
        ) {

            throw new Error(
                "ADX Minimum must be 0 or greater."
            );
        }


        // ----------------------------------------------------
        // ADX THRESHOLD MAX
        // ----------------------------------------------------

        if (
            settings.adxThreshold > 100
        ) {

            throw new Error(
                "ADX Minimum cannot be greater than 100."
            );
        }

    }


    // ========================================================
    // FINAL DEBUG
    // ========================================================

    console.log(
        "========== SETTINGS VALID =========="
    );

    console.log(
        "BUY:",
        settings.enableBuy
            ? "ON"
            : "OFF"
    );

    console.log(
        "SELL:",
        settings.enableSell
            ? "ON"
            : "OFF"
    );

    console.log(
        "ADX:",
        settings.enableADX
            ? "ON"
            : "OFF"
    );

    if (
        settings.enableADX === true
    ) {

        console.log(
            "ADX Period:",
            settings.adxPeriod
        );

        console.log(
            "ADX Threshold:",
            settings.adxThreshold
        );
    }
}

// ============================================================
// RENDER METRICS
// ============================================================

function renderMetrics(
    result
) {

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

function renderDebug(
    debug
) {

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
    // ADX
    // ========================================================

    log("");
    log("ADX FILTER");
    log("--------------------------------");

    log(
        `ADX Filter: ${
            debug.adxEnabled
                ? "ON"
                : "OFF"
        }`
    );

    if (
        debug.adxEnabled
    ) {

        log(
            `ADX Period: ${
                debug.adxPeriod ?? 14
            }`
        );

        log(
            `ADX Threshold: ${
                debug.adxThreshold ?? 20
            }`
        );

        log(
            `ADX >= Threshold: ${
                debug.adxAboveThreshold?.toLocaleString() ?? 0
            }`
        );

        log(
            `ADX < Threshold: ${
                debug.adxBelowThreshold?.toLocaleString() ?? 0
            }`
        );

        log(
            `ADX Rejected: ${
                debug.adxRejected?.toLocaleString() ?? 0
            }`
        );

    } else {

        log(
            "ADX filter is disabled."
        );
    }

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

    // ========================================================
    // BUY ADX
    // ========================================================

    log(
        `BUY setups passing ADX: ${
            debug.adxValidBuySetups?.toLocaleString() ?? 0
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

    // ========================================================
    // SELL ADX
    // ========================================================

    log(
        `SELL setups passing ADX: ${
            debug.adxValidSellSetups?.toLocaleString() ?? 0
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

function renderTrades(
    trades
) {

    const table =
        $("trades");

    if (!table) {
        return;
    }

    // ========================================================
    // NO TRADES
    // ========================================================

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

    // ========================================================
    // TRADES
    // ========================================================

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

                            <!-- # -->

                            <td>
                                ${index + 1}
                            </td>

                            <!-- SIDE -->

                            <td style="${sideClass}">
                                ${trade.side || "-"}
                            </td>

                            <!-- SETUP TIME -->

                            <td>
                                ${formatDateTime(
                                    trade.setupTime
                                )}
                            </td>

                            <!-- ENTRY TIME -->

                            <td>
                                ${formatDateTime(
                                    trade.entryTime
                                )}
                            </td>

                            <!-- ENTRY -->

                            <td>
                                ${formatPrice(
                                    trade.entry
                                )}
                            </td>

                            <!-- SL -->

                            <td>
                                ${formatPrice(
                                    trade.sl
                                )}
                            </td>

                            <!-- TP -->

                            <td>
                                ${formatPrice(
                                    trade.tp
                                )}
                            </td>

                            <!-- EXIT -->

                            <td>
                                ${formatPrice(
                                    trade.exitPrice
                                )}
                            </td>

                            <!-- RESULT -->

                            <td style="${resultClass}">
                                ${trade.result || "-"}
                            </td>

                            <!-- R -->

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
        // GET SETTINGS
        // ====================================================

        const settings =
            getSettings();

        // ====================================================
        // DEBUG SETTINGS
        // ====================================================

        console.log(
            "========== BACKTEST SETTINGS =========="
        );

        console.log(
            "BUY:",
            settings.enableBuy
        );

        console.log(
            "SELL:",
            settings.enableSell
        );

        console.log(
            "ADX Enabled:",
            settings.enableADX
        );

        console.log(
            "ADX Period:",
            settings.adxPeriod
        );

        console.log(
            "ADX Threshold:",
            settings.adxThreshold
        );

        console.log(
            "========================================"
        );

        // ====================================================
        // VALIDATE SETTINGS
        // ====================================================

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
        // LOG ADX
        // ====================================================

        log(
            `ADX Filter: ${
                settings.enableADX
                    ? "ON"
                    : "OFF"
            }`
        );

        if (
            settings.enableADX
        ) {

            log(
                `ADX Period: ${settings.adxPeriod}`
            );

            log(
                `ADX Minimum: ${settings.adxThreshold}`
            );

            log(
                `BUY condition: ADX >= ${settings.adxThreshold}`
            );

            log(
                `SELL condition: ADX >= ${settings.adxThreshold}`
            );

        } else {

            log(
                "ADX Filter is disabled."
            );
        }

        // ====================================================
        // LOG STRATEGIES
        // ====================================================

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
        // INDICATOR WARM-UP
        // ====================================================

        log(
            `Indicator warm-up data available: ${
                data.length.toLocaleString()
            } candles`
        );

        // ====================================================
        // RUN BACKTEST
        // ====================================================

        const result =
            backtest(
                data,
                settings
            );

        // ====================================================
        // TRADE COUNT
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
            result.debug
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

        // ====================================================
        // LEVERAGE NOTE
        // ====================================================

        log(
            `Position leverage setting: ${settings.leverage}×`
        );

        log(
            "Risk calculation remains based on the configured Risk / Trade %."
        );

        // ====================================================
        // ADX SUMMARY
        // ====================================================

        if (
            result.debug
        ) {

            log("");
            log("ADX DEBUG");
            log("--------------------------------");

            log(
                `ADX enabled: ${
                    result.debug.adxEnabled
                        ? "YES"
                        : "NO"
                }`
            );

            log(
                `ADX >= threshold: ${
                    result.debug.adxAboveThreshold?.toLocaleString() ?? 0
                }`
            );

            log(
                `ADX rejected: ${
                    result.debug.adxRejected?.toLocaleString() ?? 0
                }`
            );

            log(
                `ADX valid BUY setups: ${
                    result.debug.adxValidBuySetups?.toLocaleString() ?? 0
                }`
            );

            log(
                `ADX valid SELL setups: ${
                    result.debug.adxValidSellSetups?.toLocaleString() ?? 0
                }`
            );
        }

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

    if ($("buyStrategy")) {

        $("buyStrategy").checked =
            true;
    }

    // ========================================================
    // RESET SELL
    // ========================================================

    if ($("sellStrategy")) {

        $("sellStrategy").checked =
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

            $("file").click();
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

if ($("buyStrategy")) {

    $("buyStrategy").addEventListener(
        "change",
        () => {

            log(
                `BUY Strategy: ${
                    $("buyStrategy").checked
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

if ($("sellStrategy")) {

    $("sellStrategy").addEventListener(
        "change",
        () => {

            log(
                `SELL Strategy: ${
                    $("sellStrategy").checked
                        ? "ON"
                        : "OFF"
                }`
            );
        }
    );
}

// ============================================================
// ADX TOGGLE
// ============================================================

if ($("enableADX")) {

    $("enableADX").addEventListener(
        "change",
        () => {

            const enabled =
                $("enableADX").checked;

            if ($("adxStatus")) {

                $("adxStatus").textContent =
                    enabled
                        ? "ON"
                        : "OFF";
            }

            log(
                `ADX Filter: ${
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