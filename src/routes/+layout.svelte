<script>
	import '#lib/styles/theme.css';
	import favicon from '#lib/assets/favicon.svg';
	import Header from '#lib/components/Header.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import { onMount } from 'svelte';
	import { applyMonthlyTransactionsIfNeeded, hydrateFinances } from '#lib/calculations/calculations.svelte.js';
	let { children } = $props();

	onMount(() => {
		hydrateFinances();
		applyMonthlyTransactionsIfNeeded();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="app">
	<Header />
	<main>
		{@render children()}
	</main>

	<Footer />
</div>

<style>
	.app {
		min-height: 100vh;
		width: 100%;
		display: flex;
		flex-direction: column;
	}

	main {
		flex: 1;
		width: 100%;
		max-width: 1100px;
		margin: 0 auto;
		padding: 2rem 1.5rem;
	}
</style>