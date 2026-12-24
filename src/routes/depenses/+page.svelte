<script>
// @ts-nocheck

    import {
        finances,
        addExpense,
        addIncome,
        deleteTransaction,
        applyMonthlyTransactionsIfNeeded,
        createMonthlyTransaction,
        updateMonthlyTransaction,
        deleteMonthlyTransaction
    } from '#lib/calculations/calculations.svelte.js';
    import {
        eurosToCents,
        formatDate,
        formatEuros,
        getEnvelopesProgress
    } from '#lib/calculations/calculations.js';

    const now = new Date();
    const currentYear = now.getFullYear();

    let year = $state(now.getFullYear());
    let month = $state(now.getMonth() + 1); // 1 à 12

    const maxDay = $derived(new Date(year, month, 0).getDate());
    let day = $state(now.getDate());
    $effect(() => {
        if (day > maxDay) day = maxDay;
    });

    let type = $state(0);
    let typeLabel = ["Dépense", "Gain"];
    let compte = $state('');
    let rubrique = $state(''); // '' = répartition auto en mode Gain
    let label = $state('');
    let amount = $state('');
    let isMonthly = $state(false);
    /** @type {{ type: 'ok' | 'error', text: string } | null} */
    let feedback = $state(null);

    const monthlyTransactions = $derived(finances.data.monthlyTransactions ?? []);
    // Édition en ligne d'une transaction mensuelle
    let editingMtId = $state(null);
    let editMtType = $state(0); // 0 = Dépense, 1 = Gain
    let editMtLabel = $state('');
    let editMtAmount = $state('');
    let editMtDay = $state(1);
    let editMtCompte = $state('');
    let editMtRubrique = $state('');
    let mtFeedback = $state(null);

    const yearMonth = $derived(`${year}-${String(month).padStart(2, '0')}`);
    const accounts = $derived(finances.data.accounts);
    const activeEnvelopes = $derived(finances.data.envelopes.filter((env) => !env.archived));
    const normalEnvelopes = $derived(
        activeEnvelopes.filter((env) => !(env.targetAmount != null && env.targetAmount > 0))
    );
    const savingsEnvelopes = $derived(
        activeEnvelopes.filter((env) => env.targetAmount != null && env.targetAmount > 0)
    );

    // @ts-ignore
    const progress = $derived(getEnvelopesProgress(finances.data, yearMonth));

    $effect(() => {
        if (!accounts.some((acc) => String(acc.id) === compte)) {
            compte = accounts[0] ? String(accounts[0].id) : '';
        }
    });

    $effect(() => {
        if (type === 0) {
            if (!activeEnvelopes.some((env) => String(env.id) === rubrique)) {
                rubrique = activeEnvelopes[0] ? String(activeEnvelopes[0].id) : '';
            }
        } else if (rubrique !== '' && !activeEnvelopes.some((env) => String(env.id) === rubrique)) {
            rubrique = '';
        }
    });

    const firstYear = 2023;

    /**
     * @param {{ preventDefault: () => void; }} event
     */
    function handleSubmit(event) {
        event.preventDefault();
        feedback = null;

        const cents = eurosToCents(amount);
        if (cents === null || cents <= 0) {
            feedback = { type: 'error', text: 'Montant invalide (ex. 42,50).' };
            return;
        }

        if (!Number.isInteger(day) || day < 1 || day > maxDay) {
            feedback = { type: 'error', text: `Jour invalide (1 à ${maxDay}).` };
            return;
        }

        if (compte === '') {
            feedback = { type: 'error', text: 'Aucun compte disponible.' };
            return;
        }

        if (type === 0 && rubrique === '') {
            feedback = { type: 'error', text: 'Aucune rubrique active.' };
            return;
        }

        const date = `${yearMonth}-${String(day).padStart(2, '0')}`;
        const accountId = Number(compte);

        const res =
            type === 0
                ? addExpense({ date, label, amount: cents, accountId, envelopeId: Number(rubrique) })
                : addIncome({
                    date,
                    label,
                    amount: cents,
                    accountId,
                    // @ts-ignore
                    envelopeId: rubrique === '' ? null : Number(rubrique)
                });

        if (res.ok) {
            if (isMonthly) {
                const mtType = type === 0 ? 'expense' : 'income';
                const mtEnvelopeId =
                    type === 0 ? Number(rubrique) : rubrique === '' ? null : Number(rubrique);

                const mtRes = createMonthlyTransaction({
                    type: mtType,
                    label,
                    amount: cents,
                    day,
                    accountId,
                    envelopeId: mtEnvelopeId
                });

                if (mtRes.ok) {
                    const mt = finances.data.monthlyTransactions.find((m) => m.id === mtRes.id);
                    if (mt) mt.lastAppliedMonth = yearMonth;

                    const createdTx = finances.data.transactions.find((tx) => tx.id === res.id);
                    if (createdTx) createdTx.monthlyTransactionId = mtRes.id;

                    applyMonthlyTransactionsIfNeeded();
                }
            }

            feedback = {
                type: 'ok',
                text: type === 0 ? 'Dépense ajoutée.' : 'Gain ajouté.'
            };
            label = '';
            amount = '';
            isMonthly = false;
        } else {
            feedback = { type: 'error', text: res.error };
        }
    }

    function centsToInput(cents) {
        if (cents == null) return '';
        const euros = cents / 100;
        return Number.isInteger(euros) ? String(euros) : euros.toFixed(2).replace('.', ',');
    }

    function startEditMonthly(mt) {
        editingMtId = mt.id;
        editMtType = mt.type === 'expense' ? 0 : 1;
        editMtLabel = mt.label;
        editMtAmount = centsToInput(mt.amount);
        editMtDay = mt.day;
        editMtCompte = String(mt.accountId);
        editMtRubrique = mt.envelopeId === null ? '' : String(mt.envelopeId);
        mtFeedback = null;
    }

    function cancelEditMonthly() {
        editingMtId = null;
    }

    function handleSaveMonthly(event, id) {
        event.preventDefault();
        mtFeedback = null;

        const cents = eurosToCents(editMtAmount);
        if (cents === null || cents <= 0) {
            mtFeedback = { type: 'error', text: 'Montant invalide (ex. 42,50).' };
            return;
        }

        const dayNum = Number(editMtDay);
        if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) {
            mtFeedback = { type: 'error', text: 'Jour invalide (1 à 31).' };
            return;
        }

        if (editMtType === 0 && editMtRubrique === '') {
            mtFeedback = { type: 'error', text: 'Choisissez une rubrique pour une dépense.' };
            return;
        }

        const fromYearMonth = `${year}-${String(month).padStart(2, '0')}`;

        const res = updateMonthlyTransaction(
            id,
            {
                type: editMtType === 0 ? 'expense' : 'income',
                label: editMtLabel,
                amount: cents,
                day: dayNum,
                accountId: Number(editMtCompte),
                envelopeId: editMtType === 0 ? Number(editMtRubrique) : editMtRubrique === '' ? null : Number(editMtRubrique)
            },
            fromYearMonth
        );

        if (res.ok) {
            editingMtId = null;
            mtFeedback = {
                type: 'ok',
                text: `Transaction mensuelle mise à jour à partir de ${fromYearMonth}.`
            };
        } else {
            mtFeedback = { type: 'error', text: res.error };
        }
        if (res.ok) {
            editingMtId = null;
            mtFeedback = {
                type: 'ok',
                text: 'Transaction mensuelle mise à jour (effectif pour les prochaines applications).'
            };
        } else {
            mtFeedback = { type: 'error', text: res.error };
        }
    }

    function handleDeleteMonthly(id) {
        mtFeedback = null;
        const res = deleteMonthlyTransaction(id);
        if (res.ok) {
            if (editingMtId === id) editingMtId = null;
            mtFeedback = { type: 'ok', text: 'Transaction mensuelle supprimée.' };
        } else {
            mtFeedback = { type: 'error', text: res.error };
        }
    }

    const transactionsByEnvelope = $derived.by(() => {
        /** @type {Record<number, Array<{ txId: number, date: string, type: 'income' | 'expense', label: string, amount: number, isSplit: boolean, accountName: string }>>} */
        const grouped = {};

        for (const env of activeEnvelopes) {
            grouped[env.id] = [];
        }

        const accountNames = new Map(accounts.map((a) => [a.id, a.name]));

        for (const tx of finances.data.transactions) {
            if (!tx.date.startsWith(yearMonth)) continue;
            const accountName = accountNames.get(tx.accountId) ?? 'Compte inconnu';

            if (tx.type === 'expense') {
                if (grouped[tx.envelopeId]) {
                    grouped[tx.envelopeId].push({
                        txId: tx.id,
                        date: tx.date,
                        type: 'expense',
                        label: tx.label,
                        amount: tx.amount,
                        isSplit: false,
                        accountName
                    });
                }
            } else if (tx.type === 'income') {
                if (Array.isArray(tx.splits)) {
                    for (const split of tx.splits) {
                        if (grouped[split.envelopeId]) {
                            grouped[split.envelopeId].push({
                                txId: tx.id,
                                date: tx.date,
                                type: 'income',
                                label: tx.label,
                                amount: split.amount,
                                isSplit: true,
                                accountName
                            });
                        }
                    }
                } else if (grouped[tx.envelopeId]) {
                    grouped[tx.envelopeId].push({
                        txId: tx.id,
                        date: tx.date,
                        type: 'income',
                        label: tx.label,
                        amount: tx.amount,
                        isSplit: false,
                        accountName
                    });
                }
            }
        }

        // Tri du plus récent au plus ancien dans chaque rubrique
        for (const list of Object.values(grouped)) {
            list.sort((a, b) => b.date.localeCompare(a.date) || b.txId - a.txId);
        }

        return grouped;
    });

    /**
     * @param {number} txId
     */
    function handleDeleteTransaction(txId) {
        feedback = null;
        const res = deleteTransaction(txId);
        if (res.ok) {
            feedback = { type: 'ok', text: 'Opération supprimée.' };
        } else {
            feedback = { type: 'error', text: res.error };
        }
    }
    const accountColors = [
        'var(--text-accentbis)', // Compte 1 (couleur actuelle)
        '#3b82f6',               // Compte 2 (bleu)
        '#f59e0b',               // Compte 3 (ambre)
        '#10b981',               // Compte 4 (émeraude)
        '#8b5cf6'                // Compte 5 (violet)
    ];

    function getAccountColor(accountId) {
        const idx = accounts.findIndex((a) => a.id === accountId);
        return accountColors[(idx >= 0 ? idx : 0) % accountColors.length];
    }

    // Répartition cumulée par compte bancaire pour chaque enveloppe (jusqu'à la fin de yearMonth)
    const breakdownByEnvelope = $derived.by(() => {
        const cutoff = `${yearMonth}-31`;
        /** @type {Record<number, Record<number, number>>} */
        const map = {};

        for (const tx of finances.data.transactions ?? []) {
            if (tx.date > cutoff) continue;
            const accId = tx.accountId;

            if (tx.type === 'expense' && tx.envelopeId != null) {
                map[tx.envelopeId] ??= {};
                map[tx.envelopeId][accId] = (map[tx.envelopeId][accId] ?? 0) - tx.amount;
            } else if (tx.type === 'income') {
                if (Array.isArray(tx.splits)) {
                    for (const s of tx.splits) {
                        map[s.envelopeId] ??= {};
                        map[s.envelopeId][accId] = (map[s.envelopeId][accId] ?? 0) + s.amount;
                    }
                } else if (tx.envelopeId != null) {
                    map[tx.envelopeId] ??= {};
                    map[tx.envelopeId][accId] = (map[tx.envelopeId][accId] ?? 0) + tx.amount;
                }
            }
        }

        /** @type {Record<number, Array<{ accountId: number, name: string, amount: number, color: string }>>} */
        const result = {};
        for (const [envIdStr, accMap] of Object.entries(map)) {
            const envId = Number(envIdStr);
            result[envId] = Object.entries(accMap)
                .map(([accIdStr, amount]) => {
                    const accountId = Number(accIdStr);
                    const acc = accounts.find((a) => a.id === accountId);
                    return {
                        accountId,
                        name: acc?.name ?? `Compte ${accountId}`,
                        amount,
                        color: getAccountColor(accountId)
                    };
                })
                .filter((seg) => seg.amount > 0);
        }
        return result;
    });

