<script>
    const now = new Date();
    let year = $state(now.getFullYear());
    let month = $state(now.getMonth() + 1); // 1 à 12

</script>
<svelte:head>
    <title>Dépenses — OKANRI</title>
</svelte:head>
<div class="container">
    <div class="date-selector">
        <div class="year-selector">
           2026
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
</div>

<style>
    .container {
        gap: 1.75rem;
        font-family: 'Jura', system-ui, sans-serif;
    }

    .date-selector {
        display: grid;
    }

    .month-selector {
        display: flex;
        justify-content: space-between;
        gap: 0.15rem;
    }

    .monthButton {
        display: block;
        width: 100%;
        background: var(--color-primary);
        margin: 0 auto;
        padding: 0.25rem 0.75rem;
        border: none;
        border-radius: 5px;
        color: var(--bg-surface);
        font-size: 1rem;
        font-weight: 600;
        text-align: center;
        text-decoration: none;
        transition: width 0.3s ease, background 0.3s ease;
    }

    .monthButton:hover {
        width: 95%;
        background: var(--color-accent);
    }

    .monthButton:active {
        transform: scale(0.95);
    }

    .monthButton.selected {
        background: var(--text-accentbis);
    }

    @media (max-width: 900px) {
        .container {
        }
    }

</style>