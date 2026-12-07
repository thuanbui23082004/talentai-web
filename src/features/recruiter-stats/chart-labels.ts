// Bucket dates are calendar dates supplied by the API, not local timestamps.
export function formatChartDate(date: string, interval: 'day' | 'month' | 'full') {
    const [year, month, day] = date.split('-');
    if (interval === 'month') return `${month}/${year}`;
    if (interval === 'day') return `${day}/${month}`;
    return `${day}/${month}/${year}`;
}
