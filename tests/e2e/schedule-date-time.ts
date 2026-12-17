import { expect, type Locator } from '@playwright/test';

function displayDay(day: string) { return day.split('-').reverse().join('/'); }

/** Exercise the shared calendar rather than injecting the combined form value. */
export async function fillScheduleDateTime(form: Locator, kind: 'start' | 'end', value: string) {
    const [day, time] = value.split('T');
    const [year, month] = day.split('-');
    await form.locator(`#iw-${kind}-date`).click();
    const calendar = form.page().getByRole('dialog', { name: 'Chọn ngày', exact: true });
    await calendar.getByRole('button', { name: 'Chọn tháng và năm', exact: true }).click();
    await calendar.getByRole('button', { name: 'Chọn năm', exact: true }).click();
    await calendar.getByRole('button', { name: `Năm ${year}`, exact: true }).click();
    await calendar.getByRole('button', { name: `Tháng ${Number(month)}`, exact: true }).click();
    await calendar.getByRole('button', { name: displayDay(day), exact: true }).click();
    await form.locator(`#iw-${kind}-time`).fill(time);
}

export async function expectScheduleDateTime(form: Locator, kind: 'start' | 'end', value: string) {
    const [day, time] = value.split('T');
    await expect(form.locator(`#iw-${kind}-date`)).toContainText(displayDay(day));
    await expect(form.locator(`#iw-${kind}-time`)).toHaveValue(time);
}
