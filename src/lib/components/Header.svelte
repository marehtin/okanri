<script>
	import { page } from '$app/state';
	import { exportJson, importJsonText } from '#lib/calculations/calculations.svelte.js';

	let menuOuvert = $state(false);
	/** @type {HTMLInputElement | null} */
	let fileInput = $state(null);
	/** @type {{ type: 'ok' | 'error', text: string } | null} */
	let feedback = $state(null);
	/** @type {ReturnType<typeof setTimeout> | null} */
	let feedbackTimer = null;

	const liens = [
		{ href: '/', label: 'Accueil' },
		{ href: '/depenses', label: 'Dépenses' },
		{ href: '/repartition', label: 'Répartition' }
	];

	function fermerMenu() {
		menuOuvert = false;
	}

	/**
	 * @param {'ok' | 'error'} type
	 * @param {string} text
	 */
	function showFeedback(type, text) {
		feedback = { type, text };
		if (feedbackTimer) clearTimeout(feedbackTimer);
		feedbackTimer = setTimeout(() => {
			feedback = null;
		}, 3500);
	}

	function handleExport() {
		exportJson();
		showFeedback('ok', 'Export JSON téléchargé.');
		fermerMenu();
	}

	function triggerImport() {
		fileInput?.click();
	}

	/**
	 * @param {Event} event
	 */
	async function handleFileChange(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0];
		if (!file) return;

		try {
			const text = await file.text();
			const res = importJsonText(text);
			if (res.ok) {
				showFeedback('ok', 'Données importées avec succès.');
			} else {
				// @ts-ignore
				showFeedback('error', res.error);
			}
		} catch {
			showFeedback('error', 'Impossible de lire le fichier JSON.');
		} finally {
			// Permet de réimporter le même fichier si besoin
			input.value = '';
			fermerMenu();
		}
	}
</script>

<header>
	<div class="header-inner">
		<button
				type="button"
				class="menu-toggle"
				aria-label={menuOuvert ? 'Fermer' : 'Ouvrir'}
				aria-expanded={menuOuvert}
				aria-controls="navigation-principale"
				onclick={() => (menuOuvert = !menuOuvert)}
		>
			{menuOuvert ? '✕' : '☰'}
		</button>

		<nav id="navigation-principale" class:ouvert={menuOuvert}>
			{#each liens as lien}
				<a
						href={lien.href}
						class:actif={page.url.pathname === lien.href}
						onclick={fermerMenu}
				>
					{lien.label}
				</a>
			{/each}

			<div class="nav-actions">
				<button type="button" class="btn-nav" onclick={triggerImport}>
					Importer
				</button>
				<button type="button" class="btn-nav" onclick={handleExport}>
					Exporter
				</button>
				<input
						bind:this={fileInput}
						type="file"
						accept=".json,application/json"
						class="hidden-input"
						onchange={handleFileChange}
				/>
			</div>
		</nav>

		<a href="/" class="logo" onclick={fermerMenu}>OKANRI</a>
	</div>

	{#if feedback}
		<div class={['nav-toast', { error: feedback.type === 'error' }]} role="status">
			{feedback.text}
		</div>
	{/if}
</header>

<style>
	header {
		position: relative;
		width: 100%;
		background: var(--bg-header);
		border-bottom: 1px solid var(--color-accent);
		color: var(--bg-surface);
		padding-left: 3.5rem;
		padding-right: 3.5rem;
	}

	.header-inner {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 2.5rem;
		padding: 0.5rem;
	}

	nav {
		display: flex;
		align-items: center;
	}

	nav a {
		color: var(--bg-surface);
		font-size: 1.05rem;
		white-space: nowrap;
		transition: opacity 0.15s ease, color 0.15s ease;
		margin: 1rem;
		text-decoration: none;
	}

	nav a:hover {
		opacity: 0.65;
		color: var(--text-accent);
	}

	nav a.actif {
		font-weight: 700;
		text-decoration-thickness: 2px;
	}

	.nav-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-left: 0.75rem;
	}

	.btn-nav {
		padding: 0.35rem 0.75rem;
		border: 1.5px solid var(--bg-surface);
		border-radius: 6px;
		background: transparent;
		color: var(--bg-surface);
		font-family: inherit;
		font-size: 0.9rem;
		font-weight: 600;
		white-space: nowrap;
		cursor: pointer;
		transition: background 0.15s ease, color 0.15s ease, opacity 0.15s ease;
	}

	.btn-nav:hover {
		background: var(--bg-surface);
		color: var(--bg-header);
	}

	.hidden-input {
		display: none;
	}

	.nav-toast {
		position: absolute;
		top: calc(100% + 0.5rem);
		right: 3.5rem;
		padding: 0.5rem 0.9rem;
		border-radius: 6px;
		background: var(--bg-header);
		color: var(--bg-surface);
		border: 1.5px solid var(--text-accentbis, #4caf50);
		font-family: system-ui, sans-serif;
		font-size: 0.85rem;
		font-weight: 600;
		z-index: 60;
	}

	.nav-toast.error {
		border-color: var(--text-accent);
		color: var(--text-accent);
		background: var(--bg-surface);
	}

	.logo {
		font-family: 'Jura', 'Chakra Petch', system-ui, sans-serif;
		font-size: clamp(2.5rem, 7vw, 4.5rem);
		font-weight: 700;
		line-height: 0.95;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--bg-surface);
		text-decoration: none;
		white-space: nowrap;
	}

	.menu-toggle {
		display: none;
		background: transparent;
		border: 1.5px solid var(--bg-surface);
		border-radius: 6px;
		color: var(--bg-surface);
		font-size: 1.35rem;
		line-height: 1;
		padding: 0.4rem 0.65rem;
		cursor: pointer;
	}

	.menu-toggle:hover {
		opacity: 0.65;
	}

	@media (max-width: 820px) {
		header {
			padding-left: 1rem;
			padding-right: 1rem;
		}

		.menu-toggle {
			display: block;
		}

		nav {
			display: none;
			position: absolute;
			top: 100%;
			left: 0;
			right: 0;
			flex-direction: column;
			align-items: stretch;
			gap: 0;
			background: var(--bg-header);
			border-bottom: 1.5px solid var(--bg-surface);
			padding: 0.25rem 1.25rem 0.9rem;
			z-index: 50;
		}

		nav.ouvert {
			display: flex;
		}

		nav a {
			margin: 0;
			padding: 0.85rem 0;
		}

		.nav-actions {
			margin-left: 0;
			margin-top: 0.5rem;
			padding-top: 0.75rem;
			border-top: 1px solid rgba(255, 255, 255, 0.2);
		}

		.btn-nav {
			flex: 1;
			text-align: center;
			padding: 0.55rem 0.75rem;
		}

		.nav-toast {
			right: 1rem;
			left: 1rem;
			text-align: center;
		}
	}
</style>