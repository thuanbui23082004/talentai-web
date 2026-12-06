export const cvKeys = {
    editorList: (userId: string, page = 1) => ["cv-editor", userId, "list", page] as const,
    editorDetail: (userId: string, id: string) => ["cv-editor", userId, "detail", id] as const,
    templates: () => ["cv-editor-templates"] as const,
    all: (userId: string) => ["candidate-cvs", userId] as const,
    list: (userId: string) => [...cvKeys.all(userId), "list"] as const,
    detail: (userId: string, id: string) => [...cvKeys.all(userId), "detail", id] as const,
};
