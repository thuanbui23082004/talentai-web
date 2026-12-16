export const chatKeys = {
    all: (user: string) => ["chat", user] as const,
    list: (user: string) => [...chatKeys.all(user), "list"] as const,
    unread: (user: string) => [...chatKeys.all(user), "unread"] as const,
    detail: (user: string, id: string) => [...chatKeys.all(user), "detail", id] as const,
    messages: (user: string, id: string) => [...chatKeys.all(user), "messages", id] as const,
    older: (user: string, id: string, before?: string | null) => ["chat-history", user, id, before] as const,
};
