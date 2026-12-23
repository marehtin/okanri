<script>
</script>
<svelte:head>
    <title>Répartition — OKANRI</title>
</svelte:head>
<div class="container">

    <div class="tableau">
        <h2>Enveloppes</h2>
        <div class="add add-rubrique">
            nom, objectif (épargnes), montant initial
        </div>
        <div class="rubriques-grid">
            for each : ajouter une ligne au tableau
            on peut modifier le nom, le montant initial et l'objectif et on peut archiver avec un bouton
            label épargne si objectif > 0
        </div>
    </div>

    <div class="tableau">
        <h2>Comptes bancaires</h2>
        <div class="add add-compte">
            ajouter compte bancaire : nom et montant initial
        </div>
        <div class="comptes-grid">
            for each : afficher nom et solde
            on peut modifier le nom
        </div>
    </div>

    <div class="tableau">
        <h2>Enveloppes archivées</h2>
        <div class="archives-grid">
            for each : ajouter une ligne au tableau
            bouton pour désarchiver
        </div>
    </div>

</div>

<style>
    .container {
        gap: 1.75rem;
        font-family: 'Jura', system-ui, sans-serif;
    }

    @media (max-width: 900px) {
        .container {
        }
    }

</style>