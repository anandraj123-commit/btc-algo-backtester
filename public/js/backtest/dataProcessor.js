// ============================================================
// DATA PROCESSOR
// ============================================================
//
// PURPOSE
//
// 1. Normalize historical candle data
// 2. Parse CSV data
// 3. Convert milliseconds → seconds
// 4. Remove invalid candles
// 5. Remove duplicate timestamps
// 6. Sort candles chronologically
// 7. Build complete 15-minute candles from 5-minute candles
//
// IMPORTANT
//
// 15M candle:
//
// 00 + 05 + 10
// 15 + 20 + 25
// 30 + 35 + 40
// 45 + 50 + 55
//
// A 15M candle is created ONLY when all 3 required 5M
// candles exist.
//
// ============================================================


// ============================================================
// 1. NORMALIZE CANDLE DATA
// ============================================================

export function norm(data) {

    if (!Array.isArray(data)) {
        return [];
    }


    const normalized = [];


    for (const item of data) {

        if (!item) {
            continue;
        }


        let time =
            Number(
                item.time ??
                item.timestamp ??
                item.datetime ??
                item.date
            );


        // -----------------------------------------------------
        // If timestamp is a date string
        // -----------------------------------------------------

        if (!Number.isFinite(time)) {

            const parsed =
                Date.parse(
                    item.time ??
                    item.timestamp ??
                    item.datetime ??
                    item.date
                );


            if (Number.isFinite(parsed)) {

                time = parsed;
            }
        }


        // -----------------------------------------------------
        // Convert milliseconds → seconds
        // -----------------------------------------------------

        if (Number.isFinite(time) && time > 1e12) {

            time =
                Math.floor(
                    time / 1000
                );
        }


        const open =
            Number(item.open);

        const high =
            Number(item.high);

        const low =
            Number(item.low);

        const close =
            Number(item.close);

        const volume =
            Number(
                item.volume ??
                item.vol ??
                0
            );


        // -----------------------------------------------------
        // Validate OHLC
        // -----------------------------------------------------

        if (
            !Number.isFinite(time) ||
            !Number.isFinite(open) ||
            !Number.isFinite(high) ||
            !Number.isFinite(low) ||
            !Number.isFinite(close)
        ) {

            continue;
        }


        // -----------------------------------------------------
        // Validate candle structure
        // -----------------------------------------------------

        if (high < low) {
            continue;
        }


        if (open > high || open < low) {
            continue;
        }


        if (close > high || close < low) {
            continue;
        }


        normalized.push({

            time,

            open,

            high,

            low,

            close,

            volume:
                Number.isFinite(volume)
                    ? volume
                    : 0
        });
    }


    // ========================================================
    // SORT CHRONOLOGICALLY
    // ========================================================

    normalized.sort(
        (a, b) =>
            a.time - b.time
    );


    // ========================================================
    // REMOVE DUPLICATE TIMESTAMPS
    //
    // If duplicate candles exist for the same timestamp,
    // keep the last one.
    // ========================================================

    const unique =
        new Map();


    for (const candle of normalized) {

        unique.set(
            candle.time,
            candle
        );
    }


    return [...unique.values()]
        .sort(
            (a, b) =>
                a.time - b.time
        );
}


// ============================================================
// 2. CSV PARSER
// ============================================================
//
// Supported headers:
//
// timestamp
// time
// open
// high
// low
// close
// volume
//
// Timestamp can be:
//
// seconds
// milliseconds
// date string
//
// ============================================================

