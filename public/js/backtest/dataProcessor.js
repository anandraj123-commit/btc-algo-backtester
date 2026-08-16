// ============================================================
// DATA PROCESSOR
// ============================================================

export function norm(a) {
    return a
        .map(x => ({
            time: Number(x.time ?? x.timestamp),

            open: Number(x.open),

            high: Number(x.high),

            low: Number(x.low),

            close: Number(x.close),

            volume: Number(x.volume ?? 0)
        }))
        .filter(
            x =>
                Number.isFinite(x.time) &&
                [
                    x.open,
                    x.high,
                    x.low,
                    x.close
                ].every(Number.isFinite)
        )
        .sort(
            (a, b) =>
                a.time - b.time
        );
}


// ============================================================
// CSV
// ============================================================

export function csv(text) {

    const lines =
        text
            .trim()
            .split(/\r?\n/);

    const header =
        lines
            .shift()
            .split(",")
            .map(
                x =>
                    x.trim().toLowerCase()
            );

    const index =
        name =>
            header.indexOf(name);

    const ti =
        index("timestamp") >= 0
            ? index("timestamp")
            : index("time");

    const oi = index("open");

    const hi = index("high");

    const li = index("low");

    const ci = index("close");

    const vi = index("volume");


    return norm(
        lines.map(row => {

            const parts =
                row.split(",");

            let time =
                Number(parts[ti]);


            if (
                !Number.isFinite(time)
            ) {

                time =
                    Date.parse(parts[ti]);
            }


            // ------------------------------------------------
            // Convert milliseconds → seconds
            // ------------------------------------------------

            if (
                time > 1e12
            ) {

                time =
                    Math.floor(
                        time / 1000
                    );
            }


            return {

                time,

                open:
                    parts[oi],

                high:
                    parts[hi],

                low:
                    parts[li],

                close:
                    parts[ci],

                volume:
                    vi >= 0
                        ? parts[vi]
                        : 0
            };
        })
    );
}


// ============================================================
// CREATE 15-MINUTE CANDLES
// ============================================================
//
// A valid 15-minute candle must contain:
//
// 00, 05, 10
//
// or
//
// 15, 20, 25
//
// etc.
//
// We do NOT create a 15M candle if one of the 5M candles
// is missing.
// ============================================================

export function to15(candles) {

    const groups =
        new Map();


    // ========================================================
    // GROUP 5M CANDLES
    // ========================================================

    for (
        const candle of candles
    ) {

        const bucket =
            Math.floor(
                candle.time / 900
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

    const sorted =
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
        const [time, group]
        of sorted
    ) {

        const sortedGroup =
            [...group].sort(
                (a, b) =>
                    a.time - b.time
            );


        // ----------------------------------------------------
        // Must contain exactly 3 candles
        // ----------------------------------------------------

        if (
            sortedGroup.length !== 3
        ) {

            continue;
        }


        // ----------------------------------------------------
        // Verify exact 5M timestamps
        // ----------------------------------------------------

        const expected1 =
            time;

        const expected2 =
            time + 300;

        const expected3 =
            time + 600;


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


        // ----------------------------------------------------
        // Create 15M OHLCV
        // ----------------------------------------------------

        result.push({

            time,

            open:
                sortedGroup[0].open,

            high:
                Math.max(
                    ...sortedGroup.map(
                        x => x.high
                    )
                ),

            low:
                Math.min(
                    ...sortedGroup.map(
                        x => x.low
                    )
                ),

            close:
                sortedGroup[2].close,

            volume:
                sortedGroup.reduce(
                    (sum, x) =>
                        sum + x.volume,
                    0
                )
        });
    }


    return result;
}