import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mockRecruiterInterviews } from '../../src/mocks/fixtures/recruiter-interviews';
import example from '../../contracts/examples/job-applicants.json';
import { test, expect } from './interview-fixture';

test('dragging previews a reschedule, cancelling writes nothing and keyboard confirmation preserves duration', async ({ page }) => {
    let item = { ...mockRecruiterInterviews[2] };
    const writes: Record<string, unknown>[] = [];
    await page.route('**/api/bff/recruiter/interviews?*', route => route.fulfill({ json: { items: [item], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }));
    await page.route(`**/api/bff/recruiter/interviews/${item.id}`, route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: item });
        const input = route.request().postDataJSON(); writes.push(input);
        item = { ...item, ...input, version: item.version + 1, invitationStatus: 'pending', invitationRevision: item.invitationRevision + 1 };
        return route.fulfill({ json: item });
    });
    await page.goto('/recruiter/interviews?date=2026-12-14&view=day');
    const card = page.locator('.iw-day-event');
    await expect(card).toContainText(item.round!);
    await expect(card).toContainText('Ứng viên');
    await expect(card).toContainText('Google Meet');
    await mkdir(resolve('artifacts/interview-workspace'), { recursive: true });
    await card.screenshot({ path: resolve('artifacts/interview-workspace/day-event-card.png'), animations: 'disabled' });
    const grip = card.getByRole('button', { name: `Kéo để đổi lịch của ${item.candidate!.fullName}`, exact: true });
    const box = await grip.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2); await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2 + 80, { steps: 12 }); await page.mouse.up();
    const dialog = page.getByRole('dialog', { name: 'Xác nhận đổi lịch phỏng vấn', exact: true });
    await expect(dialog).toBeVisible(); await expect(dialog).toContainText('09:30, 14/12/2026');
    expect(writes).toHaveLength(0);
    await dialog.getByRole('button', { name: 'Giữ lịch cũ', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toHaveLength(0);
    await grip.focus(); await expect(grip).toBeFocused();
    await page.keyboard.press('Space'); await expect(card).toHaveClass(/iw-event-dragging/);
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space');
    await expect(dialog).toBeVisible(); await expect(dialog).toContainText('09:15, 14/12/2026');
    await expect(dialog.getByRole('button', { name: 'Xác nhận đổi lịch', exact: true })).toBeEnabled();
    await page.mouse.move(10, 10);
    await expect(dialog.getByRole('button', { name: 'Giữ lịch cũ', exact: true })).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await mkdir(resolve('artifacts/interview-workspace'), { recursive: true });
    await page.screenshot({ path: resolve('artifacts/interview-workspace/confirm-reschedule.png'), animations: 'disabled' });
    await dialog.getByRole('button', { name: 'Xác nhận đổi lịch', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toEqual([{ version: 0, startTime: '2026-12-14T02:15:00.000Z', endTime: '2026-12-14T03:15:00.000Z' }]);
    await expect(card).toContainText('09:15–10:15'); await expect(card).toContainText('Chờ phản hồi');
    await page.reload(); await expect(card).toContainText('09:15–10:15');
});

test('started and completed appointments cannot drag and stale reschedules require explicit version review', async ({ page }) => {
    const completed = { ...mockRecruiterInterviews[5], startTime: '2026-12-14T03:00:00Z', endTime: '2026-12-14T04:00:00Z' };
    let item = { ...mockRecruiterInterviews[2], version: 5 };
    let writes = 0;
    await page.route('**/api/bff/recruiter/interviews?*', route => route.fulfill({ json: { items: [item, completed], meta: { page: 1, pageSize: 100, totalItems: 2, totalPages: 1 } } }));
    await page.route(`**/api/bff/recruiter/interviews/${item.id}`, route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: item });
        writes++;
        if (writes === 1) { item = { ...item, version: 6 }; return route.fulfill({ status: 409, json: { error: { code: 'STALE_VERSION' } } }); }
        expect(route.request().postDataJSON().version).toBe(6);
        item = { ...item, ...route.request().postDataJSON(), version: 7 };
        return route.fulfill({ json: item });
    });
    await page.goto('/recruiter/interviews?date=2026-12-14&view=day');
    await expect(page.locator(`[data-interview-id="${completed.id}"] .iw-event-drag-handle`)).toHaveCount(0);
    const grip = page.locator(`[data-interview-id="${item.id}"] .iw-event-drag-handle`);
    await grip.focus(); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space');
    const dialog = page.getByRole('dialog', { name: 'Xác nhận đổi lịch phỏng vấn', exact: true });
    const confirm = dialog.getByRole('button', { name: 'Xác nhận đổi lịch', exact: true });
    await expect(confirm).toBeEnabled(); await confirm.click(); await expect(confirm).toBeDisabled();
    await dialog.getByRole('button', { name: 'Tải lịch mới nhất', exact: true }).click();
    await dialog.getByRole('button', { name: 'Tôi đã kiểm tra lịch mới', exact: true }).click();
    await expect(confirm).toBeEnabled(); await confirm.click(); await expect(dialog).toHaveCount(0); expect(writes).toBe(2);
    await page.goto('/recruiter/interviews?date=2026-12-10&view=day');
    // A past interview returned by the server must never gain a drag handle.
    item = { ...item, startTime: '2026-12-10T02:00:00Z', endTime: '2026-12-10T03:00:00Z' };
    await page.reload(); await expect(page.locator('.iw-day-event')).toHaveCount(1);
    await expect(page.locator('.iw-event-drag-handle')).toHaveCount(0);
});

