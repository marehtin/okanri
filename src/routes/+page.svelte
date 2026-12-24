<script>
    import { finances } from '#lib/calculations/calculations.svelte.js';
    import {
        // @ts-ignore
        formatEuros,
        getCurrentYearMonth,
        getTotalBalance,
        getTotalExpenses,
        getTotalIncome,
        getTotalSavings,
        // @ts-ignore
        getEnvelopeExpenses,
        // @ts-ignore
        montantToPercent
    } from '#lib/calculations/calculations.js';

    const annee = getCurrentYearMonth().slice(0, 4);

    const monthLabels = [
        'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin',
        'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'
    ];

    const compactEuroFormatter = new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0
    });

    /**
     * @param {number} cents
     */
    function formatCompactEuros(cents) {
        return compactEuroFormatter.format(cents / 100);
    }

    // --- Chiffres clés ---
    // @ts-ignore
    const solde = $derived(getTotalBalance(finances.data));
    // @ts-ignore
    const depenses = $derived(getTotalExpenses(finances.data, annee));
    // @ts-ignore
    const gains = $derived(getTotalIncome(finances.data, annee));
    // @ts-ignore
    const epargne = $derived(getTotalSavings(finances.data, annee));

    // --- Graphique 1 : Évolution du solde total mois par mois ---
    const monthlyBalances = $derived.by(() => {
        const accounts = finances.data.accounts ?? [];
        const transactions = finances.data.transactions ?? [];
        const baseInitial = accounts.reduce((sum, a) => sum + (a.initialAmount ?? 0), 0);

        return monthLabels.map((label, idx) => {
            const monthNum = String(idx + 1).padStart(2, '0');
            const cutoff = `${annee}-${monthNum}-31`;

            let delta = 0;
            for (const tx of transactions) {
                if (tx.date <= cutoff) {
                    if (tx.type === 'income') delta += tx.amount;
                    else if (tx.type === 'expense') delta -= tx.amount;
                }
            }

            return { label, value: baseInitial + delta };
        });
    });

    // Dimensions du SVG pour la courbe
    const W = 440;
    const H = 190;
    const PAD_L = 52;
    const PAD_R = 14;
    const PAD_T = 16;
    const PAD_B = 26;

    const lineChart = $derived.by(() => {
        const values = monthlyBalances.map((m) => m.value);
        let min = Math.min(...values, 0);
        let max = Math.max(...values, 0);

        if (min === max) {
            min = min - 10000;
            max = max + 10000;
        }

        const range = max - min;
        const innerW = W - PAD_L - PAD_R;
        const innerH = H - PAD_T - PAD_B;

        const pts = monthlyBalances.map((m, i) => {
            const x = PAD_L + (i / (monthlyBalances.length - 1)) * innerW;
            const y = PAD_T + innerH - ((m.value - min) / range) * innerH;
            return { ...m, x, y };
        });

        const linePath = pts
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');

        const zeroY = PAD_T + innerH - ((0 - min) / range) * innerH;
        const baselineY = Math.min(H - PAD_B, Math.max(PAD_T, zeroY));

        const areaPath =
            `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} ` +
            `L ${pts[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

        return { pts, linePath, areaPath, min, max, zeroY };
    });

    // --- Graphique 2 : Top des postes de dépenses (barres horizontales) ---
    const topExpenses = $derived.by(() => {
        const envelopes = finances.data.envelopes ?? [];
        const filteredData = {
            ...finances.data,
            transactions: (finances.data.transactions ?? []).filter(
                (tx) => {
                     const label = String(tx.label ?? '').trim().toLowerCase();
                    return label !== 'déplacement' && label !== 'deplacement' && label !== 'bug'; }
            )
        };

        const items = envelopes
            .map((env) => ({
                id: env.id,
                name: env.name,
                // @ts-ignore
                amount: getEnvelopeExpenses(filteredData, env.id, annee) ?? 0
            }))
            .filter((item) => item.amount > 0)
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 6);

        const maxAmount = items.length > 0 ? items[0].amount : 0;
        const total = items.reduce((s, i) => s + i.amount, 0);

        return items.map((item) => ({
            ...item,
            widthPct: maxAmount > 0 ? (item.amount / maxAmount) * 100 : 0,
            sharePct: total > 0 ? (item.amount / total) * 100 : 0
        }));
    });
</script>

<svelte:head>
    <title>Accueil — OKANRI</title>
</svelte:head>

<div class="container">
    <section class="gauche">
        <div class="solde">
            <p class="label-solde">Vous avez</p>
            <p class="montant-solde" class:negatif={solde < 0}>
                {formatEuros(solde)}
            </p>
        </div>
        <a href="/depenses" class="bouton">Nouvelle dépense</a>
        <div class="bilan">
            <h2 class="titre">Bilan annuel {annee}</h2>
            <div class="card-grid">
                <article class="card">
                    <h3 class="card-title">Dépenses</h3>
                    <p class="card-content">{formatEuros(depenses)}</p>
                </article>
                <article class="card">
                    <h3 class="card-title">Gains</h3>
                    <p class="card-content">{formatEuros(gains)}</p>
                </article>
                <article class="card">
                    <h3 class="card-title">Épargne</h3>
                    <p class="card-content">{formatEuros(epargne)}</p>
                </article>
            </div>
        </div>
    </section>

    <aside class="droite" aria-label="Graphiques">
        <!-- Graphique 1 : Évolution des comptes -->
        <div class="graphique">
            <h3 class="graph-title">Évolution des comptes ({annee})</h3>
            <svg viewBox="0 0 {W} {H}" class="line-svg" role="img" aria-label="Évolution du solde par mois">
                <!-- Lignes repères -->
                <line x1={PAD_L} y1={PAD_T} x2={W - PAD_R} y2={PAD_T} class="grid-line" />
                <line x1={PAD_L} y1={H - PAD_B} x2={W - PAD_R} y2={H - PAD_B} class="grid-line" />
                {#if lineChart.min < 0 && lineChart.max > 0}
                    <line
                            x1={PAD_L}
                            y1={lineChart.zeroY}
                            x2={W - PAD_R}
                            y2={lineChart.zeroY}
                            class="zero-line"
                    />
                {/if}

                <!-- Labels Y -->
                <text x={PAD_L - 6} y={PAD_T + 4} text-anchor="end" class="axis-label">
                    {formatCompactEuros(lineChart.max)}
                </text>
                <text x={PAD_L - 6} y={H - PAD_B + 4} text-anchor="end" class="axis-label">
                    {formatCompactEuros(lineChart.min)}
                </text>

                <!-- Aire et courbe -->
                <path d={lineChart.areaPath} class="chart-area" />
                <path d={lineChart.linePath} class="chart-line" />

                <!-- Points et labels X -->
                {#each lineChart.pts as p, i}
                    <circle cx={p.x} cy={p.y} r="3" class="chart-dot">
                        <title>{p.label} : {formatEuros(p.value)}</title>
                    </circle>
                    {#if i % 2 === 0}
                        <text x={p.x} y={H - 8} text-anchor="middle" class="axis-label">
                            {p.label}
                        </text>
                    {/if}
                {/each}
            </svg>
        </div>

        <!-- Graphique 2 : Top des postes de dépenses -->
        <div class="graphique">
            <h3 class="graph-title">Top des postes de dépenses ({annee})</h3>
            {#if topExpenses.length === 0}
                <p class="graph-empty">Aucune dépense enregistrée pour {annee}.</p>
            {:else}
                <ul class="bars-list">
                    {#each topExpenses as item}
                        <li class="bar-item">
                            <div class="bar-meta">
                                <span class="bar-name">{item.name}</span>
                                <span class="bar-val">
                                    {formatEuros(item.amount)}
                                    <span class="bar-pct">({Math.round(item.sharePct)} %)</span>
                                </span>
                            </div>
                            <div class="bar-track">
                                <div class="bar-fill" style="width: {item.widthPct}%"></div>
                            </div>
                        </li>
                    {/each}
                </ul>
            {/if}
        </div>
    </aside>
</div>

<style>
    .container {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.75rem;
        align-items: stretch;
        font-family: 'Jura', system-ui, sans-serif;
    }

    .gauche {
        display: flex;
        flex-direction: column;
        gap: 1.75rem;
    }

    .solde {
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }

    .label-solde {
        margin: 0;
        font-size: 1.25rem;
        font-weight: 600;
        color: var(--text-primary);
    }

    .montant-solde {
        margin: 0;
        text-align: right;
        font-size: 3.5rem;
        font-weight: 800;
        color: var(--text-accentbis);
    }

    .montant-solde.negatif {
        color: var(--text-accent);
    }

    .droite {
        display: grid;
        grid-template-columns: 1fr;
        gap: 1.25rem;
    }

    .graphique {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        padding: 1rem 1.15rem;
        min-height: 210px;
        border-radius: 12px;
        background: var(--bg-highlight);
        border: var(--border-soft) solid 1.5px;
        color: var(--text-primary);
        font-family: system-ui, sans-serif;
        font-size: 0.95rem;
    }

    .graph-title {
        margin: 0;
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--text-primary);
    }

    .graph-empty {
        margin: auto 0;
        text-align: center;
        font-size: 0.9rem;
        font-style: italic;
        opacity: 0.65;
    }

    /* Courbe SVG */
    .line-svg {
        width: 100%;
        height: auto;
        overflow: visible;
    }

    .grid-line {
        stroke: var(--border-soft);
        stroke-width: 1;
        stroke-dasharray: 3 3;
    }

    .zero-line {
        stroke: var(--text-primary);
        stroke-width: 1;
        opacity: 0.35;
    }

    .axis-label {
        fill: var(--text-primary);
        opacity: 0.7;
        font-size: 10px;
        font-variant-numeric: tabular-nums;
    }

    .chart-area {
        fill: var(--text-accentbis);
        opacity: 0.16;
    }

    .chart-line {
        fill: none;
        stroke: var(--text-accentbis);
        stroke-width: 2.5;
        stroke-linejoin: round;
        stroke-linecap: round;
    }

    .chart-dot {
        fill: var(--bg-surface);
        stroke: var(--text-accentbis);
        stroke-width: 2;
    }

    /* Barres horizontales */
    .bars-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
    }

    .bar-item {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .bar-meta {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 0.5rem;
        font-size: 0.88rem;
    }

    .bar-name {
        font-family: 'Jura', system-ui, sans-serif;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .bar-val {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .bar-pct {
        opacity: 0.65;
        font-weight: 500;
        font-size: 0.8rem;
    }

    .bar-track {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: var(--bg-surface);
        overflow: hidden;
    }

    .bar-fill {
        height: 100%;
        border-radius: 999px;
        background: var(--color-primary);
        transition: width 0.3s ease;
    }

    .bouton {
        display: block;
        width: 100%;
        background: var(--color-primary);
        margin: 0 auto;
        padding: 0.95rem 1.5rem;
        border-radius: 18px;
        color: var(--bg-surface);
        font-size: 1rem;
        font-weight: 600;
        text-align: center;
        text-decoration: none;
        transition: width 0.3s ease, background 0.3s ease;
    }

    .bouton:hover {
        width: 90%;
        background: var(--color-accent);
    }

    .bouton:active {
        transform: scale(0.95);
    }

    .titre {
        margin: 0;
        text-align: right;
        font-size: 1.75rem;
        font-weight: 600;
        color: var(--text-primary);
    }

    .bilan {
        margin-top: 1.5rem;
    }

    .card-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
    }

    .card {
        display: flex;
        margin-top: 0.5rem;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        padding: 0.35rem 0.65rem;
        background: var(--bg-highlight);
        color: var(--text-primary);
        border-radius: 15px;
    }

    .card-title {
        margin: 0;
        font-size: clamp(1rem, 1.6vw, 1.35rem);
        font-weight: 500;
    }

    .card-content {
        margin: 0;
        font-family: system-ui, sans-serif;
        font-size: clamp(0.95rem, 1.45vw, 1.25rem);
        font-weight: 700;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
    }

    @media (max-width: 900px) {
        .container {
            grid-template-columns: 1fr;
        }
    }
</style>