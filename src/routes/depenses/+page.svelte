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

    @media (max-width: 960px) {
        .month-selector {
            display: grid;
            grid-template-columns: repeat(6, minmax(0, 1fr));
            gap: 0.25rem;
        }
    }

    @media (max-width: 720px) {
        .month-selector {
            position: relative;
            display: flex;
            flex-direction: column;
            gap: 0;
            height: 2.35rem;
            overflow: visible;
            z-index: 20;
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