export function csv(text) {

    if (
        typeof text !== "string" ||
        !text.trim()
    ) {

        return [];
    }


    const lines =
        text
            .trim()
            .split(/\r?\n/)
            .filter(
                line =>
                    line.trim().length > 0
            );


    if (lines.length < 2) {
        return [];
    }


    // ========================================================
    // HEADER
    // ========================================================

    const header =
        lines[0]
            .split(",")
            .map(
                value =>
                    value
                        .trim()
                        .toLowerCase()
                        .replace(/^["']|["']$/g, "")
            );


    const index =
        name =>
            header.indexOf(name);


    // ========================================================
    // COLUMN INDEXES
    // ========================================================

    const timestampIndex =
        index("timestamp") >= 0
            ? index("timestamp")
            : index("time");


    const openIndex =
        index("open");


    const highIndex =
        index("high");


    const lowIndex =
        index("low");


    const closeIndex =
        index("close");


    const volumeIndex =
        index("volume");


    // ========================================================
    // VALIDATE REQUIRED COLUMNS
    // ========================================================

    if (
        timestampIndex < 0 ||
        openIndex < 0 ||
        highIndex < 0 ||
        lowIndex < 0 ||
        closeIndex < 0
    ) {

        return [];
    }


    const rows = [];


    // ========================================================
    // PARSE ROWS
    // ========================================================

    for (
        let i = 1;
        i < lines.length;
        i++
    ) {

        const line =
            lines[i].trim();


        if (!line) {
            continue;
        }


        // ----------------------------------------------------
        // Basic CSV parser
        // ----------------------------------------------------

        const parts =
            parseCSVLine(line);


        if (
            parts.length === 0
        ) {
            continue;
        }


        let timeValue =
            parts[timestampIndex];


        let time =
            Number(timeValue);


        // ----------------------------------------------------
        // Date string
        // ----------------------------------------------------

        if (!Number.isFinite(time)) {

            const parsed =
                Date.parse(timeValue);


            if (Number.isFinite(parsed)) {

                time = parsed;
            }
        }


        // ----------------------------------------------------
        // Milliseconds → seconds
        // ----------------------------------------------------

        if (
            Number.isFinite(time) &&
            time > 1e12
        ) {

            time =
                Math.floor(
                    time / 1000
                );
        }


        const open =
            Number(
                parts[openIndex]
            );


        const high =
            Number(
                parts[highIndex]
            );


        const low =
            Number(
                parts[lowIndex]
            );


        const close =
            Number(
                parts[closeIndex]
            );


        const volume =
            volumeIndex >= 0
                ? Number(
                    parts[volumeIndex]
                )
                : 0;


        // ----------------------------------------------------
        // Validate
        // ----------------------------------------------------

        if (
            !Number.isFinite(time) ||
            !Number.isFinite(open) ||
            !Number.isFinite(high) ||
            !Number.isFinite(low) ||
            !Number.isFinite(close)
        ) {

            continue;
        }


        rows.push({

            time,

            open,

            high,

            low,

            close,

            volume:
                Number.isFinite(volume)
                    ? volume
                    : 0
        });
    }


    return norm(rows);
}


// ============================================================
// 3. CSV LINE PARSER
// ============================================================
//
// Handles simple quoted CSV values:
//
// 123,"100.5","101.5",...
//
// Also handles commas inside quoted fields.
//
// ============================================================

function parseCSVLine(line) {

    const result = [];

    let current = "";

    let insideQuotes = false;


    for (
        let i = 0;
        i < line.length;
        i++
    ) {

        const char =
            line[i];


        // ----------------------------------------------------
        // Quote
        // ----------------------------------------------------

        if (char === '"') {

            // Escaped quote ""
            if (
                insideQuotes &&
                line[i + 1] === '"'
            ) {

                current += '"';

                i++;

                continue;
            }


            insideQuotes =
                !insideQuotes;

            continue;
        }


        // ----------------------------------------------------
        // Comma outside quotes
        // ----------------------------------------------------

        if (
            char === "," &&
            !insideQuotes
        ) {

            result.push(
                current.trim()
            );

            current = "";

            continue;
        }


        current += char;
    }


    result.push(
        current.trim()
    );


    return result;
}


// ============================================================
// 4. CREATE 15-MINUTE CANDLES
// ============================================================
//
// 5M candles:
//
// 10:00
// 10:05
// 10:10
//
// become:
//
// 10:00 → 10:15
//
// IMPORTANT:
//
// We require EXACTLY these three timestamps:
//
// bucket
// bucket + 300
// bucket + 600
//
// If any candle is missing:
//
// DO NOT create the 15M candle.
//
// This prevents indicators from being calculated on incomplete
// 15M candles.
//
// ============================================================

export function to15(candles) {

    if (!Array.isArray(candles)) {
        return [];
    }


    // ========================================================
    // NORMALIZE FIRST
    // ========================================================

    const five =
        norm(candles);


    if (five.length === 0) {
        return [];
    }


    // ========================================================
    // GROUP BY 15-MINUTE BUCKET
    // ========================================================

    const groups =
        new Map();


    for (const candle of five) {

        const time =
            Number(candle.time);


        const bucket =
            Math.floor(
                time / 900
            ) * 900;


        if (
            !groups.has(bucket)
        ) {

            groups.set(
                bucket,
                []
            );
        }


        groups
            .get(bucket)
            .push(candle);
    }


    // ========================================================
    // SORT GROUPS
    // ========================================================

    const sortedGroups =
        [...groups.entries()]
            .sort(
                (a, b) =>
                    a[0] - b[0]
            );


    const result = [];


    // ========================================================
    // BUILD 15M CANDLES
    // ========================================================

    for (
        const [
            bucket,
            group
        ]
        of sortedGroups
    ) {

        if (
            !Array.isArray(group) ||
            group.length !== 3
        ) {

            continue;
        }


        const sortedGroup =
            [...group].sort(
                (a, b) =>
                    a.time - b.time
            );


        // ----------------------------------------------------
        // Expected timestamps
        // ----------------------------------------------------

        const expected1 =
            bucket;


        const expected2 =
            bucket + 300;


        const expected3 =
            bucket + 600;


        // ----------------------------------------------------
        // Verify exact 5M sequence
        // ----------------------------------------------------

        if (
            sortedGroup[0].time !==
                expected1 ||

            sortedGroup[1].time !==
                expected2 ||

            sortedGroup[2].time !==
                expected3
        ) {

            continue;
        }


        const first =
            sortedGroup[0];

        const second =
            sortedGroup[1];

        const third =
            sortedGroup[2];


        // ----------------------------------------------------
        // Create 15M candle
        // ----------------------------------------------------

        result.push({

            time:
                bucket,

            open:
                first.open,

            high:
                Math.max(
                    first.high,
                    second.high,
                    third.high
                ),

            low:
                Math.min(
                    first.low,
                    second.low,
                    third.low
                ),

            close:
                third.close,

            volume:
                Number(first.volume || 0) +
                Number(second.volume || 0) +
                Number(third.volume || 0)
        });
    }


    return result;
}


// ============================================================
// 5. OPTIONAL HELPER
// ============================================================
//
// Returns true when a candle timestamp is aligned to a 5M
// boundary.
//
// Example:
//
// 10:00 → true
// 10:05 → true
// 10:10 → true
//
// ============================================================

export function isValid5mTimestamp(time) {

    const timestamp =
        Number(time);


    if (
        !Number.isFinite(timestamp)
    ) {

        return false;
    }


    return (
        timestamp % 300 === 0
    );
}


// ============================================================
// 6. OPTIONAL HELPER
// ============================================================
//
// Check whether a sequence contains all 3 candles required
// for a particular 15M bucket.
//
// ============================================================

export function hasComplete15m(candles, bucketTime) {

    if (!Array.isArray(candles)) {
        return false;
    }


    const bucket =
        Number(bucketTime);


    if (
        !Number.isFinite(bucket)
    ) {

        return false;
    }


    const times =
        new Set(
            candles.map(
                candle =>
                    Number(candle.time)
            )
        );


    return (
        times.has(bucket) &&
        times.has(bucket + 300) &&
        times.has(bucket + 600)
    );
}