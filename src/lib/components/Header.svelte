<script>
	import {page} from '$app/state';
	let menuOuvert = $state(false);

	const liens  = [
		{ href : '/', label: 'Accueil'},
		{ href : '/depenses', label: 'Dépenses'},
		//{ href : '/tableur', label: 'Tableur'},
		{ href : '/repartition', label: 'Répartition'},
	//	{ href : '/donnees', label: 'Données'}
	]

	function fermerMenu() {
		menuOuvert = false;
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
		</nav>

		<a href="/" class="logo" onclick={fermerMenu}>OKANRI</a>
	</div>
</header>


<style>

	header {
		position: relative;
		width : 100%;
		background: var(--bg-header);
		border-bottom: 1px solid var(--color-accent);
		color: var(--bg-surface);
		padding-left: 2.5rem;
		padding-right: 2.5rem;
	}

	.header-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 2rem;
		padding: 0.5rem;
	}

	nav a {
		color: var(--bg-surface);
		font-size: 1.05rem;
		white-space: nowrap;
		transition: opacity 0.15s ease, color 0.15s ease;
		margin: 1.0rem;
		text-decoration: none;
	}

	nav a:hover {
		opacity: 0.65;
		color: var(--text-accent)
	}

	nav a.actif {
		font-weight: 700;
		text-decoration-thickness: 2px;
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
			padding: 0.25rem 1.25rem 0.75rem;
			z-index: 50;
		}

		nav.ouvert {
			display: flex;
		}

		nav a {
			padding: 0.85rem 0;
		}

		nav a:last-child {
			border-bottom: none;
		}
	}
</style>