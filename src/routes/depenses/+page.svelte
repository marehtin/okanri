<script>
// @ts-nocheck

    import {
        finances,
        addExpense,
        addIncome
    } from '#lib/calculations/calculations.svelte.js';
    import { eurosToCents,
        formatEuros,
        getEnvelopesProgress} from '#lib/calculations/calculations.js';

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
    /** @type {{ type: 'ok' | 'error', text: string } | null} */
    let feedback = $state(null);

    const yearMonth = $derived(`${year}-${String(month).padStart(2, '0')}`);
    const accounts = $derived(finances.data.accounts);
    const activeEnvelopes = $derived(finances.data.envelopes.filter((env) => !env.archived));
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

    const firstYear = $derived.by(() => {
        let min = currentYear;

        for (const tx of finances.data.transactions) {
            const y = Number(tx.date.slice(0, 4));
            if (Number.isInteger(y) && y > 0 && y < min) min = y;
        }
        for (const ym of Object.keys(finances.data.allocations)) {
            const y = Number(ym.slice(0, 4));
            if (Number.isInteger(y) && y > 0 && y < min) min = y;
        }

        return min;
    });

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
            feedback = {
                type: 'ok',
                text: type === 0 ? 'Dépense ajoutée.' : 'Gain ajouté.'
            };
            label = '';
            amount = '';
        } else {
            feedback = { type: 'error', text: res.error };
        }
    }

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

    <div class="envelopes-grid">
        {#each activeEnvelopes as env (env.id)}
            {@const p = progress[env.id] ?? { disponible: 0, total: 0, pourcentage: 0 }}
            <div class="progress">
                <h3>{env.name}</h3>
                <div class="progress-track">

                    <div
                            class="progress-bar"
                            role="progressbar"
                            aria-valuenow={p.pourcentage}
                            aria-valuemin="0"
                            aria-valuemax="100"
                    >
                        <div
                                class={['progress-fill', { negatif: p.disponible < 0 }]}
                                style:width={`${p.pourcentage}%`}
                        ></div>
                    </div>
                </div>

                <p class={['progress-label', { negatif: p.disponible < 0 }]}>
                    {formatEuros(p.disponible)} disponibles / {formatEuros(p.total)}
                </p>
            </div>
        {/each}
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
        width: 100%;
        height: 12px;
        background: var(--bg-surface);
        border-radius: 999px;
        overflow: hidden;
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

    @media (max-width: 960px) {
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