test('stale applicant status refreshes the detail and a confirmed shortlist survives an older projection', async ({ page }) => {
    let item = { ...example.items[0], status: 'reviewing', version: 1 };
    let writes = 0, reads = 0;
    await page.route(`**/api/bff/recruiter/job-applications/${item.id}`, route => { reads++; return route.fulfill({ json: item }); });
    await page.route(`**/api/bff/recruiter/job-applications/${item.id}/status`, route => {
        writes++;
        if (writes === 1) { item = { ...item, version: 2 }; return route.fulfill({ status: 409, json: { error: { code: 'STALE_VERSION' } } }); }
        expect(route.request().postDataJSON()).toEqual({ status: 'shortlisted', version: 2, note: 'Bạn đã vượt qua vòng hồ sơ.' });
        const saved = { ...item, status: 'shortlisted', version: 3 };
        return route.fulfill({ json: saved });
    });
    await page.goto(`/recruiter/candidates/${item.id}?from=job`);
    const select = page.getByRole('combobox', { name: 'Chuyển trạng thái hồ sơ', exact: true });
    await select.click(); await page.getByRole('option', { name: 'Ứng viên phù hợp', exact: true }).click();
    await page.getByLabel('Phản hồi cho ứng viên').fill('Bạn đã vượt qua vòng hồ sơ.');
    await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận chuyển' }).click();
    await expect(page.getByRole('heading', { name: /^Hồ sơ đã có phiên bản mới/ })).toBeVisible();
    await expect.poll(() => reads).toBeGreaterThan(1);
    await select.click(); await page.getByRole('option', { name: 'Ứng viên phù hợp', exact: true }).click();
    await page.getByLabel('Phản hồi cho ứng viên').fill('Bạn đã vượt qua vòng hồ sơ.');
    await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
    await page.getByRole('button', { name: 'Xác nhận chuyển' }).click();
    await expect(page.locator('.candidate-current-round')).toContainText('Ứng viên phù hợp');
    await expect(page.locator('.candidate-status')).toContainText('Ứng viên phù hợp');
    expect(writes).toBe(2);
});

test('week dragging can move to another day while a drop outside the grid does nothing', async ({ page }) => {
    const item = { ...mockRecruiterInterviews[2], startTime: '2026-12-14T08:00:00Z', endTime: '2026-12-14T09:00:00Z' };
    let writes = 0;
    await page.route('**/api/bff/recruiter/interviews?*', route => route.fulfill({ json: { items: [item], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }));
    await page.route(`**/api/bff/recruiter/interviews/${item.id}`, route => { if (route.request().method() !== 'GET') writes++; return route.fulfill({ json: item }); });
    await page.goto('/recruiter/interviews?date=2026-12-14&view=week');
    const grip = page.getByRole('button', { name: `Kéo để đổi lịch của ${item.candidate!.fullName}`, exact: true });
    const source = await grip.boundingBox();
    const column = await page.locator('.iw-time-column[data-day="2026-12-14"]').boundingBox();
    await page.mouse.move(source!.x + 10, source!.y + 10); await page.mouse.down();
    await page.mouse.move(source!.x + 10 + column!.width, source!.y + 10 + 56, { steps: 16 }); await page.mouse.up();
    const dialog = page.getByRole('dialog', { name: 'Xác nhận đổi lịch phỏng vấn', exact: true });
    await expect(dialog).toBeVisible(); await expect(dialog).toContainText('16:00, 15/12/2026');
    await dialog.getByRole('button', { name: 'Giữ lịch cũ', exact: true }).click();
    const again = await grip.boundingBox();
    await page.mouse.move(again!.x + 10, again!.y + 10); await page.mouse.down();
    await page.mouse.move(30, 80, { steps: 20 }); await page.mouse.up();
    await expect(dialog).toHaveCount(0); expect(writes).toBe(0);
    await page.locator('.iw-time-scroll').evaluate(element => { element.scrollTop = 200; });
    const clipped = await grip.boundingBox();
    const search = await page.locator('.iw-list-search').boundingBox();
    await page.mouse.move(clipped!.x + 10, clipped!.y + 10); await page.mouse.down();
    await page.mouse.move(clipped!.x + 10, search!.y + 10, { steps: 16 }); await page.mouse.up();
    await expect(dialog).toHaveCount(0); expect(writes).toBe(0);
});

test('server-side time conflicts keep the original event and do not retry the write', async ({ page }) => {
    const item = mockRecruiterInterviews[2];
    let writes = 0;
    await page.route('**/api/bff/recruiter/interviews?*', route => route.fulfill({ json: { items: [item], meta: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } } }));
    await page.route(`**/api/bff/recruiter/interviews/${item.id}`, route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: item });
        writes++; return route.fulfill({ status: 409, json: { error: { code: 'INTERVIEW_TIME_CONFLICT' } } });
    });
    await page.goto('/recruiter/interviews?date=2026-12-14&view=day');
    const grip = page.getByRole('button', { name: `Kéo để đổi lịch của ${item.candidate!.fullName}`, exact: true });
    await grip.focus(); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space');
    const dialog = page.getByRole('dialog', { name: 'Xác nhận đổi lịch phỏng vấn', exact: true });
    const confirm = dialog.getByRole('button', { name: 'Xác nhận đổi lịch', exact: true });
    await expect(confirm).toBeEnabled(); await confirm.click();
    await expect(dialog.getByRole('alert')).toContainText('Ứng viên đã có lịch phỏng vấn trong khoảng này');
    await expect(confirm).toBeDisabled(); expect(writes).toBe(1);
    await dialog.getByRole('button', { name: 'Giữ lịch cũ', exact: true }).click();
    await expect(page.locator('.iw-day-event')).toContainText('09:00–10:00');
});
