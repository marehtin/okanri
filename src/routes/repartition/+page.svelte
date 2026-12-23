<script>
// @ts-nocheck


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
    let envTarget = $state('');
    let envAllocation = $state('');
    /** @type {{ type: 'ok' | 'error', text: string } | null} */
    let envFeedback = $state(null);

    /** @type {number | null} */
    let editingEnvId = $state(null);
    let editEnvName = $state('');
    let editEnvTarget = $state('');
    let editEnvAllocation = $state('');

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
        const alloc = Number(envAllocation.trim().replace(',', '.')) || 0;
        if (alloc > 100 || alloc < 0){
            envFeedback = { type: 'error', text: 'Pourcentage trop important'}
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
            targetAmount: targetCents,
            allocation: alloc
        });

        if (res.ok) {
            envName = '';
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
     * @param {{ id: any; name: any; targetAmount: any; archived?: boolean; allocation?: any}} env
     */
    function startEditEnvelope(env) {
        editingEnvId = env.id;
        editEnvName = env.name;
        editEnvTarget = centsToInput(env.targetAmount);
        envFeedback = null;
        editEnvAllocation = String(env.allocation ?? 0).replace('.', ',');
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

        const alloc = Number(editEnvAllocation.trim().replace(',', '.')) || 0;
        if (alloc > 100 || alloc < 0){
            envFeedback = { type: 'error', text: 'Pourcentage trop important'}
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
            targetAmount: targetCents,
            allocation: alloc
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
        const env = finances.data.envelopes.find((e) => e.id === id);
        if (env.allocation > 0) {
            envFeedback = {type:'error', text:'Impossible d\'archiver une enveloppe utilisée'}
            return;
        }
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
                    <label for="env-target">Allocation</label>
                    <input
                            id="env-target"
                            type="text"
                            placeholder="Optionnel"
                            required
                            bind:value={envAllocation}
                    />
                </div>
                <div class="field">
                    <label for="env-target">Objectif épargne (€)</label>
                    <input
                            id="env-target"
                            type="text"
                            placeholder="Optionnel"
                            bind:value={envTarget}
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
                <span class="align-right">Allocation</span>
                <span class="align-right">Objectif</span>
                <span class="align-right">Actions</span>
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
                            <span class="mobile-label">Allocation</span>
                            <input
                                    class="inline-input align-right"
                                    type="text"
                                    inputmode="decimal"
                                    placeholder="12"
                                    aria-label="Objectif d'épargne en euros"
                                    bind:value={editEnvAllocation}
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
                            <span class="label-edit">Allocation :</span>
                            <span>{env.allocation ?? 0} %</span>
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
        display: flex;
        flex-direction: column;
        gap: 1.75rem;
        font-family: 'Jura', system-ui, sans-serif;
    }
    @media (max-width: 900px) {
        .container {
        }
    }
    .tableau {
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
        width: 100%;
        border-radius: 8px;
        background: var(--bg-highlight);
        padding: 1rem 1.25rem;
        margin: 0.75rem auto;
    }

    .tableau h2 {
        margin: 0;
        font-size: 1.35rem;
        font-weight: 800;
        color: var(--text-primary);
    }

    .add {
        display: grid;
        gap: 0.65rem;
        align-items: end;
        padding-bottom: 0.9rem;
        border-bottom: 1.5px solid var(--border-soft);
    }

    .add-rubrique-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.25rem;
    }

    .add-rubrique {
        grid-template-columns: 1fr;
    }

    .add-compte {
        grid-template-columns: minmax(180px, 1.5fr) minmax(140px, 1fr) auto;
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
    }

    .field label {
        font-size: 1rem;
        font-weight: 700;
        color: var(--text-primary);
    }

    .field input,
    .inline-input {
        width: 100%;
        height: 2.5rem;
        padding: 0.35rem 0.55rem;
        border: 2px solid var(--border-soft);
        border-radius: 6px;
        background: var(--bg-surface);
        color: var(--text-primary);
        font-family: system-ui, sans-serif;
        font-size: 0.92rem;
        font-variant-numeric: tabular-nums;
    }

    .field input:focus,
    .inline-input:focus {
        outline: none;
        border-color: var(--border-strong);
    }

    .feedback {
        margin: 0;
        font-family: system-ui, sans-serif;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--text-accentbis);
    }

    .feedback.error {
        color: var(--text-accent);
    }

    .rubriques-grid,
    .comptes-grid,
    .archives-grid {
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
    }

    .grid-head,
    .grid-row {
        display: grid;
        gap: 0.75rem 1rem;
        align-items: center;
    }

    .rubriques-grid .grid-head,
    .rubriques-grid .grid-row,
    .archives-grid .grid-head,
    .archives-grid .grid-row {
        grid-template-columns: minmax(150px, 1.5fr) minmax(115px, 0.8fr) minmax(115px, 0.8fr) 13rem;
    }

    .comptes-grid .grid-head,
    .comptes-grid .grid-row {
        grid-template-columns: minmax(160px, 1.5fr) minmax(120px, 0.8fr) 13rem;
    }

    .grid-head {
        padding: 0 0.75rem 0.25rem;
        border: 1.5px solid transparent;
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--text-primary);
        opacity: 0.75;
    }

    .grid-row {
        padding: 0.6rem 0.75rem;
        background: var(--bg-surface);
        border: 1.5px solid var(--border-soft);
        border-radius: 8px;
        font-family: system-ui, sans-serif;
        font-size: 0.94rem;
        color: var(--text-primary);
    }

    .grid-row.editing {
        border-color: var(--border-strong);
    }

    .cell-name {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 0.5rem;
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 1rem;
        font-weight: 700;
        min-width: 0;
    }

    .badge-epargne {
        padding: 0.12rem 0.5rem;
        border-radius: 999px;
        background: var(--text-accentbis);
        color: var(--bg-surface);
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.02em;
    }

    .cell-num {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 0.35rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .cell-num.negatif {
        color: var(--text-accent);
    }

    .cell-edit {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        min-width: 0;
    }

    .cell-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.4rem;
        white-space: nowrap;
    }

    .align-right {
        text-align: right;
    }

    .label-edit {
        display: none;
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 0.82rem;
        font-weight: 700;
        opacity: 0.75;
    }

    .empty {
        margin: 0.25rem 0 0;
        font-family: system-ui, sans-serif;
        font-size: 0.9rem;
        font-style: italic;
        color: var(--text-primary);
        opacity: 0.65;
    }

    .btn-primary,
    .btn-secondary,
    .btn-archive,
    .btn-restore {
        height: 2.3rem;
        padding: 0 0.85rem;
        border-radius: 6px;
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 0.92rem;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.2s ease, opacity 0.2s ease;
    }

    .btn-primary {
        border: none;
        background: var(--color-primary);
        color: var(--bg-surface);
    }

    .btn-primary:hover {
        background: var(--color-accent);
    }

    .btn-secondary {
        border: 1.5px solid var(--border-soft);
        background: transparent;
        color: var(--text-primary);
    }

    .btn-secondary:hover {
        border-color: var(--border-strong);
    }

    .btn-archive {
        border: 1.5px solid var(--text-accent);
        background: transparent;
        color: var(--text-accent);
    }

    .btn-archive:hover {
        background: var(--text-accent);
        color: var(--bg-surface);
    }

    .btn-restore {
        border: 1.5px solid var(--text-accentbis);
        background: transparent;
        color: var(--text-accentbis);
    }

    .btn-restore:hover {
        background: var(--text-accentbis);
        color: var(--bg-surface);
    }

    .btn-primary:active,
    .btn-secondary:active,
    .btn-archive:active,
    .btn-restore:active {
        transform: scale(0.97);
    }

</style>