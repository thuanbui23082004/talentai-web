import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { chatKeys } from "../query-keys";
import { getConversation, getMessages, listConversations, markRead, syncMessages, unreadCount } from "../services/chat";
import type { Conversation, MessagePage } from "../types";

export function useUnread(user: string) {
    return useQuery({ queryKey: chatKeys.unread(user), queryFn: ({ signal }) => unreadCount(signal), enabled: !!user });
}

export function useConversations(user: string) {
    return useInfiniteQuery({
        queryKey: chatKeys.list(user), initialPageParam: undefined as string | undefined,
        queryFn: ({ signal, pageParam }) => listConversations(pageParam, signal),
        getNextPageParam: page => page.hasMore ? page.nextCursor : undefined,
    });
}

export function useThread(user: string, id: string) {
    const client = useQueryClient();
    const key = chatKeys.messages(user, id);
    const detail = useQuery({
        queryKey: chatKeys.detail(user, id), queryFn: ({ signal }) => getConversation(id, signal), staleTime: 0,
    });
    const messages = useQuery({
        queryKey: key, queryFn: ({ signal }) => syncMessages(id, client.getQueryData<MessagePage>(key), signal), staleTime: 0,
    });
    const read = useMutation({
        mutationFn: (last: string) => markRead(id, last),
        onSuccess: (updated, last) => {
            // A newer message may have arrived while the read receipt was in flight.
            client.setQueryData<Conversation>(chatKeys.detail(user, id), current =>
                current && current.lastMessage?.id !== last ? current : updated);
            void client.invalidateQueries({ queryKey: chatKeys.list(user) });
            void client.invalidateQueries({ queryKey: chatKeys.unread(user) });
        },
    });
    return { detail, messages, read };
}

export function useHistory(user: string, id: string, before: string | null | undefined) {
    return useInfiniteQuery({
        queryKey: chatKeys.older(user, id, before), initialPageParam: before ?? "",
        queryFn: ({ signal, pageParam }) => getMessages(id, { before: pageParam }, signal),
        getNextPageParam: page => page.hasMore ? page.nextCursor : undefined,
        enabled: false,
    });
}
