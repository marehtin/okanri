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

    // @ts-ignore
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
    // @ts-ignore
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
            <h2 class="titre">Bilan annuel 2026</h2>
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
        <div class="graphique">
            Futur graphique évolution des comptes au fil des mois
        </div>
        <div class="graphique">
            Futur graphique Top des postes de dépenses (barres horizontales)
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

    .gauche{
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
        gap: 1.75rem;

    }
    .graphique {
        display: grid;
        place-items: center;
        min-height: 210px;
        border-radius: 4px;
        background: var(--bg-highlight);
        border: var(--border-soft) solid 1.5px;
        color: var(--text-primary);
        font-family: system-ui, sans-serif;
        font-size: 0.95rem;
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

    .bilan{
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