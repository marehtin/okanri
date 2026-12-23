<script>

    import {
        createEnvelope,
        finances,
    } from '#lib/calculations/calculations.svelte.js';
    import {
        eurosToCents,
    } from '#lib/calculations/calculations.js';

    const activeEnvelopes = $derived(finances.data.envelopes.filter((env) => !env.archived));
    const archivedEnvelopes = $derived(finances.data.envelopes.filter((env) => Boolean(env.archived)));
    const accounts = $derived(finances.data.accounts);

    let envName = $state('');
    let envInitial = $state('');
    let envTarget = $state('');
    /** @type {{ type: 'ok' | 'error', text: string } | null} */
    let envFeedback = $state(null);

    /**
     * Convertit une saisie en euros vers des centimes.
     * Retourne `undefined` si invalide, `null` si vide et `allowNull` est vrai.
     * @param {string} raw
     * @param {{ allowNull?: boolean, allowNegative?: boolean }} [options]
     * @returns {number | null | undefined}
     */
    function parseCentsInput(raw, { allowNull = false, allowNegative = false } = {}) {
        const trimmed = raw.trim();
        if (trimmed === '') return allowNull ? null : 0;

        const isNegative = trimmed.startsWith('-');
        if (isNegative && !allowNegative) return undefined;

        const unsigned = isNegative ? trimmed.slice(1).trim() : trimmed;
        const cents = eurosToCents(unsigned);
        if (cents === null) return undefined;

        return isNegative && cents !== 0 ? -cents : cents;
    }

    /**
     * @param {{ preventDefault: () => void; }} event
     */
    function handleAddEnvelope(event) {
        event.preventDefault();
        envFeedback = null;

        const initialCents = parseCentsInput(envInitial, { allowNegative: true });
        if (initialCents === undefined || initialCents === null) {
            envFeedback = { type: 'error', text: 'Montant initial invalide (ex. 200 ou 42,50).' };
            return;
        }

        const rawTarget = parseCentsInput(envTarget, { allowNull: true });
        if (rawTarget === undefined) {
            envFeedback = { type: 'error', text: 'Objectif invalide (ex. 1500, ou vide).' };
            return;
        }
        const targetCents = rawTarget === 0 ? null : rawTarget;

        const res = createEnvelope({
            name: envName,
            initialAmount: initialCents,
            targetAmount: targetCents
        });

        if (res.ok) {
            envName = '';
            envInitial = '';
            envTarget = '';
            envFeedback = { type: 'ok', text: 'Enveloppe ajoutée.' };
        } else {
            envFeedback = { type: 'error', text: res.error };
        }
    }

</script>
<svelte:head>
    <title>Répartition — OKANRI</title>
</svelte:head>
<div class="container">

    <div class="tableau">
        <h2>Enveloppes</h2>
        <form class="add add-rubrique" onsubmit={handleAddEnvelope}>
            <div class="add-rubrique-grid">
                <div class="field">
                    <label for="env-name">Nom</label>
                    <input
                            id="env-name"
                            type="text"
                            placeholder="ex. Courses, Vacances…"
                            required
                            bind:value={envName}
                    />
                </div>
                <div class="field">
                    <label for="env-target">Objectif épargne (€)</label>
                    <input
                            id="env-target"
                            type="text"
                            placeholder="Optionnel"
                            required
                            bind:value={envTarget}
                    />
                </div>
                <div class="field">
                    <label for="env-initial">Montant initial (€)</label>
                    <input
                            id="env-initial"
                            type="text"
                            inputmode="decimal"
                            placeholder="0"
                            bind:value={envInitial}
                    />
                </div>
            </div>
            <button type="submit" class="btn-primary">Ajouter</button>
        </form>
        {#if envFeedback}
            <p class={['feedback', { error: envFeedback.type === 'error' }]} role="status">
                {envFeedback.text}
            </p>
        {/if}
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