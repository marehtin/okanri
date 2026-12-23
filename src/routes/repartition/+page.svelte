<script>

    import {
        createEnvelope,
        finances, setEnvelopeArchived,
        updateEnvelope,
    } from '#lib/calculations/calculations.svelte.js';
    import {
        eurosToCents,
        formatEuros,
    } from '#lib/calculations/calculations.js';

    const activeEnvelopes = $derived(finances.data.envelopes.filter((env) => !env.archived));
    const archivedEnvelopes = $derived(finances.data.envelopes.filter((env) => Boolean(env.archived)));
    const accounts = $derived(finances.data.accounts);

    let envName = $state('');
    let envInitial = $state('');
    let envTarget = $state('');
    /** @type {{ type: 'ok' | 'error', text: string } | null} */
    let envFeedback = $state(null);

    /** @type {number | null} */
    let editingEnvId = $state(null);
    let editEnvName = $state('');
    let editEnvInitial = $state('');
    let editEnvTarget = $state('');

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


    /**
     * Formate des centimes pour préremplir un champ texte.
     * @param {number | null | undefined} cents
     */
    function centsToInput(cents) {
        if (cents == null) return '';
        const euros = cents / 100;
        return Number.isInteger(euros) ? String(euros) : euros.toFixed(2).replace('.', ',');
    }

    /**
     * @param {{ id: any; name: any; initialAmount: any; targetAmount: any; archived?: boolean; }} env
     */
    function startEditEnvelope(env) {
        editingEnvId = env.id;
        editEnvName = env.name;
        editEnvInitial = centsToInput(env.initialAmount ?? 0);
        editEnvTarget = centsToInput(env.targetAmount);
        envFeedback = null;
    }

    function cancelEditEnvelope() {
        editingEnvId = null;
    }

    /**
     * @param {SubmitEvent & { currentTarget: EventTarget & HTMLFormElement; }} event
     * @param {number} id
     */
    function handleSaveEnvelope(event, id) {
        event.preventDefault();
        envFeedback = null;

        const initialCents = parseCentsInput(editEnvInitial, { allowNegative: true });
        if (initialCents === undefined || initialCents === null) {
            envFeedback = { type: 'error', text: 'Montant initial invalide (ex. 200 ou 42,50).' };
            return;
        }

        const rawTarget = parseCentsInput(editEnvTarget, { allowNull: true });
        if (rawTarget === undefined) {
            envFeedback = { type: 'error', text: 'Objectif invalide (ex. 1500, ou vide).' };
            return;
        }
        const targetCents = rawTarget === 0 ? null : rawTarget;

        const res = updateEnvelope(id, {
            name: editEnvName,
            initialAmount: initialCents,
            targetAmount: targetCents
        });

        if (res.ok) {
            editingEnvId = null;
            envFeedback = { type: 'ok', text: 'Enveloppe mise à jour.' };
        } else {
            envFeedback = { type: 'error', text: res.error };
        }
    }

    /**
     * @param {number | null} id
     */
    function handleArchive(id) {
        envFeedback = null;
        // @ts-ignore
        const res = setEnvelopeArchived(id, true);
        if (res.ok) {
            if (editingEnvId === id) editingEnvId = null;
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
            <div class="grid-head">
                <span>Nom</span>
                <span class="head">Montant initial</span>
                <span class="head">Objectif</span>
                <span class="head">Actions</span>
            </div>
            {#each activeEnvelopes as env (env.id)}
                {const isSavings = $derived(env.targetAmount != null && env.targetAmount > 0)}

                {#if editingEnvId === env.id}
                    <form
                            class="grid-row editing"
                            onsubmit={(e) => handleSaveEnvelope(e, env.id)}
                    >
                        <div class="cell-edit">
                            <span class="mobile-label">Nom</span>
                            <input
                                    class="inline-input"
                                    type="text"
                                    aria-label="Nom de l'enveloppe"
                                    required
                                    bind:value={editEnvName}
                            />
                        </div>

                        <div class="cell-edit">
                            <span class="mobile-label">Montant initial (€)</span>
                            <input
                                    class="inline-input align-right"
                                    type="text"
                                    inputmode="decimal"
                                    aria-label="Montant initial en euros"
                                    bind:value={editEnvInitial}
                            />
                        </div>

                        <div class="cell-edit">
                            <span class="mobile-label">Objectif (€)</span>
                            <input
                                    class="inline-input align-right"
                                    type="text"
                                    inputmode="decimal"
                                    placeholder="Aucun"
                                    aria-label="Objectif d'épargne en euros"
                                    bind:value={editEnvTarget}
                            />
                        </div>

                        <div class="cell-actions">
                            <button type="submit" class="btn-primary">Enregistrer</button>
                            <button type="button" class="btn-secondary" onclick={cancelEditEnvelope}>
                                Annuler
                            </button>
                        </div>
                    </form>
                {:else}
                    <div class="grid-row">
                        <div class="cell-name">
                            <span>{env.name}</span>
                            {#if isSavings}
                                <span class="badge-epargne">Épargne</span>
                            {/if}
                        </div>

                        <div class="cell-num">
                            <span class="label-edit">Initial :</span>
                            <span>{formatEuros(env.initialAmount ?? 0)}</span>
                        </div>

                        <div class="cell-num">
                            <span class="label-edit">Objectif :</span>
                            <span>{isSavings ? formatEuros(env.targetAmount) : '—'}</span>
                        </div>

                        <div class="cell-actions">
                            <button
                                    type="button"
                                    class="btn-secondary"
                                    onclick={() => startEditEnvelope(env)}
                            >
                                Modifier
                            </button>
                            <button
                                    type="button"
                                    class="btn-archive"
                                    onclick={() => handleArchive(env.id)}
                            >
                                Archiver
                            </button>
                        </div>
                    </div>
                {/if}
            {:else}
                <p class="empty">Aucune enveloppe active.</p>
            {/each}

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