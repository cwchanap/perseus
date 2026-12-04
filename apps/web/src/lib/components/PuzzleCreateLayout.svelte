<script lang="ts">
	import type { Snippet } from 'svelte';

	let { image, fields }: { image: Snippet; fields: Snippet } = $props();
</script>

<div class="create-grid">
	<div class="create-image">
		{@render image()}
	</div>
	<div class="create-fields arcade-panel">
		{@render fields()}
	</div>
</div>

<style>
	.create-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 22px;
		align-items: start;
	}

	.create-fields {
		display: grid;
		gap: 18px;
		padding: 20px;
	}

	@media (max-width: 760px) {
		.create-grid {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}

		.create-fields {
			padding: 16px;
		}
	}
</style>
