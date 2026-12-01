// Progression + leaderboard E2E against the deterministic gameplay harness.
// Uses mocked auth, completion awards, family/overall leaderboards, and profile
// progression endpoints — no live D1 or wrangler dependency.
import { test, expect } from './support/test';
import { AUTHENTICATED_PLAYER } from './gameplay-fixtures/auth-persona';
import { getFixture } from './gameplay-fixtures/catalog';
import { settleNetworkQuiet } from './support/settle-request';
import { DEFAULT_GAMEPLAY_PREFERENCES } from '../src/lib/services/gameplay/session/preferences';

const FIXTURE_ID = 'e2e2a000-0000-4000-8000-000000000004' as const;
const IMMEDIATE_START = { ...DEFAULT_GAMEPLAY_PREFERENCES, startImmediately: true };

const PROGRESSION_AWARDS = {
	clearPoints: 100,
	achievements: ['first_clear', 'getting_started'],
	mastery: ['hintless'],
	puzzleRank: 5
};

const THUMBNAIL_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
	'<rect width="64" height="64" fill="#385" /></svg>';

async function mockProgressionApis(
	page: import('@playwright/test').Page,
	familyId: string,
	familyName: string
) {
	// The profile best-times table shows a family thumbnail; serve a decodable
	// image so the page diagnostics see no failed request.
	await page.route(`**/api/puzzle-families/${familyId}/thumbnail**`, (route) =>
		route.fulfill({ contentType: 'image/svg+xml', body: THUMBNAIL_SVG })
	);
	await page.route(`**/api/puzzle-families/${familyId}/leaderboard**`, (route) =>
		route.fulfill({
			json: {
				entries: [
					{
						rank: 1,
						player: { id: 'rival-1', name: 'Rival Player', avatarUrl: null },
						bestTimeSeconds: 30,
						achievedAt: 1
					}
				],
				me: {
					rank: 5,
					player: {
						id: AUTHENTICATED_PLAYER.id,
						name: AUTHENTICATED_PLAYER.name ?? 'E2E Player',
						avatarUrl: null
					},
					bestTimeSeconds: 42,
					achievedAt: 2
				}
			}
		})
	);

	await page.route('**/api/leaderboard', (route) =>
		route.fulfill({
			json: {
				entries: [
					{
						rank: 1,
						player: { id: 'top-1', name: 'Top Scorer', avatarUrl: null },
						score: 500,
						easyClears: 5,
						normalClears: 0,
						hardClears: 0
					}
				],
				me: {
					rank: 3,
					player: {
						id: AUTHENTICATED_PLAYER.id,
						name: AUTHENTICATED_PLAYER.name ?? 'E2E Player',
						avatarUrl: null
					},
					score: 142,
					easyClears: 1,
					normalClears: 0,
					hardClears: 0
				}
			}
		})
	);

	await page.route('**/api/player/progression', (route) =>
		route.fulfill({
			json: {
				score: 142,
				rank: 3,
				easyClears: 1,
				normalClears: 0,
				hardClears: 0,
				achievementsUnlocked: 2,
				achievementsTotal: 9,
				masteryEarned: 1
			}
		})
	);

	await page.route('**/api/player/profile', (route) =>
		route.fulfill({
			json: {
				id: AUTHENTICATED_PLAYER.id,
				email: AUTHENTICATED_PLAYER.email,
				name: AUTHENTICATED_PLAYER.name,
				picture: null,
				createdAt: 1,
				lastLoginAt: 2,
				summary: { puzzlesUploaded: 0, puzzlesSolved: 1, totalCompletions: 1 }
			}
		})
	);

	await page.route('**/api/player/puzzle-families**', (route) =>
		route.fulfill({ json: { families: [], nextCursor: undefined } })
	);

	await page.route('**/api/player/stats**', (route) =>
		route.fulfill({
			json: {
				stats: [
					{
						familyId,
						familyName,
						difficulty: 'easy',
						standardBestTimeSeconds: 42,
						rotationBestTimeSeconds: null,
						totalCompletions: 1,
						firstCompletedAt: 1,
						lastCompletedAt: 2
					}
				]
			}
		})
	);
}

async function openFamilyLeaderboard(page: import('@playwright/test').Page): Promise<void> {
	const more = page.getByRole('button', { name: 'More puzzle actions' });
	await more.click();
	await expect(more).toHaveAttribute('aria-expanded', 'true');
	await page.getByTestId('open-family-leaderboard').click();
}

