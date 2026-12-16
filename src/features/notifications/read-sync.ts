// Only signal a change. The authenticated API remains the source of unread state.
let active: { userId: string; channel: BroadcastChannel } | undefined;

export function listenForReads(userId: string, refresh: () => void) {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(`talentai:notifications:read:${userId}`);
    active = { userId, channel };
    channel.onmessage = event => { if (event.data === "read") refresh(); };
    return () => {
        if (active?.channel === channel) active = undefined;
        channel.close();
    };
}

export function notifyOtherTabs(userId: string) {
    if (active?.userId === userId) active.channel.postMessage("read");
}
