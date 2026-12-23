<script>
// @ts-nocheck


    import {
        createAccount,
        createEnvelope,
        deleteAccount,
        finances,
        resetFinances,
        setEnvelopeArchived,
        updateAccountName,
        updateEnvelope,
    } from '#lib/calculations/calculations.svelte.js';
    import {
        eurosToCents,
        formatEuros,
        getAccountBalance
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

    /** @type {'percent' | 'fixed'} */
    let envAllocMode = $state('percent');
    /** @type {'percent' | 'fixed'} */
    let editEnvAllocMode = $state('percent');

    let accName = $state('');
    let accInitial = $state('');
    /** @type {{ type: 'ok' | 'error', text: string } | null} */
    let accFeedback = $state(null);

    /** @type {number | null} */
    let editingAccId = $state(null);
    let editAccName = $state('');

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

        const rawTarget = parseCentsInput(envTarget, { allowNull: true });
        if (rawTarget === undefined) {
            envFeedback = { type: 'error', text: 'Objectif invalide (ex. 1500, ou vide).' };
            return;
        }
        const targetCents = rawTarget === 0 ? null : rawTarget;

        let allocation = null;
        let fixedAmount = null;

        if (envAllocMode === 'fixed') {
            const cents = parseCentsInput(envAllocation, { allowNull: false });
            if (cents === undefined || cents === null || cents <= 0) {
                envFeedback = { type: 'error', text: 'Montant fixe invalide (ex. 700).' };
                return;
            }
            fixedAmount = cents;
        } else {
            const pct = Number(envAllocation.trim().replace(',', '.'));
            if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
                envFeedback = { type: 'error', text: 'Pourcentage invalide (entre 0 et 100).' };
                return;
            }
            allocation = pct;
        }

        const res = createEnvelope({
            name: envName,
            targetAmount: targetCents,
            allocation,
            fixedAmount
        });

        if (res.ok) {
            envName = '';
            envTarget = '';
            envAllocation = '';
            envAllocMode = 'percent';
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

        if (env.fixedAmount != null && env.fixedAmount > 0) {
            editEnvAllocMode = 'fixed';
            editEnvAllocation = centsToInput(env.fixedAmount);
        } else {
            editEnvAllocMode = 'percent';
            editEnvAllocation = String(env.allocation ?? 0).replace('.', ',');
        }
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

        const rawTarget = parseCentsInput(editEnvTarget, { allowNull: true });
        if (rawTarget === undefined) {
            envFeedback = { type: 'error', text: 'Objectif invalide (ex. 1500, ou vide).' };
            return;
        }
        const targetCents = rawTarget === 0 ? null : rawTarget;

        let allocation = null;
        let fixedAmount = null;

        if (editEnvAllocMode === 'fixed') {
            const cents = parseCentsInput(editEnvAllocation, { allowNull: false });
            if (cents === undefined || cents === null || cents <= 0) {
                envFeedback = { type: 'error', text: 'Montant fixe invalide (ex. 700).' };
                return;
            }
            fixedAmount = cents;
        } else {
            const pct = Number(editEnvAllocation.trim().replace(',', '.'));
            if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
                envFeedback = { type: 'error', text: 'Pourcentage invalide (entre 0 et 100).' };
                return;
            }
            allocation = pct;
        }

        const res = updateEnvelope(id, {
            name: editEnvName,
            targetAmount: targetCents,
            allocation,
            fixedAmount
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
            envFeedback = {
                type: 'ok',
                text: res.deleted ? 'Enveloppe vide supprimée.' : 'Enveloppe archivée.'
            };
        } else {
            envFeedback = { type: 'error', text: res.error };
        }
    }

    /**
     * @param {{ preventDefault: () => void; }} event
     */
    function handleAddAccount(event) {
        event.preventDefault();
        accFeedback = null;

        const initialCents = parseCentsInput(accInitial, { allowNegative: true });
        if (initialCents === undefined || initialCents === null) {
            accFeedback = { type: 'error', text: 'Solde initial invalide (ex. 1200,50 ou -50).' };
            return;
        }

        const res = createAccount({
            name: accName,
            initialAmount: initialCents
        });

        if (res.ok) {
            accName = '';
            accInitial = '';
            accFeedback = { type: 'ok', text: 'Compte bancaire ajouté.' };
        } else {
            accFeedback = { type: 'error', text: res.error };
        }
    }

    /**
     * @param {{ id: number; name: string }} account
     */
    function startEditAccount(account) {
        editingAccId = account.id;
        editAccName = account.name;
        accFeedback = null;
    }

    function cancelEditAccount() {
        editingAccId = null;
    }

    /**
     * @param {SubmitEvent & { currentTarget: EventTarget & HTMLFormElement; }} event
     * @param {number} id
     */
    function handleSaveAccount(event, id) {
        event.preventDefault();
        accFeedback = null;

        const res = updateAccountName({ id, name: editAccName });

        if (res.ok) {
            editingAccId = null;
            accFeedback = { type: 'ok', text: 'Nom du compte mis à jour.' };
        } else {
            accFeedback = { type: 'error', text: res.error };
        }
    }

    /**
     * @param {number} id
     */
    function handleDeleteAccount(id) {
        accFeedback = null;
        const res = deleteAccount(id);
        if (res.ok) {
            if (editingAccId === id) editingAccId = null;
            accFeedback = { type: 'ok', text: 'Compte supprimé.' };
        } else {
            accFeedback = { type: 'error', text: res.error };
        }
    }

    /**
     * @param {number} id
     */
    function handleRestore(id) {
        envFeedback = null;
        const res = setEnvelopeArchived(id, false);
        if (res.ok) {
            envFeedback = { type: 'ok', text: 'Enveloppe désarchivée.' };
        } else {
            envFeedback = { type: 'error', text: res.error };
        }
    }


    // Base de simulation : somme des gains mensuels récurrents, sinon 1 500 € (en centimes)
    const recurringIncomeTotal = $derived(
        (finances.data.monthlyTransactions ?? [])
            .filter((mt) => mt.type === 'income')
            .reduce((sum, mt) => sum + mt.amount, 0)
    );

    const isUsingDefaultBase = $derived(recurringIncomeTotal === 0);
    const previewBase = $derived(isUsingDefaultBase ? 150000 : recurringIncomeTotal);

    // Calcul de la répartition estimée (montants fixes d'abord, puis %)
    const allocationPreview = $derived.by(() => {
        const active = finances.data.envelopes.filter((e) => !e.archived);
        let remaining = previewBase;
        const rows = [];

        // 1. Enveloppes à montant fixe
        for (const env of active) {
            if (env.fixedAmount != null && env.fixedAmount > 0) {
                const amount = Math.min(env.fixedAmount, Math.max(0, remaining));
                remaining -= amount;
                rows.push({
                    id: env.id,
                    name: env.name,
                    isFixed: true,
                    isSavings: env.targetAmount != null && env.targetAmount > 0,
                    percentLabel: `${formatEuros(env.fixedAmount)} fixe`,
                    amount,
                    barPct: previewBase > 0 ? (amount / previewBase) * 100 : 0
                });
            }
        }

        // 2. Enveloppes en pourcentage sur le reste
        const remainderBase = Math.max(0, remaining);
        for (const env of active) {
            if (env.fixedAmount == null && Number(env.allocation ?? 0) > 0) {
                const pct = Number(env.allocation);
                const amount = Math.round((remainderBase * pct) / 100);
                rows.push({
                    id: env.id,
                    name: env.name,
                    isFixed: false,
                    isSavings: env.targetAmount != null && env.targetAmount > 0,
                    percentLabel: `${pct} %`,
                    amount,
                    barPct: previewBase > 0 ? (amount / previewBase) * 100 : 0
                });
            }
        }

        return { rows, remainderBase };
    });
    let resetFeedback = $state(null);

    function handleResetData() {
        resetFeedback = null;
        if (!confirm('Voulez-vous vraiment réinitialiser toutes vos données ? Cette action est irréversible.')) {
            return;
        }

        const res = resetFinances();
        if (res.ok) {
            editingEnvId = null;
            editingAccId = null;
            resetFeedback = { type: 'ok', text: 'Données réinitialisées.' };
        } else {
            resetFeedback = { type: 'error', text: res.error };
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
                    <label for="env-target">Objectif (€)</label>
                    <input
                            id="env-target"
                            type="text"
                            placeholder="Montant à atteindre (Épargne)"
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
        <div class="preview-box">
            <div class="preview-head">
		<span class="preview-title">
			Simulation sur <strong>{formatEuros(previewBase)}</strong> / mois
		</span>
                <span class="preview-source">
			{isUsingDefaultBase
                ? 'Base par défaut (aucun gain récurrent)'
                : 'D’après vos gains récurrents'}
		</span>
            </div>

            {#if allocationPreview.rows.length > 0}
                <!-- Barre empilée -->
                <div class="preview-stack" aria-hidden="true">
                    {#each allocationPreview.rows as row (row.id)}
                        <div
                                class={['preview-seg', { fixed: row.isFixed, savings: row.isSavings }]}
                                style:width={`${row.barPct}%`}
                                title={`${row.name} : ${formatEuros(row.amount)}`}
                        ></div>
                    {/each}
                </div>

                <!-- Détail par enveloppe -->
                <ul class="preview-list">
                    {#each allocationPreview.rows as row (row.id)}
                        <li class="preview-item">
					<span class="preview-name">
						<span class={['dot', { fixed: row.isFixed, savings: row.isSavings }]}></span>
                        {row.name}
                        <span class="preview-meta">({row.percentLabel})</span>
					</span>
                            <span class="preview-amount">{formatEuros(row.amount)}</span>
                        </li>
                    {/each}
                </ul>
            {:else}
                <p class="empty">Aucune allocation active à simuler.</p>
            {/if}
        </div>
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
                            <div class="alloc-input-group">
                                <input
                                        class="inline-input align-right"
                                        type="text"
                                        inputmode="decimal"
                                        placeholder={editEnvAllocMode === 'fixed' ? 'ex. 700' : 'ex. 25'}
                                        aria-label="Allocation"
                                        bind:value={editEnvAllocation}
                                />
                                <select aria-label="Type d'allocation" bind:value={editEnvAllocMode}>
                                    <option value="percent">%</option>
                                    <option value="fixed">€</option>
                                </select>
                            </div>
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
                            {#if env.fixedAmount != null && env.fixedAmount > 0}
                                <span>{formatEuros(env.fixedAmount)}</span>
                            {:else}
                                <span>{env.allocation ?? 0} %</span>
                            {/if}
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

        <form class="add add-compte" onsubmit={handleAddAccount}>
            <div class="field">
                <label for="acc-name">Nom</label>
                <input
                        id="acc-name"
                        type="text"
                        placeholder="ex. Compte courant, Livret A…"
                        required
                        bind:value={accName}
                />
            </div>

            <div class="field">
                <label for="acc-initial">Montant initial (€)</label>
                <input
                        id="acc-initial"
                        type="text"
                        inputmode="decimal"
                        placeholder="0"
                        bind:value={accInitial}
                />
            </div>

            <button type="submit" class="btn-primary">Ajouter</button>
        </form>

        {#if accFeedback}
            <p class={['feedback', { error: accFeedback.type === 'error' }]} role="status">
                {accFeedback.text}
            </p>
        {/if}

        <div class="comptes-grid">
            <div class="grid-head">
                <span>Nom</span>
                <span class="align-right">Solde actuel</span>
                <span class="align-right">Actions</span>
            </div>

            {#each accounts as account (account.id)}
                {@const balance = getAccountBalance(finances.data, account.id)}

                {#if editingAccId === account.id}
                    <form
                            class="grid-row editing"
                            onsubmit={(e) => handleSaveAccount(e, account.id)}
                    >
                        <div class="cell-edit">
                            <span class="mobile-label">Nom</span>
                            <input
                                    class="inline-input"
                                    type="text"
                                    aria-label="Nom du compte"
                                    required
                                    bind:value={editAccName}
                            />
                        </div>

                        <div class={['cell-num', { negatif: balance < 0 }]}>
                            <span class="label-edit">Solde :</span>
                            <span>{formatEuros(balance)}</span>
                        </div>

                        <div class="cell-actions">
                            <button type="submit" class="btn-primary">Enregistrer</button>
                            <button type="button" class="btn-secondary" onclick={cancelEditAccount}>
                                Annuler
                            </button>
                        </div>
                    </form>
                {:else}
                    <div class="grid-row">
                        <div class="cell-name">
                            <span>{account.name}</span>
                        </div>

                        <div class={['cell-num', { negatif: balance < 0 }]}>
                            <span class="label-edit">Solde :</span>
                            <span>{formatEuros(balance)}</span>
                        </div>

                        <div class="cell-actions">
                            <button
                                    type="button"
                                    class="btn-secondary"
                                    onclick={() => startEditAccount(account)}
                            >
                                Modifier
                            </button>
                            <button
                                    type="button"
                                    class="btn-archive"
                                    onclick={() => handleDeleteAccount(account.id)}
                            >
                                Supprimer
                            </button>
                        </div>
                    </div>
                {/if}
            {:else}
                <p class="empty">Aucun compte bancaire.</p>
            {/each}
        </div>
    </div>

    <div class="tableau">
        <h2>Enveloppes archivées</h2>

        <div class="archives-grid">
            <div class="grid-head">
                <span>Nom</span>
                <span class="align-right">Allocation</span>
                <span class="align-right">Objectif</span>
                <span class="align-right">Actions</span>
            </div>

            {#each archivedEnvelopes as env (env.id)}
                {@const isSavings = env.targetAmount != null && env.targetAmount > 0}
                <div class="grid-row">
                    <div class="cell-name">
                        <span>{env.name}</span>
                        {#if isSavings}
                            <span class="badge-epargne">Épargne</span>
                        {/if}
                    </div>

                    <div class="cell-num">
                        <span class="label-edit">Allocation :</span>
                        {#if env.fixedAmount != null && env.fixedAmount > 0}
                            <span>{formatEuros(env.fixedAmount)} / mois</span>
                        {:else}
                            <span>{env.allocation ?? 0} %</span>
                        {/if}
                    </div>

                    <div class="cell-num">
                        <span class="label-edit">Objectif :</span>
                        <span>{isSavings ? formatEuros(env.targetAmount) : '—'}</span>
                    </div>

                    <div class="cell-actions">
                        <button
                                type="button"
                                class="btn-restore"
                                onclick={() => handleRestore(env.id)}
                        >
                            Désarchiver
                        </button>
                    </div>
                </div>
            {:else}
                <p class="empty">Aucune enveloppe archivée.</p>
            {/each}
        </div>
    </div>

    <div class="tableau danger-zone">
        <h2>Réinitialisation</h2>
        <p class="danger-text">
            Remet à zéro les comptes, enveloppes, transactions et opérations mensuelles (retour aux données initiales).
        </p>
        {#if resetFeedback}
            <p class={['feedback', { error: resetFeedback.type === 'error' }]} role="status">
                {resetFeedback.text}
            </p>
        {/if}
        <button type="button" class="btn-danger" onclick={handleResetData}>
            Réinitialiser les données
        </button>
    </div>

</div>

<style>
    .danger-zone {
        border: 1.5px solid var(--text-accent);
        background: color-mix(in srgb, var(--text-accent) 6%, var(--bg-highlight));
    }

    .danger-text {
        margin: 0;
        font-family: system-ui, sans-serif;
        font-size: 0.9rem;
        color: var(--text-primary);
        opacity: 0.85;
    }

    .btn-danger {
        align-self: flex-start;
        height: 2.4rem;
        padding: 0 1rem;
        border: 1.5px solid var(--text-accent);
        border-radius: 6px;
        background: transparent;
        color: var(--text-accent);
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 0.95rem;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease;
    }

    .btn-danger:hover {
        background: var(--text-accent);
        color: var(--bg-surface);
    }

    .btn-danger:active {
        transform: scale(0.97);
    }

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
        grid-template-columns: repeat(2, 1fr);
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

    .alloc-input-group {
        display: grid;
        grid-template-columns: 1.5fr 0.5fr;
        gap: 0.35rem;
        align-items: center;
    }

    .alloc-input-group select {
        height: 2.5rem;
        padding: 0 0.45rem;
        border: 2px solid var(--border-soft);
        border-radius: 6px;
        background: var(--bg-surface);
        color: var(--text-primary);
        font-family: system-ui, sans-serif;
        font-size: 0.88rem;
        font-weight: 700;
        cursor: pointer;
    }

    .alloc-input-group select:focus {
        outline: none;
        border-color: var(--border-strong);
    }

    .preview-box {
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
        padding: 0.85rem 1rem;
        background: var(--bg-surface);
        border: 1.5px solid var(--border-soft);
        border-radius: 8px;
    }

    .preview-head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 0.25rem 0.75rem;
    }

    .preview-title {
        font-size: 0.98rem;
        color: var(--text-primary);
    }

    .preview-source {
        font-family: system-ui, sans-serif;
        font-size: 0.78rem;
        opacity: 0.7;
    }

    .preview-stack {
        display: flex;
        width: 100%;
        height: 12px;
        border-radius: 999px;
        background: var(--bg-highlight);
        overflow: hidden;
        gap: 2px;
    }

    .preview-seg {
        height: 100%;
        background: var(--color-primary);
        transition: width 0.25s ease;
    }

    .preview-seg.fixed {
        background: var(--color-accent);
    }

    .preview-seg.savings {
        background: var(--text-accentbis);
    }

    .preview-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 0.4rem 1rem;
        font-family: system-ui, sans-serif;
        font-size: 0.88rem;
    }

    .preview-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
    }

    .preview-name {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        min-width: 0;
    }

    .preview-meta {
        font-size: 0.78rem;
        opacity: 0.65;
        white-space: nowrap;
    }

    .preview-amount {
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: var(--color-primary);
        flex-shrink: 0;
    }

    .dot.fixed {
        background: var(--color-accent);
    }

    .dot.savings {
        background: var(--text-accentbis);
    }

    @media (max-width: 720px) {

        .btn-danger {
            width: 100%;
        }

        .tableau {
            padding: 0.9rem 0.75rem;
        }

        /* Formulaires en pile verticale */
        .add-rubrique-grid,
        .add-compte {
            grid-template-columns: 1fr;
            gap: 0.6rem;
        }

        /* On cache les en-têtes de colonnes sur mobile */
        .grid-head {
            display: none;
        }

        /* Chaque ligne devient une carte verticale propre */
        .rubriques-grid .grid-row,
        .comptes-grid .grid-row,
        .archives-grid .grid-row {
            grid-template-columns: 1fr auto;
            gap: 0.45rem 0.75rem;
            padding: 0.75rem;
        }

        /* Le nom + badge prennent toute la largeur en haut */
        .cell-name {
            grid-column: 1 / -1;
            flex-direction: row;
            align-items: center;
        }

        /* Les montants s'alignent proprement à gauche/droite */
        .cell-num {
            justify-content: flex-start;
            font-size: 0.92rem;
        }

        /* Les boutons prennent toute la largeur en bas, côte à côte */
        .cell-actions {
            grid-column: 1 / -1;
            display: flex;
            width: 100%;
            gap: 0.5rem;
            margin-top: 0.25rem;
        }

        .cell-actions button {
            flex: 1;
            padding: 0 0.5rem;
            font-size: 0.88rem;
        }
    }

    @media (max-width: 480px) {
        :global(*),
        :global(*::before),
        :global(*::after) {
            box-sizing: border-box;
        }

        :global(main) {
            padding: 0.75rem 0.5rem !important;
        }

        section {
            padding: 0.75rem !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
        }

        h2 {
            font-size: 1.25rem;
        }

        /* Tous les formulaires en pile verticale 100% largeur */
        form,
        .form-grid,
        .form-row {
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0.6rem !important;
        }

        input,
        select,
        button {
            max-width: 100%;
            min-width: 0;
        }

        /* Toutes les lignes de liste en colonne compacte */
        .list-row,
        .envelope-row,
        .account-row,
        .monthly-row {
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0.4rem !important;
            padding: 0.65rem !important;
        }

        /* Les boutons d'action côte à côte mais plus petits */
        .actions,
        .row-actions {
            display: flex !important;
            flex-direction: row !important;
            gap: 0.4rem !important;
            width: 100% !important;
        }

        .actions button,
        .row-actions button {
            flex: 1;
            padding: 0.45rem 0.5rem;
            font-size: 0.85rem;
            white-space: nowrap;
        }
    }

</style>