test.describe('Progression and leaderboards @smoke', () => {
	test('authenticated Easy complete surfaces awards, leaderboards, and profile progression', async ({
		gameplayPage
	}) => {
		const page = gameplayPage.page;
		const fixture = getFixture(FIXTURE_ID);
		await mockProgressionApis(page, fixture.familyId, fixture.name);

		await gameplayPage.gotoFixture({
			persona: 'authenticated',
			completion: { kind: 'success', awards: PROGRESSION_AWARDS },
			seedPreferences: IMMEDIATE_START
		});

		await gameplayPage.solveFixture();

		await expect(gameplayPage.celebrationModal()).toBeVisible();
		await expect(page.getByTestId('completion-clear-points')).toHaveText('+100 SCORE');
		await expect(page.getByTestId('completion-achievements')).toContainText('First Clear');
		await expect(page.getByTestId('completion-achievements')).toContainText('Getting Started');
		await expect(page.getByTestId('completion-mastery')).toContainText('Hintless');
		await expect(page.getByTestId('completion-puzzle-rank')).toHaveText('FAMILY RANK #5');

		await page.keyboard.press('Escape');
		await expect(gameplayPage.celebrationModal()).toBeHidden();

		await openFamilyLeaderboard(page);
		await expect(page.getByTestId('family-leaderboard-modal')).toBeVisible();
		await expect(page.getByTestId('leaderboard-entries')).toContainText('Rival Player');
		await expect(page.getByTestId('leaderboard-me')).toContainText('#5');

		// The family-leaderboard modal can paint faces the puzzle page had not
		// used yet — a font fetch still in flight is invisible to a
		// request-start drain (FontFaceSet covers it whatever its start time),
		// and page.goto tearing the document down would abort it into a
		// spurious net::ERR_ABORTED diagnostics failure.
		await settleNetworkQuiet(page);
		await page.evaluate(() => document.fonts.ready);
		await page.goto('/leaderboard');
		if ((page.viewportSize()?.width ?? 0) < 1024) {
			await page.getByTestId('arcade-mobile-menu-toggle').click();
		}
		await expect(
			page.locator('nav:visible').getByRole('link', { name: 'Ranks', exact: true })
		).toBeVisible();
		await expect(page.getByTestId('overall-leaderboard-podium')).toContainText('Top Scorer');
		await expect(page.getByTestId('overall-leaderboard-me')).toContainText('142');

		// Same pre-navigation drain: fonts still loading on the leaderboard
		// page would abort when page.goto tears the document down.
		await settleNetworkQuiet(page);
		await page.evaluate(() => document.fonts.ready);
		await page.goto('/profile');
		await expect(page.getByTestId('profile-progression-score')).toHaveText('142');
		await expect(page.getByTestId('profile-progression-rank')).toHaveText('3');
		await expect(page.getByTestId('profile-progression-achievements')).toContainText('2');
		await expect(page.getByTestId('profile-difficulty-easy')).toHaveText('1');
		await expect(page.getByTestId('best-times-list')).toContainText(fixture.name);
		await expect(page.getByTestId('best-times-list')).toContainText('easy');
	});

	test('replay same difficulty does not award additional clear points', async ({
		gameplayPage
	}) => {
		const page = gameplayPage.page;

		await gameplayPage.gotoFixture({
			persona: 'authenticated',
			completion: { kind: 'awarded-success-once', awards: PROGRESSION_AWARDS },
			seedPreferences: IMMEDIATE_START
		});

		await gameplayPage.solveFixture();
		await expect(page.getByTestId('completion-clear-points')).toHaveText('+100 SCORE');

		await gameplayPage.playAgainFromCelebration();
		await gameplayPage.startMission();
		await gameplayPage.solveFixture();

		await expect(gameplayPage.celebrationModal()).toBeVisible();
		await expect(page.getByTestId('completion-clear-points')).toHaveCount(0);
		await expect(page.getByTestId('completion-achievements')).toHaveCount(0);
		await expect(page.getByTestId('completion-mastery')).toHaveCount(0);
		await expect(page.getByTestId('completion-puzzle-rank')).toHaveCount(0);
	});

	test('deferred completion release surfaces the held awards payload', async ({ gameplayPage }) => {
		const page = gameplayPage.page;

		await gameplayPage.gotoFixture({
			persona: 'authenticated',
			completion: { kind: 'deferred-success', awards: PROGRESSION_AWARDS },
			seedPreferences: IMMEDIATE_START
		});

		await gameplayPage.solveFixture();

		// The completion POST is held by the deferred-success scenario; releasing
		// fulfills it with the scenario's awards payload (not a bare ok:true), so
		// the celebration modal renders the awards once the response lands.
		expect(gameplayPage.completionHandle).not.toBeNull();
		await gameplayPage.completionHandle!.release();
		await expect(gameplayPage.celebrationModal()).toBeVisible();
		await expect(page.getByTestId('completion-clear-points')).toHaveText('+100 SCORE');
		await expect(page.getByTestId('completion-achievements')).toContainText('First Clear');
		await expect(page.getByTestId('completion-mastery')).toContainText('Hintless');
		await expect(page.getByTestId('completion-puzzle-rank')).toHaveText('FAMILY RANK #5');
	});
});