</script>
<svelte:head>
    <title>Dépenses — OKANRI</title>
</svelte:head>
<div class="container">
    <div class="date-selector">
        <div class="year-selector">
            <select bind:value={year} aria-label="Sélectionner l'année">
                {#each Array.from({ length: currentYear - firstYear + 1 }, (_, i) => currentYear - i) as y (y)}
                    <option value={y}>{y}</option>
                {/each}
            </select>
        </div>
        <div class="month-selector">
            <button class="monthButton" class:selected={month===1} onclick={() => (month = 1)}>Janvier</button>
            <button class="monthButton" class:selected={month===2} onclick={() => (month = 2)}>Février</button>
            <button class="monthButton" class:selected={month===3} onclick={() => (month = 3)}>Mars</button>
            <button class="monthButton" class:selected={month===4} onclick={() => (month = 4)}>Avril</button>
            <button class="monthButton" class:selected={month===5} onclick={() => (month = 5)}>Mai</button>
            <button class="monthButton" class:selected={month===6} onclick={() => (month = 6)}>Juin</button>
            <button class="monthButton" class:selected={month===7} onclick={() => (month = 7)}>Juillet</button>
            <button class="monthButton" class:selected={month===8} onclick={() => (month = 8)}>Août</button>
            <button class="monthButton" class:selected={month===9} onclick={() => (month = 9)}>Septembre</button>
            <button class="monthButton" class:selected={month===10} onclick={() => (month = 10)}>Octobre</button>
            <button class="monthButton" class:selected={month===11} onclick={() => (month = 11)}>Novembre</button>
            <button class="monthButton" class:selected={month===12} onclick={() => (month = 12)}>Décembre</button>

        </div>
    </div>
    <form class="depense" onsubmit={handleSubmit}>
        <h3>Ajouter {type === 0 ? 'une dépense' : 'un gain'}</h3>

        <div class="depense-grid">
            <div class="field">
                <label for="type">Type</label>
                <select
                        id="type"
                        bind:value={type}
                        aria-label="Sélectionner gain ou dépense"
                        onchange={() => {
						if (type === 1) rubrique = '';
					}}
                >
                    <option value={0}>{typeLabel[0]}</option>
                    <option value={1}>{typeLabel[1]}</option>
                </select>
            </div>

            <div class="field">
                <label for="compte">Compte</label>
                <select id="compte" bind:value={compte} disabled={accounts.length === 0}>
                    {#each accounts as acc (acc.id)}
                        <option value={String(acc.id)}>{acc.name}</option>
                    {/each}
                </select>
            </div>

            <div class="field field-rubrique">
                <label for="rubrique">Rubrique</label>
                <select
                        id="rubrique"
                        bind:value={rubrique}
                        disabled={type === 0 && activeEnvelopes.length === 0}
                >
                    {#if type === 1}
                        <option value="">Répartition automatique</option>
                    {/if}
                    {#each activeEnvelopes as env (env.id)}
                        <option value={String(env.id)}>{env.name}</option>
                    {/each}
                </select>
            </div>

            <div class="field field-libelle">
                <label for="libelle">Libellé</label>
                <input
                        id="libelle"
                        type="text"
                        required
                        placeholder={type === 0 ? 'ex. Courses' : 'ex. Salaire'}
                        bind:value={label}
                />
            </div>

            <div class="field">
                <label for="montant">Montant (€)</label>
                <input
                        id="montant"
                        type="text"
                        inputmode="decimal"
                        placeholder="ex. 42,50"
                        required
                        bind:value={amount}
                />
            </div>

            <div class="field field-jour">
                <label for="jour">Jour</label>
                <input
                        id="jour"
                        type="number"
                        min="1"
                        max={maxDay}
                        step="1"
                        inputmode="numeric"
                        required
                        bind:value={day}
                />
            </div>

        </div>

        <label class="checkbox-field">
            <input type="checkbox" bind:checked={isMonthly} />
            <span>Répéter chaque mois (le {day})</span>
        </label>

        <button
                type="submit"
                class="btn-submit"
                class:gain={type === 1}
                disabled={accounts.length === 0 || (type === 0 && activeEnvelopes.length === 0)}
        >
            Ajouter
        </button>
        {#if feedback}
            <p class="feedback" class:error={feedback.type === 'error'} role="status">
                {feedback.text}
            </p>
        {/if}
    </form>

    {#snippet envelopeCard(env, isSavings = false)}
        {@const p = progress[env.id] ?? { disponible: 0, total: 0, pourcentage: 0 }}
        {@const items = transactionsByEnvelope[env.id] ?? []}
        {@const goalReached = isSavings && (p.total > 0 ? p.disponible >= p.total : p.pourcentage >= 100)}
        {@const segments = breakdownByEnvelope[env.id] ?? []}
        {@const totalPositive = segments.reduce((sum, s) => sum + s.amount, 0)}
        <div class={['progress', { epargne: isSavings, 'goal-reached': goalReached }]}>
            <div class="progress-head">
                <h3>{env.name}</h3>
                <div class="badges">
                    {#if goalReached}
                        <span class="badge-objectif">Objectif atteint</span>
                    {:else if isSavings}
                        <span class="badge-epargne">Épargne</span>
                    {/if}
                </div>
            </div>
            <div class="progress-track">
                <div
                        class="progress-bar"
                        role="progressbar"
                        aria-valuenow={p.pourcentage}
                        aria-valuemin="0"
                        aria-valuemax="100"
                >
                    {#if p.disponible > 0 && totalPositive > 0 && isSavings}
                        {#each segments as seg (seg.accountId)}
                            {@const widthPct = (seg.amount / totalPositive) * p.pourcentage}
                            <div
                                    class="progress-segment"
                                    style:width={`${widthPct}%`}
                                    style:background={seg.color}
                                    title={`${seg.name} : ${formatEuros(seg.amount)}`}
                            ></div>
                        {/each}
                    {:else}
                        <div
                                class={['progress-fill', { negatif: p.disponible < 0, epargne: isSavings }]}
                                style:width={`${p.pourcentage}%`}
                        ></div>
                    {/if}
                </div>
            </div>

            <p class={['progress-label', { negatif: p.disponible < 0 }]}>
                {formatEuros(p.disponible)} disponibles / {formatEuros(p.total)}
            </p>

            {#if isSavings && segments.length > 0}
                <div class="account-legend">
                    {#each segments as seg (seg.accountId)}
                        <span class="legend-item">
                            <span class="legend-dot" style:background={seg.color}></span>
                            {seg.name} : {formatEuros(seg.amount)}
                            ({Math.round((seg.amount / totalPositive) * 100)} %)
                        </span>
                    {/each}
                </div>
            {/if}

            {#if items.length === 0}
                <p class="empty">Aucune opération ce mois-ci.</p>
            {:else}
                <ul class="tx-list">
                    {#each items as item (`${item.txId}-${item.type}-${item.isSplit}`)}
                        <li class="tx-row">
                            <div class="tx-info">
                            <span class="tx-label">
                                {item.label || (item.type === 'expense' ? 'Dépense' : 'Gain')}
                                {#if item.isSplit}
                                    <span class="badge-split">Réparti</span>
                                {/if}
                            </span>
                                <span class="tx-meta">
                                {formatDate(item.date)} · {item.accountName}
                            </span>
                            </div>

                            <span class={['tx-amount', { income: item.type === 'income', expense: item.type === 'expense' }]}>
                            {item.type === 'income' ? '+' : '−'} {formatEuros(item.amount)}
                        </span>

                            <button
                                    type="button"
                                    class="btn-delete"
                                    title="Supprimer cette opération"
                                    onclick={() => handleDeleteTransaction(item.txId)}
                            >
                                ×
                            </button>
                        </li>
                    {/each}
                </ul>
            {/if}
        </div>
    {/snippet}

    <!-- Enveloppes normales -->
    {#if normalEnvelopes.length > 0}
        <div class="envelopes-group">
            <h3 class="group-title">Budgets mensuels</h3>
            <div class="envelopes-grid">
                {#each normalEnvelopes as env (env.id)}
                    {@render envelopeCard(env, false)}
                {/each}
            </div>
        </div>
    {/if}

    <!-- Enveloppes d'épargne -->
    {#if savingsEnvelopes.length > 0}
        <div class="envelopes-group">
            <h3 class="group-title epargne">Épargnes & objectifs</h3>
            <div class="envelopes-grid">
                {#each savingsEnvelopes as env (env.id)}
                    {@render envelopeCard(env, true)}
                {/each}
            </div>
        </div>
    {/if}

    <div class="monthly-section">
        <h3>Transactions mensuelles</h3>

        {#if mtFeedback}
            <p class="feedback" class:error={mtFeedback.type === 'error'} role="status">
                {mtFeedback.text}
            </p>
        {/if}

        <div class="monthly-list">
            {#each monthlyTransactions as mt (mt.id)}
                {const accName = $derived(accounts.find((a) => a.id === mt.accountId)?.name ?? '—')}
                {const envName = $derived(
                    mt.envelopeId === null
                        ? 'Répartition auto'
                        : (finances.data.envelopes.find((e) => e.id === mt.envelopeId)?.name ?? '—')
                )}
                {#if editingMtId === mt.id}
                    <form class="monthly-row editing" onsubmit={(e) => handleSaveMonthly(e, mt.id)}>
                        <div class="field">
                            <label for={`mt-type-${mt.id}`}>Type</label>
                            <select
                                    id={`mt-type-${mt.id}`}
                                    bind:value={editMtType}
                                    onchange={() => {
								if (editMtType === 1) editMtRubrique = '';
								else if (editMtRubrique === '' && activeEnvelopes[0]) {
									editMtRubrique = String(activeEnvelopes[0].id);
								}
							}}
                            >
                                <option value={0}>Dépense</option>
                                <option value={1}>Gain</option>
                            </select>
                        </div>

                        <div class="field">
                            <label for={`mt-label-${mt.id}`}>Libellé</label>
                            <input id={`mt-label-${mt.id}`} type="text" required bind:value={editMtLabel} />
                        </div>

                        <div class="field">
                            <label for={`mt-amount-${mt.id}`}>Montant (€)</label>
                            <input
                                    id={`mt-amount-${mt.id}`}
                                    type="text"
                                    inputmode="decimal"
                                    required
                                    bind:value={editMtAmount}
                            />
                        </div>

                        <div class="field field-jour">
                            <label for={`mt-day-${mt.id}`}>Jour</label>
                            <input
                                    id={`mt-day-${mt.id}`}
                                    type="number"
                                    min="1"
                                    max="31"
                                    step="1"
                                    required
                                    bind:value={editMtDay}
                            />
                        </div>

                        <div class="field">
                            <label for={`mt-acc-${mt.id}`}>Compte</label>
                            <select id={`mt-acc-${mt.id}`} bind:value={editMtCompte}>
                                {#each accounts as acc (acc.id)}
                                    <option value={String(acc.id)}>{acc.name}</option>
                                {/each}
                            </select>
                        </div>

                        <div class="field">
                            <label for={`mt-env-${mt.id}`}>Rubrique</label>
                            <select id={`mt-env-${mt.id}`} bind:value={editMtRubrique}>
                                {#if editMtType === 1}
                                    <option value="">Répartition automatique</option>
                                {/if}
                                {#each activeEnvelopes as env (env.id)}
                                    <option value={String(env.id)}>{env.name}</option>
                                {/each}
                            </select>
                        </div>

                        <div class="monthly-actions">
                            <button type="submit" class="btn-small primary">Enregistrer</button>
                            <button type="button" class="btn-small" onclick={cancelEditMonthly}>Annuler</button>
                        </div>
                    </form>
                {:else}
                    <div class="monthly-row">
                        <div class="monthly-info">
                            <span class="monthly-label">{mt.label}</span>
                            <span class="monthly-meta">
							<span class={['monthly-badge', { gain: mt.type === 'income' }]}>
								{mt.type === 'income' ? 'Gain' : 'Dépense'}
							</span>
							Le {mt.day} · {accName} · {envName}
						</span>
                        </div>

                        <span class={['monthly-amount', { gain: mt.type === 'income' }]}>
						{mt.type === 'income' ? '+' : '-'}{formatEuros(mt.amount)}
					</span>

                        <div class="monthly-actions">
                            <button type="button" class="btn-small" onclick={() => startEditMonthly(mt)}>
                                Modifier
                            </button>
                            <button
                                    type="button"
                                    class="btn-small danger"
                                    onclick={() => handleDeleteMonthly(mt.id)}
                            >
                                Supprimer
                            </button>
                        </div>
                    </div>
                {/if}
            {:else}
                <p class="empty">Aucune transaction mensuelle enregistrée.</p>
            {/each}
        </div>
    </div>

</div>

<style>
    .container {
        gap: 1.75rem;
        font-family: 'Jura', system-ui, sans-serif;
    }

    .date-selector {
        display: grid;
    }

    .year-selector {
        display: flex;
        justify-content: flex-end;
    }

    .year-selector select {
        background: var(--color-primary);
        color: var(--bg-surface);
        border: none;
        border-radius: 10px;
        padding: 0.45rem 1rem;
        font-family: inherit;
        font-size: 1.35rem;
        font-weight: 700;
        cursor: pointer;
        margin: 1rem;
    }

    .year-selector select:hover,
    .year-selector select:focus {
        background: var(--color-accent);
        outline: none;
    }

    .year-selector select option {
        background: var(--color-primary);
        color: var(--bg-surface);
    }

    .year-selector select option:checked {
        background: var(--text-accentbis);
        color: var(--bg-surface);
    }


    .month-selector {
        display: flex;
        justify-content: space-between;
        gap: 0.15rem;
    }

    .monthButton {
        display: block;
        flex: 1 1 auto;
        background: var(--color-primary);
        margin: 0;
        padding: 0.25rem 0.5rem;
        border: none;
        border-radius: 5px;
        color: var(--bg-surface);
        font-family: inherit;
        font-size: 1rem;
        font-weight: 600;
        text-align: center;
        text-decoration: none;
        white-space: nowrap;
        cursor: pointer;
        transition: background 0.3s ease;
    }

    .monthButton:hover {
        background: var(--color-accent);
    }

    .monthButton:active {
        transform: scale(0.95);
    }

    .monthButton.selected {
        background: var(--text-accentbis);
    }

    .depense{
        display: flex;
        flex-direction: column;
        background: var(--bg-highlight);
        border-radius: 8px;
        margin: 1rem auto;
        padding: 1rem;
        justify-content: center;
        gap: 1.25rem;
    }

    .depense-grid {
        display: grid;
        grid-template-columns: repeat(6, 1fr);
        text-align: center;
        gap: 0.75rem;
    }

    .field label {
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 0.9rem;
        font-weight: 700;
        color: var(--text-primary);
    }

    .field input,
    .field select {
        width: 100%;
        height: 2.35rem;
        padding: 0.35rem 0.55rem;
        border: 1.5px solid var(--border-soft);
        border-radius: 6px;
        background: var(--bg-surface);
        color: var(--text-primary);
        font-family: system-ui, sans-serif;
        font-size: 0.92rem;
        font-variant-numeric: tabular-nums;
    }

    .field input:focus,
    .field select:focus {
        outline: none;
        border-color: var(--border-strong);
    }

    .field-jour input {
        text-align: center;
    }

    .btn-submit {
        height: 2.35rem;
        padding: 0 1.1rem;
        border: none;
        border-radius: 6px;
        background: var(--color-primary);
        color: var(--bg-surface);
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 1rem;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
        transition: background 0.2s ease, opacity 0.2s ease;
    }

    .btn-submit:hover:not(:disabled) {
        background: var(--color-accent);
    }

    .btn-submit.gain:hover:not(:disabled) {
        background: var(--text-accentbis);
    }

    .btn-submit:active:not(:disabled) {
        transform: scale(0.97);
    }

    .btn-submit:disabled {
        opacity: 0.45;
        cursor: not-allowed;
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

    .envelopes-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.55rem;
    }

    .progress {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        background: var(--bg-highlight);
        padding: 0.75rem;
        border-radius: 8px;

    }

    .progress-bar {
        display: flex;
        width: 100%;
        height: 12px;
        background: var(--bg-surface);
        border-radius: 999px;
        overflow: hidden;
    }

    .progress-segment {
        height: 100%;
        transition: width 0.25s ease;
    }

    .account-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem 0.75rem;
        justify-content: flex-end;
        font-size: 0.76rem;
        color: var(--text-primary);
        opacity: 0.85;
        font-variant-numeric: tabular-nums;
    }

    .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
    }

    .legend-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
    }

    .progress-fill {
        height: 100%;
        background: var(--text-accentbis);
        border-radius: 999px;
        transition: width 0.25s ease;
    }

    .progress-fill.negatif {
        background: var(--color-accent);
    }
    .progress-label {
        margin: 0;
        text-align: right;
        font-size: 0.88rem;
        color: var(--text-primary);
        font-variant-numeric: tabular-nums;
    }

    .progress-label.negatif {
        color: var(--text-accent);
    }
    .checkbox-field {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-family: system-ui, sans-serif;
        font-size: 0.92rem;
        color: var(--text-primary);
        cursor: pointer;
    }

    .checkbox-field input[type='checkbox'] {
        width: 1.1rem;
        height: 1.1rem;
        accent-color: var(--color-primary);
        cursor: pointer;
    }

    .monthly-section {
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
        background: var(--bg-highlight);
        border-radius: 8px;
        margin: 1.25rem auto 0;
        padding: 1rem;
    }

    .monthly-section h3 {
        margin: 0;
    }

    .monthly-list {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    .monthly-row {
        display: grid;
        grid-template-columns: 1fr auto auto;
        gap: 0.75rem 1rem;
        align-items: center;
        padding: 0.65rem 0.85rem;
        background: var(--bg-surface);
        border: 1.5px solid var(--border-soft);
        border-radius: 8px;
    }

    .monthly-row.editing {
        grid-template-columns: repeat(6, 1fr);
        border-color: var(--border-strong);
    }

    .monthly-row.editing .monthly-actions {
        grid-column: 1 / -1;
        justify-content: flex-end;
    }

    .monthly-info {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        min-width: 0;
    }

    .monthly-label {
        font-weight: 700;
        color: var(--text-primary);
    }

    .monthly-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.4rem;
        font-family: system-ui, sans-serif;
        font-size: 0.84rem;
        color: var(--text-primary);
        opacity: 0.8;
    }

    .monthly-badge {
        padding: 0.1rem 0.45rem;
        border-radius: 999px;
        background: var(--color-accent);
        color: var(--bg-surface);
        font-size: 0.72rem;
        font-weight: 700;
    }

    .monthly-badge.gain {
        background: var(--text-accentbis);
    }

    .monthly-amount {
        font-family: system-ui, sans-serif;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: var(--text-accent);
        white-space: nowrap;
    }

    .monthly-amount.gain {
        color: var(--text-accentbis);
    }

    .monthly-actions {
        display: flex;
        gap: 0.4rem;
    }

    .btn-small {
        height: 2.1rem;
        padding: 0 0.75rem;
        border: 1.5px solid var(--border-soft);
        border-radius: 6px;
        background: transparent;
        color: var(--text-primary);
        font-family: 'Jura', system-ui, sans-serif;
        font-size: 0.86rem;
        font-weight: 700;
        cursor: pointer;
    }

    .btn-small.primary {
        border: none;
        background: var(--color-primary);
        color: var(--bg-surface);
    }

    .btn-small.danger {
        border-color: var(--text-accent);
        color: var(--text-accent);
    }

    .empty {
        margin: 0;
        font-family: system-ui, sans-serif;
        font-size: 0.9rem;
        font-style: italic;
        opacity: 0.65;
    }

    .tx-list {
        list-style: none;
        margin: 0.5rem 0 0;
        padding: 0.5rem 0 0;
        border-top: 1px solid var(--border-soft);
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .tx-row {
        display: grid;
        grid-template-columns: 1fr auto auto;
        align-items: center;
        gap: 0.5rem;
        padding: 0.25rem 0;
        font-family: system-ui, sans-serif;
        font-size: 0.84rem;
    }

    .tx-info {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .tx-label {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        font-weight: 600;
        color: var(--text-primary);
    }

    .tx-meta {
        font-size: 0.72rem;
        color: var(--text-muted);
    }

    .badge-split {
        padding: 0 0.3rem;
        border-radius: 4px;
        background: var(--bg-surface);
        color: var(--text-muted);
        font-size: 0.65rem;
        font-weight: 600;
    }

    .tx-amount {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .tx-amount.income {
        color: var(--text-accentbis);
    }

    .tx-amount.expense {
        color: var(--text-accent);
    }

    .btn-delete {
        padding: 0.15rem 0.35rem;
        border: none;
        border-radius: 4px;
        background: transparent;
        color: var(--text-muted);
        font-family: system-ui, sans-serif;
        font-size: 0.78rem;
        cursor: pointer;
        transition: color 0.15s ease, background 0.15s ease;
    }

    .btn-delete:hover {
        color: var(--text-accent);
        background: rgba(154, 15, 67, 0.08);
    }

    .empty {
        margin: 0.4rem 0 0;
        padding-top: 0.45rem;
        border-top: 1px solid var(--border-soft);
        font-family: system-ui, sans-serif;
        font-size: 0.8rem;
        font-style: italic;
        color: var(--text-muted);
    }

    .envelopes-group {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
        margin-top: 1.25rem;
    }

    .group-title {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 800;
        color: var(--text-primary);
    }

    .progress-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
    }

    .progress-head h3 {
        margin: 0;
    }

    /* Style spécial pour les cartes d'épargne */
    .badges {
        display: flex;
        align-items: center;
        gap: 0.35rem;
    }

    .badge-objectif {
        padding: 0.12rem 0.5rem;
        border-radius: 999px;
        background: var(--text-accent);
        color: var(--bg-surface);
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.02em;
        white-space: nowrap;
    }

    .badge-epargne {
        padding: 0.12rem 0.5rem;
        border-radius: 999px;
        background: var(--text-accent);
        color: var(--bg-surface);
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.02em;
        white-space: nowrap;
    }

    @media (max-width: 960px) {
        .monthly-row.editing {
            grid-template-columns: repeat(3, 1fr);
        }
        .month-selector {
            display: grid;
            grid-template-columns: repeat(6, minmax(0, 1fr));
            gap: 0.25rem;
        }

        .depense-grid{
            grid-template-columns: repeat(3, 1fr);
        }

        .envelopes-grid {
            grid-template-columns: repeat(2, 1fr);
        }
    }

    @media (max-width: 720px) {

        .monthly-row,
        .monthly-row.editing {
            grid-template-columns: 1fr;
            align-items: stretch;
        }

        .monthly-actions {
            justify-content: flex-end;
        }

        .envelopes-grid {
            grid-template-columns: repeat(1, 1fr);
        }

        .depense-grid{
            grid-template-columns: 1fr;
        }

        .month-selector {
            position: relative;
            display: flex;
            flex-direction: column;
            gap: 0;
            height: 2.35rem;
            overflow: visible;
            z-index: 20;
        }

        .year-selector {
            margin: 1rem auto;
        }

        .month-selector:hover,
        .month-selector:focus-within {
            filter: drop-shadow(0 6px 12px rgba(43, 44, 80, 0.2));
        }

        .monthButton {
            display: none;
            flex: 0 0 auto;
            width: 100%;
            min-height: 2.35rem;
            padding: 0.45rem 0.9rem;
            border-radius: 0;
            border-top: 1px solid rgba(255, 255, 255, 0.16);
            text-align: left;
            transition: background 0.2s ease;
        }

        .monthButton:hover,
        .monthButton:active {
            transform: none;
        }

        .monthButton.selected {
            display: flex;
            justify-content: space-between;
            align-items: center;
            order: -1;
            border-top: none;
            border-radius: 5px;
        }

        .monthButton.selected::after {
            content: '▾';
            font-size: 0.9rem;
            transition: transform 0.2s ease;
        }

        .month-selector:hover .monthButton,
        .month-selector:focus-within .monthButton {
            display: flex;
            align-items: center;
        }

        .month-selector:hover .monthButton.selected,
        .month-selector:focus-within .monthButton.selected {
            justify-content: space-between;
            border-radius: 5px 5px 0 0;
        }

        .month-selector:hover .monthButton.selected::after,
        .month-selector:focus-within .monthButton.selected::after {
            transform: rotate(180deg);
        }

        .monthButton:last-child:not(.selected),
        .month-selector:has(.monthButton:last-child.selected) .monthButton:nth-last-child(2) {
            border-radius: 0 0 5px 5px;
        }
    }

</style>