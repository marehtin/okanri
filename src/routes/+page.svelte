<script>
</script>

<div class="container">
    <section class="gauche">
        <div class="solde">
            <p class="label-solde">Vous avez</p>
            <p class="montant-solde">1,000,000.00 €</p>
        </div>
        <a href="/depenses" class="bouton">Nouvelle dépense</a>
        <div class="bilan">
            <h2 class="titre">Bilan annuel 2026</h2>
            <div class="card-grid">
                <article class="carte">
                    <h3 class="card-title">Dépenses</h3>
                    <p class="card-content">1,000 €</p>
                </article>
                <article class="carte">
                    <h3 class="card-title">Gains</h3>
                    <p class="card-content">1,000 €</p>
                </article>
                <article class="carte">
                    <h3 class="card-title">Épargne</h3>
                    <p class="card-content">1,000 €</p>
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




    @media (max-width: 900px) {
        .container {
            grid-template-columns: 1fr;
        }
    }

</style>